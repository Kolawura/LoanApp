import { z } from "zod";

/**
 * WHY these regexes:
 * - PAN format is fixed by the Indian Income Tax Dept: 5 letters, 4 digits, 1 letter.
 * - Aadhaar is always 12 digits. We don't validate the checksum (Verhoeff algorithm)
 *   here because that's the job of the *verification* step (mocked in
 *   services/mockVerification.ts), not the schema. The schema only rejects
 *   obviously malformed input before we waste a "verification" call on it.
 */
export const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const aadhaarRegex = /^\d{12}$/;
export const gstRegex = /^\d{2}[A-Z]{5}\d{4}[A-Z]\d[Z]\d$/;
export const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export const addressSchema = z.object({
  line1: z.string().min(3, "Address is too short"),
  line2: z.string().optional(),
  city: z.string().min(2),
  state: z.string().min(2),
  pincode: z.string().regex(/^\d{6}$/, "Enter a valid 6-digit pincode"),
  // Populated by the address-autocomplete step; kept optional because a user
  // can type manually if autocomplete finds nothing.
  formattedAddress: z.string().optional(),
});

export const documentSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  fileType: z.enum(["image/jpeg", "image/png", "application/pdf"]),
  sizeBytes: z.number().max(5 * 1024 * 1024, "File must be under 5MB"),
  previewUrl: z.string(),
  category: z.enum([
    "id_proof",
    "address_proof",
    "income_proof",
    "property_document",
    "other",
  ]),
});

export const signatureSchema = z.object({
  dataUrl: z.string().min(1, "Signature is required"),
  signedAt: z.string(),
});

/**
 * Fields every loan type needs, regardless of branch.
 * Loan-type-specific schemas extend this in loanApplication.ts.
 */
export const baseApplicantSchema = z.object({
  fullName: z.string().min(2, "Enter your full name"),
  dateOfBirth: z.string().refine((val) => {
    const age =
      (Date.now() - new Date(val).getTime()) / (1000 * 60 * 60 * 24 * 365.25);
    return age >= 21 && age <= 65;
  }, "Applicant must be between 21 and 65 years old"),
  pan: z.string().regex(panRegex, "Enter a valid PAN (e.g. ABCDE1234F)"),
  aadhaar: z.string().regex(aadhaarRegex, "Aadhaar must be 12 digits"),
  email: z.string().email(),
  phone: z
    .string()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"),
  address: addressSchema,
  // Set by the mock verification service; the UI treats this as read-only,
  // which is why it's not user-editable input but still lives in form state.
  panVerified: z.boolean().default(false),
  aadhaarVerified: z.boolean().default(false),
});
