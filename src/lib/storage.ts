import type { Draft, Review } from './types';

const KEY = 'briefready.v1';

export interface Saved {
  review: Review;
  draft: Draft;
  status: 'done' | 'limit' | 'unavailable';
}

// Storage can be blocked or hold old data, so every access is guarded.
export function load(): Saved | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
    const valid =
      typeof value?.review?.text === 'string' &&
      Array.isArray(value.review.findings) &&
      Array.isArray(value.review.missing) &&
      [value.draft?.brief, value.draft?.checklist, value.draft?.questions].every(Array.isArray);
    return valid ? value : null;
  } catch {
    return null;
  }
}

export function save(value: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // The page still works; the review just will not survive a reload.
  }
}

export function clearSaved(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was saved.
  }
}
