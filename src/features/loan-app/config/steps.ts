import type { LoanType } from "../schemas/loanApplication";

/**
 * WHY a central step registry instead of hardcoding step order in JSX:
 *
 * 1. The "co-applicant" step only exists for home loans, and only if
 *    hasCoApplicant is true. Hardcoding `<Step1 /><Step2 />...` in a page
 *    component means that conditional logic gets tangled into JSX. Here,
 *    it's a plain array we can filter — testable in isolation, and the
 *    progress bar / step count can just be `visibleSteps.length`.
 * 2. Playwright E2E tests (Part 7) can import this same config to know
 *    "for a business loan, step 5 should be GST details" without
 *    duplicating that knowledge in the test file.
 */

export type StepId =
  | "loan-type"
  | "personal-info"
  | "address"
  | "employment"
  | "loan-details"
  | "co-applicant"
  | "documents"
  | "signature"
  | "review";

export interface StepDefinition {
  id: StepId;
  title: string;
  description: string;
  // Which loan types this step appears for. Omit = appears for all.
  appliesTo?: LoanType[];
  // Further gating beyond loan type (e.g. co-applicant step only if toggled on).
  // Evaluated against current form values at navigation time.
  isVisible?: (formValues: Record<string, unknown>) => boolean;
}

export const STEP_REGISTRY: StepDefinition[] = [
  {
    id: "loan-type",
    title: "Loan Type",
    description: "Choose the loan you want to apply for",
  },
  {
    id: "personal-info",
    title: "Personal Information",
    description: "Basic details and identity verification",
  },
  {
    id: "address",
    title: "Address",
    description: "Current residential address",
  },
  {
    id: "employment",
    title: "Employment & Income",
    description: "Income details used for eligibility",
    appliesTo: ["personal", "home"], // business loans skip this — they have their own turnover step
  },
  {
    id: "loan-details",
    title: "Loan Details",
    description: "Amount, tenure, and loan-specific details",
  },
  {
    id: "co-applicant",
    title: "Co-Applicant",
    description: "Add a co-applicant to strengthen your application",
    appliesTo: ["home"],
    isVisible: (values) => values.hasCoApplicant === true,
  },
  {
    id: "documents",
    title: "Documents",
    description: "Upload required documents",
  },
  {
    id: "signature",
    title: "E-Signature",
    description: "Sign to authorize this application",
  },
  {
    id: "review",
    title: "Review & Eligibility",
    description: "Pre-approval summary and final review",
  },
];

/**
 * Computes the actual step list for a given loan type + current form state.
 * This is what both the UI progress bar AND the auto-save "resume at step N"
 * logic should call — never hardcode step counts elsewhere.
 */
export function getVisibleSteps(
  loanType: LoanType | undefined,
  formValues: Record<string, unknown>,
): StepDefinition[] {
  return STEP_REGISTRY.filter((step) => {
    if (step.appliesTo && loanType && !step.appliesTo.includes(loanType))
      return false;
    if (step.isVisible && !step.isVisible(formValues)) return false;
    return true;
  });
}
