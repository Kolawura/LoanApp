import { panRegex, aadhaarRegex } from "../schemas/common";

/**
 * WHY this file exists as a distinct "service" layer instead of calling
 * fake logic directly inside components:
 *
 * This is the seam where real backend integration plugs in later. Every
 * function here returns a Promise shaped exactly like what a real
 * fetch() call to NSDL/UIDAI-backed endpoints would return. When a real
 * backend exists, only this file changes — components and hooks calling
 * `verifyPAN()` don't need to know or care that it used to be simulated.
 * This is the "full-stack integration documentation" story for a
 * frontend-only build: document the contract, not just the fake data.
 */

function simulateLatency(minMs = 600, maxMs = 1400) {
  const delay = Math.random() * (maxMs - minMs) + minMs;
  return new Promise((resolve) => setTimeout(resolve, delay));
}

export interface VerificationResult {
  verified: boolean;
  message: string;
  // Fields a real KYC API would return - name-matching, masked ID, etc.
  matchedName?: string;
}

export async function verifyPAN(
  pan: string,
  enteredName: string,
): Promise<VerificationResult> {
  await simulateLatency();

  if (!panRegex.test(pan)) {
    return { verified: false, message: "Invalid PAN format" };
  }

  // Deterministic mock: PANs starting with 'X' simulate a mismatch, so the
  // demo/tests can reliably trigger the failure UI path.
  if (pan.startsWith("X")) {
    return { verified: false, message: "Name does not match PAN records" };
  }

  return {
    verified: true,
    message: "PAN verified successfully",
    matchedName: enteredName,
  };
}

export async function verifyAadhaar(
  aadhaar: string,
): Promise<VerificationResult> {
  await simulateLatency();

  if (!aadhaarRegex.test(aadhaar)) {
    return { verified: false, message: "Invalid Aadhaar format" };
  }

  if (aadhaar.startsWith("000")) {
    return { verified: false, message: "Aadhaar could not be verified" };
  }

  return { verified: true, message: "Aadhaar verified successfully" };
}

export interface AddressSuggestion {
  formattedAddress: string;
  line1: string;
  city: string;
  state: string;
  pincode: string;
}

// A small static dataset standing in for a real address-autocomplete API
// (e.g. Google Places, PostPin). Swap the body of this function for a real
// fetch() call — the return shape is what components already expect.
const MOCK_ADDRESS_DB: AddressSuggestion[] = [
  {
    formattedAddress: "MG Road, Bengaluru, Karnataka 560001",
    line1: "MG Road",
    city: "Bengaluru",
    state: "Karnataka",
    pincode: "560001",
  },
  {
    formattedAddress: "Connaught Place, New Delhi, Delhi 110001",
    line1: "Connaught Place",
    city: "New Delhi",
    state: "Delhi",
    pincode: "110001",
  },
  {
    formattedAddress: "Bandra West, Mumbai, Maharashtra 400050",
    line1: "Bandra West",
    city: "Mumbai",
    state: "Maharashtra",
    pincode: "400050",
  },
];

export async function searchAddress(
  query: string,
): Promise<AddressSuggestion[]> {
  await simulateLatency(200, 500); // autocomplete should feel snappier than KYC checks
  if (query.length < 3) return [];
  return MOCK_ADDRESS_DB.filter((a) =>
    a.formattedAddress.toLowerCase().includes(query.toLowerCase()),
  );
}
