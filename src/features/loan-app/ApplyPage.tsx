import { useEffect, useState } from "react";
import { useForm, FormProvider } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  fullLoanApplicationSchema,
  type LoanApplication,
} from "./schemas/loanApplication";
import { useStepNavigation } from "./hooks/useStepNavigation";
import { useAutoSave, loadDraft } from "./hooks/useAutoSave";

/**
 * WHY one FormProvider mounted for the entire flow, with steps as
 * conditionally-rendered sections (not separate routes each mounting their
 * own form):
 *
 * React Hook Form's validation, dirty-state tracking, and cross-field
 * dependencies (Part 5) all live on ONE form instance. If each step were
 * its own route, that form instance would unmount on navigation and we'd
 * need a second state layer (Zustand/Context) just to carry values between
 * routes — solving the same problem twice. Keeping everything under one
 * provider means "cross-step validation" is just... validation, no extra
 * plumbing required.
 *
 * This component is meant to be rendered at a single route in your router,
 * e.g. in App.tsx:
 *
 *   <BrowserRouter>
 *     <Routes>
 *       <Route path="/apply" element={<ApplyPage />} />
 *     </Routes>
 *   </BrowserRouter>
 *
 * Step components below are intentionally left as placeholders — this
 * file's job is to prove the architecture wires together, not to ship
 * final UI.
 */
export default function ApplyPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [hydrated, setHydrated] = useState(false);

  const methods = useForm<LoanApplication>({
    resolver: zodResolver(fullLoanApplicationSchema),
    mode: "onBlur", // validate on blur, not on every keystroke — real-time
    // feedback without the jitter of onChange validation
    // firing mid-typing on fields like PAN/Aadhaar.
    defaultValues: {},
  });

  // Resume-from-draft: on first mount, check localStorage for a saved
  // application. If found and no explicit ?step= is in the URL yet,
  // rehydrate form values and redirect to the saved step.
  useEffect(() => {
    if (hydrated) return;
    const draft = loadDraft();
    if (draft && !searchParams.get("step")) {
      methods.reset(draft.values as LoanApplication);
      navigate(`/apply?step=${draft.step}`, { replace: true });
    }
    setHydrated(true);
  }, [hydrated, methods, navigate, searchParams]);

  return (
    <FormProvider {...methods}>
      <ApplicationShell />
    </FormProvider>
  );
}

function ApplicationShell() {
  const {
    currentStep,
    progressPercent,
    goNext,
    goBack,
    isFirstStep,
    isLastStep,
    totalSteps,
    currentStepIndex,
  } = useStepNavigation();

  // Auto-save subscribes to form changes internally; only needs to know
  // which step to tag the draft with.
  useAutoSave(currentStep?.id ?? "loan-type");

  if (!currentStep) return null;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <ProgressBar
        percent={progressPercent}
        stepLabel={`Step ${currentStepIndex + 1} of ${totalSteps}`}
      />

      <h1 className="mt-6 text-2xl font-semibold">{currentStep.title}</h1>
      <p className="text-gray-500">{currentStep.description}</p>

      <div className="mt-6">
        <StepRenderer stepId={currentStep.id} />
      </div>

      <div className="mt-8 flex justify-between">
        <button
          type="button"
          onClick={goBack}
          disabled={isFirstStep}
          className="px-4 py-2 disabled:opacity-40"
        >
          Back
        </button>
        <button
          type="button"
          onClick={goNext}
          className="rounded bg-blue-600 px-4 py-2 text-white"
        >
          {isLastStep ? "Submit" : "Continue"}
        </button>
      </div>
    </div>
  );
}

function ProgressBar({
  percent,
  stepLabel,
}: {
  percent: number;
  stepLabel: string;
}) {
  return (
    <div>
      <div className="h-2 w-full rounded bg-gray-200">
        <div
          className="h-2 rounded bg-blue-600 transition-all"
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className="text-sm text-gray-500">{stepLabel}</span>
    </div>
  );
}

// Placeholder — Day 3-4 replaces this with real step components imported
// from ./steps/*, keyed by StepId. Kept as a switch here so the routing
// contract is visible without needing the UI built yet.
function StepRenderer({ stepId }: { stepId: string }) {
  return (
    <div className="rounded border border-dashed p-8 text-center text-gray-400">
      [{stepId} step component]
    </div>
  );
}
