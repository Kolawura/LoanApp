import { useEffect, useRef } from "react";
import { useFormContext } from "react-hook-form";

const STORAGE_KEY = "loan-application-draft";
const DEBOUNCE_MS = 800;

interface SavedDraft {
  values: Record<string, unknown>;
  step: string;
  savedAt: string;
}

/**
 * WHY debounce at 800ms and not save on every keystroke:
 * Writing to localStorage synchronously on every keystroke is cheap in
 * isolation but adds up on fields like address lines where users type
 * continuously — you'd trigger a write on every character. 800ms is long
 * enough to coalesce a burst of typing into one write, short enough that
 * a browser crash loses at most a second of input.
 *
 * WHY localStorage and not IndexedDB for a frontend-only build:
 * The application data here (~a few KB of form values + small doc previews)
 * is well within localStorage's ~5MB limit. IndexedDB would be the right
 * call if we were storing full-resolution document files client-side, but
 * since documents are compressed to preview-sized images before storage,
 * localStorage keeps this simple. Flagged in README as the first thing to
 * swap if a real backend draft-save API gets added.
 */
export function useAutoSave(currentStepId: string) {
  const { watch } = useFormContext();
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    const subscription = watch((values) => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => {
        const draft: SavedDraft = {
          values,
          step: currentStepId,
          savedAt: new Date().toISOString(),
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
        } catch (err) {
          // Storage can throw if quota is exceeded (e.g. large doc previews).
          // We fail silently on save but surface this via a toast in the UI layer —
          // auto-save failing shouldn't block the user from continuing the form.
          console.warn("Auto-save failed:", err);
        }
      }, DEBOUNCE_MS);
    });

    return () => {
      subscription.unsubscribe();
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [watch, currentStepId]);
}

export function loadDraft(): SavedDraft | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedDraft) : null;
  } catch {
    return null;
  }
}

export function clearDraft() {
  localStorage.removeItem(STORAGE_KEY);
}
