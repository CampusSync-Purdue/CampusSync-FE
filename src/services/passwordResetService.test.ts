import { afterEach, describe, expect, it, vi } from "vitest";
import {
  requestPasswordReset,
  resetPassword,
} from "./passwordResetService";

const resetToken = "a".repeat(64);

const resetPayload = {
  token: resetToken,
  newPassword: "NewPassword1",
  confirmPassword: "NewPassword1",
};

function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  });

  vi.stubGlobal("fetch", fetchMock);

  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CSYNC-29 password-reset API service", () => {
  describe("requestPasswordReset", () => {
    it("posts the email to the correct endpoint", async () => {
      const fetchMock = mockFetch(200, {
        message: "Request accepted.",
      });

      await requestPasswordReset("  student@example.com  ");

      expect(fetchMock).toHaveBeenCalledTimes(1);

      const [url, options] = fetchMock.mock.calls[0];

      expect(String(url)).toContain("/api/auth/forgot-password");
      expect(options.method).toBe("POST");
      expect(options.headers).toEqual({
        "Content-Type": "application/json",
      });

      expect(JSON.parse(options.body)).toEqual({
        email: "student@example.com",
      });
    });

    it("resolves successfully when the backend accepts the request", async () => {
      mockFetch(200, {
        message:
          "If an account with that email address exists, you will receive password-reset instructions.",
      });

      await expect(
        requestPasswordReset("student@example.com"),
      ).resolves.toBeUndefined();
    });

    it("reports rate limiting from the backend", async () => {
      mockFetch(429, {
        message: "Too many requests. Please try again later.",
      });

      await expect(
        requestPasswordReset("student@example.com"),
      ).rejects.toMatchObject({
        status: 429,
        message: "Too many requests. Please try again later.",
      });
    });

    it("reports rate limiting when the response has no message", async () => {
      mockFetch(429, null);

      await expect(requestPasswordReset("student@example.com")).rejects.toMatchObject({
        status: 429,
        message: "Too many password-reset requests. Please try again later.",
      });
    });

    it("reports a network failure clearly", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockRejectedValue(new TypeError("Network failure")),
      );

      await expect(
        requestPasswordReset("student@example.com"),
      ).rejects.toThrow(/Unable to reach the server/);
    });
  });

  describe("resetPassword", () => {
    it("sends the token and passwords in the request body", async () => {
      const fetchMock = mockFetch(200, {
        message: "Password reset successfully.",
      });

      await resetPassword(resetPayload);

      expect(fetchMock).toHaveBeenCalledTimes(1);

      const [url, options] = fetchMock.mock.calls[0];

      expect(String(url)).toContain("/api/auth/reset-password");

      // The token must not appear in the request URL.
      expect(String(url)).not.toContain(resetToken);

      expect(options.method).toBe("POST");
      expect(options.referrerPolicy).toBe("no-referrer");
      expect(options.cache).toBe("no-store");

      expect(options.headers).toEqual({
        "Content-Type": "application/json",
      });

      expect(JSON.parse(options.body)).toEqual(resetPayload);
    });

    it("resolves after a successful password reset", async () => {
      mockFetch(200, {
        message: "Password reset successfully.",
      });

      await expect(
        resetPassword(resetPayload),
      ).resolves.toBeUndefined();
    });

    it("reports invalid or expired reset tokens", async () => {
      mockFetch(400, {
        message: "This password-reset link is invalid or has expired.",
      });

      await expect(
        resetPassword(resetPayload),
      ).rejects.toThrow(
        "This password-reset link is invalid or has expired.",
      );
    });

    it("handles an error response without JSON", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 500,
          json: async () => {
            throw new Error("Invalid JSON");
          },
        }),
      );

      await expect(
        resetPassword(resetPayload),
      ).rejects.toThrow(
        "Unable to complete your request. Please try again.",
      );
    });

    it("reports network failures during password reset", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockRejectedValue(new TypeError("Network failure")),
      );

      await expect(
        resetPassword(resetPayload),
      ).rejects.toThrow(/Unable to reach the server/);
    });
  });
});
