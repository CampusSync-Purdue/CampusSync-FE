import { Suspense, lazy, useState } from "react";

const MastodonStage = lazy(() => import("./MastodonStage"));

/** Probing for WebGL builds a throwaway canvas, so the answer is kept. */
let webGlSupport: boolean | null = null;

function supportsWebGl(): boolean {
  if (webGlSupport !== null) {
    return webGlSupport;
  }

  // Settled before a canvas is made. An environment with no WebGL at all
  // defines no context constructor, and asking its canvas for a context is
  // not merely useless: jsdom logs an unimplemented-method stack trace for
  // every call, which would bury the real output of the test run.
  if (
    typeof window === "undefined" ||
    (typeof window.WebGL2RenderingContext === "undefined" &&
      typeof window.WebGLRenderingContext === "undefined")
  ) {
    webGlSupport = false;
    return webGlSupport;
  }

  try {
    const probe = document.createElement("canvas");
    webGlSupport = Boolean(probe.getContext("webgl2") ?? probe.getContext("webgl"));
  } catch {
    webGlSupport = false;
  }

  return webGlSupport;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function canCelebrate(): boolean {
  return !prefersReducedMotion() && supportsWebGl();
}

/**
 * Don the Mastodon turning up to mark a confirmed booking (PFW's mascot).
 *
 * Decorative only: the confirmation itself is already announced in text, so
 * the whole band is dropped when motion is unwelcome or WebGL is missing,
 * rather than leaving an empty strip above the details.
 */
export function MastodonCelebration() {
  // Read once, during the first render: an effect here would set state on
  // mount and cascade a second render for no gain.
  const [celebrate] = useState(canCelebrate);

  if (!celebrate) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="relative h-52 w-full overflow-hidden border-b border-line bg-gradient-to-b from-brand-50 via-brand-50/40 to-surface sm:h-64"
    >
      <Suspense fallback={null}>
        <MastodonStage />
      </Suspense>
    </div>
  );
}
