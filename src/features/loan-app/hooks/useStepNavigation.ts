import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useFormContext } from "react-hook-form";
import { getVisibleSteps, type StepId } from "../config/steps";
import type { LoanType } from "../schemas/loanApplication";

/**
 * WHY step lives in the URL query param and not just component state:
 * - Refreshing mid-application shouldn't dump you back to step 1.
 * - The auto-save hook can redirect straight to `?step=<saved>` on load
 *   without needing a separate "resume" screen.
 * - It's a cheap way to get shareable/bookmarkable progress without the
 *   cost of separate routes unmounting the RHF FormProvider (see the
 *   architecture note in README.md for why that matters).
 *
 * Uses react-router-dom's useSearchParams instead of Next's next/navigation —
 * same idea, different router. If you're not using react-router at all (e.g.
 * a single-page app with no routing library), swap searchParams/setSearchParams
 * for plain `new URLSearchParams(window.location.search)` and
 * `window.history.pushState`; the logic below doesn't otherwise change.
 */
export function useStepNavigation() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { watch } = useFormContext();

  const loanType = watch("loanType") as LoanType | undefined;
  const formValues = watch();

  const visibleSteps = useMemo(
    () => getVisibleSteps(loanType, formValues),
    [loanType, formValues],
  );

  const currentStepIndex = useMemo(() => {
    const stepParam = searchParams.get("step");
    const idx = visibleSteps.findIndex((s) => s.id === stepParam);
    return idx === -1 ? 0 : idx;
  }, [searchParams, visibleSteps]);

  const currentStep = visibleSteps[currentStepIndex];

  const goToStep = useCallback(
    (stepId: StepId) => {
      const params = new URLSearchParams(searchParams);
      params.set("step", stepId);
      setSearchParams(params);
    },
    [searchParams, setSearchParams],
  );

  const goNext = useCallback(() => {
    const next = visibleSteps[currentStepIndex + 1];
    if (next) goToStep(next.id);
  }, [visibleSteps, currentStepIndex, goToStep]);

  const goBack = useCallback(() => {
    const prev = visibleSteps[currentStepIndex - 1];
    if (prev) goToStep(prev.id);
  }, [visibleSteps, currentStepIndex, goToStep]);

  return {
    visibleSteps,
    currentStep,
    currentStepIndex,
    totalSteps: visibleSteps.length,
    progressPercent: Math.round(
      ((currentStepIndex + 1) / visibleSteps.length) * 100,
    ),
    goToStep,
    goNext,
    goBack,
    isFirstStep: currentStepIndex === 0,
    isLastStep: currentStepIndex === visibleSteps.length - 1,
  };
}
