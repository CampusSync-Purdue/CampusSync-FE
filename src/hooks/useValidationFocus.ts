import { useLayoutEffect, useRef, useState } from "react";

/** Focus validation feedback after it is rendered and submit-disabled fields re-enable. */
export function useValidationFocus() {
  const formRef = useRef<HTMLFormElement>(null);
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const [failedSubmissions, setFailedSubmissions] = useState(0);

  useLayoutEffect(() => {
    if (failedSubmissions === 0) return;

    const invalidField = formRef.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"]:not(:disabled)',
    );
    (invalidField ?? errorSummaryRef.current)?.focus();
  }, [failedSubmissions]);

  function focusValidationError() {
    setFailedSubmissions((count) => count + 1);
  }

  return { formRef, errorSummaryRef, focusValidationError };
}
