import type {
  PersonalLoanApplication,
  HomeLoanApplication,
  BusinessLoanApplication,
  LoanApplication,
} from "../schemas/loanApplication";

/**
 * WHY a rule-based engine instead of a single opaque score:
 * Part 6 asks for a "pre-approval summary" — that implies the user needs to
 * see *why* they got a given result, not just a number. Each loan type
 * returns a breakdown of the individual checks so the summary UI can show
 * "✓ Income sufficient  ✗ Requested tenure too long" rather than a black box.
 * This also makes the engine trivially unit-testable per rule.
 */

export interface EligibilityCheck {
  label: string;
  passed: boolean;
  detail: string;
}

export interface EligibilityResult {
  eligible: boolean;
  maxApprovableAmount: number;
  estimatedInterestRate: number; // annual %, illustrative only
  checks: EligibilityCheck[];
}

function evaluatePersonalLoan(app: PersonalLoanApplication): EligibilityResult {
  const monthlyIncome =
    app.employment.employmentType === "salaried"
      ? app.employment.monthlyIncome
      : app.employment.annualIncome / 12;

  // Illustrative rule: EMI shouldn't exceed 50% of monthly income (FOIR cap)
  const assumedRate = 0.13; // 13% annual, typical unsecured personal loan
  const monthlyRate = assumedRate / 12;
  const n = app.loanTenureMonths;
  const emi =
    (app.loanAmount * monthlyRate * Math.pow(1 + monthlyRate, n)) /
    (Math.pow(1 + monthlyRate, n) - 1);
  const foirRatio = emi / monthlyIncome;

  const checks: EligibilityCheck[] = [
    {
      label: "Income-to-EMI ratio",
      passed: foirRatio <= 0.5,
      detail: `EMI would be ~₹${Math.round(emi).toLocaleString("en-IN")}/mo against income of ₹${Math.round(monthlyIncome).toLocaleString("en-IN")}/mo`,
    },
    {
      label: "Minimum job/business tenure",
      passed:
        app.employment.employmentType === "salaried"
          ? app.employment.yearsAtCurrentJob >= 1
          : app.employment.yearsInBusiness >= 2,
      detail: "At least 1 year at current job, or 2 years in business",
    },
  ];

  const eligible = checks.every((c) => c.passed);
  const maxApprovableAmount = eligible
    ? app.loanAmount
    : Math.round(monthlyIncome * 0.5 * n * 0.9); // rough fallback ceiling

  return {
    eligible,
    maxApprovableAmount,
    estimatedInterestRate: assumedRate * 100,
    checks,
  };
}

function evaluateHomeLoan(app: HomeLoanApplication): EligibilityResult {
  const ltvRatio = app.loanAmount / app.propertyValue;
  const monthlyIncome =
    app.employment.employmentType === "salaried"
      ? app.employment.monthlyIncome
      : app.employment.annualIncome / 12;

  const combinedIncome =
    monthlyIncome +
    (app.hasCoApplicant ? (app.coApplicant?.monthlyIncome ?? 0) : 0);

  const checks: EligibilityCheck[] = [
    {
      label: "Loan-to-value ratio",
      passed: ltvRatio <= 0.8,
      detail: `Requesting ${Math.round(ltvRatio * 100)}% of property value (max 80% typically allowed)`,
    },
    {
      label: "Combined income sufficiency",
      passed: combinedIncome * 60 >= app.loanAmount * 0.4, // rough affordability heuristic
      detail: `Combined monthly income: ₹${Math.round(combinedIncome).toLocaleString("en-IN")}`,
    },
  ];

  const eligible = checks.every((c) => c.passed);
  const assumedRate = 8.5;
  return {
    eligible,
    maxApprovableAmount: eligible
      ? app.loanAmount
      : Math.round(app.propertyValue * 0.75),
    estimatedInterestRate: assumedRate,
    checks,
  };
}

function evaluateBusinessLoan(app: BusinessLoanApplication): EligibilityResult {
  const checks: EligibilityCheck[] = [
    {
      label: "Business vintage",
      passed: app.businessVintageYears >= 2,
      detail: "Minimum 2 years of operation required",
    },
    {
      label: "Loan-to-turnover ratio",
      passed: app.loanAmount <= app.annualTurnover * 0.3,
      detail: `Requesting ${Math.round((app.loanAmount / app.annualTurnover) * 100)}% of annual turnover (cap: 30%)`,
    },
  ];

  const eligible = checks.every((c) => c.passed);
  const assumedRate = 11.5;
  return {
    eligible,
    maxApprovableAmount: eligible
      ? app.loanAmount
      : Math.round(app.annualTurnover * 0.3),
    estimatedInterestRate: assumedRate,
    checks,
  };
}

export function evaluateEligibility(
  application: LoanApplication,
): EligibilityResult {
  switch (application.loanType) {
    case "personal":
      return evaluatePersonalLoan(application);
    case "home":
      return evaluateHomeLoan(application);
    case "business":
      return evaluateBusinessLoan(application);
  }
}
