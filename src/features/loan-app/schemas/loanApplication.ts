import { z } from "zod";
import {
  baseApplicantSchema,
  gstRegex,
  documentSchema,
  signatureSchema,
} from "./common";

/**
 * WHY a discriminated union instead of one big optional-everything schema:
 *
 * A single flat schema where every loan-specific field is `.optional()`
 * gives you zero compile-time safety — `application.propertyValue` would be
 * typed as accessible even inside a personal-loan branch, and you'd rely on
 * runtime `if` checks everywhere with no help from TypeScript.
 *
 * With a discriminated union on `loanType`, once you narrow
 * (`if (application.loanType === 'home')`), TypeScript *knows* every home-loan
 * field exists and every business-loan field doesn't. Step components,
 * the eligibility engine, and the summary generator all get this narrowing
 * for free. This is what makes Part 2 (conditional rendering) and
 * Part 6 (eligibility engine) straightforward instead of a maze of optional chaining.
 */

const employmentSchema = z.discriminatedUnion("employmentType", [
  z.object({
    employmentType: z.literal("salaried"),
    employerName: z.string().min(2),
    monthlyIncome: z.number().positive(),
    yearsAtCurrentJob: z.number().min(0),
  }),
  z.object({
    employmentType: z.literal("self-employed"),
    businessName: z.string().min(2),
    annualIncome: z.number().positive(),
    yearsInBusiness: z.number().min(0),
  }),
]);

export const personalLoanSchema = baseApplicantSchema.extend({
  loanType: z.literal("personal"),
  employment: employmentSchema,
  loanAmount: z.number().min(50000).max(2500000),
  loanTenureMonths: z.number().min(12).max(60),
  loanPurpose: z.enum([
    "medical",
    "travel",
    "wedding",
    "education",
    "debt_consolidation",
    "other",
  ]),
});

export const homeLoanSchema = baseApplicantSchema
  .extend({
    loanType: z.literal("home"),
    employment: employmentSchema,
    loanAmount: z.number().min(500000).max(50000000),
    loanTenureMonths: z.number().min(60).max(360),
    propertyValue: z.number().positive(),
    propertyType: z.enum([
      "apartment",
      "independent_house",
      "plot",
      "under_construction",
    ]),
    // Cross-step dependency (Part 5): if hasCoApplicant is true, the co-applicant
    // step becomes required and its own PAN/income fields get validated.
    hasCoApplicant: z.boolean(),
    coApplicant: z
      .object({
        fullName: z.string().min(2),
        pan: z.string().regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/),
        monthlyIncome: z.number().positive(),
        relationship: z.enum(["spouse", "parent", "sibling", "other"]),
      })
      .optional(),
  })
  .refine((data) => !data.hasCoApplicant || !!data.coApplicant, {
    message: "Co-applicant details are required",
    path: ["coApplicant"],
  });

export const businessLoanSchema = baseApplicantSchema.extend({
  loanType: z.literal("business"),
  loanAmount: z.number().min(100000).max(20000000),
  loanTenureMonths: z.number().min(12).max(120),
  businessName: z.string().min(2),
  gstNumber: z.string().regex(gstRegex, "Enter a valid GSTIN"),
  businessVintageYears: z
    .number()
    .min(1, "Business must be at least 1 year old"),
  annualTurnover: z.number().positive(),
  businessType: z.enum(["proprietorship", "partnership", "pvt_ltd", "llp"]),
});

// The three branches share `documents` and `signature` — added at the union
// level via a helper so each branch doesn't repeat it.
const withSharedSteps = <T extends z.ZodTypeAny>(schema: T) =>
  z.intersection(
    schema,
    z.object({
      documents: z.array(documentSchema).min(1, "Upload at least one document"),
      signature: signatureSchema.optional(), // optional until the signature step is reached
    }),
  );

export const loanApplicationSchema = z.discriminatedUnion("loanType", [
  personalLoanSchema,
  homeLoanSchema,
  businessLoanSchema,
]);

// Full schema including shared steps, used for the final submit-time validation
export const fullLoanApplicationSchema = z.union([
  withSharedSteps(personalLoanSchema),
  withSharedSteps(homeLoanSchema),
  withSharedSteps(businessLoanSchema),
]);

export type LoanApplication = z.infer<typeof fullLoanApplicationSchema>;
export type PersonalLoanApplication = z.infer<typeof personalLoanSchema>;
export type HomeLoanApplication = z.infer<typeof homeLoanSchema>;
export type BusinessLoanApplication = z.infer<typeof businessLoanSchema>;
export type LoanType = LoanApplication["loanType"];
