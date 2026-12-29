export interface Span {
  start: number;
  end: number;
  text: string;
}

export interface Term extends Span {
  kind: 'subjective' | 'time' | 'uncertain' | 'open';
}

/** Hides email addresses and phone numbers before text leaves the browser. */
export function maskContacts(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[email]')
    .replace(/(?<![\w,₹$])(?:\+\d{1,3}[\s-]?)?(?:\d[\s-]?){9,11}\d(?![\w,])/g, '[phone]');
}

function trimSpan(source: string, start: number, end: number): Span {
  while (start < end && /\s/.test(source[start])) start++;
  while (end > start && /[\s.!?,;]/.test(source[end - 1])) end--;
  return { start, end, text: source.slice(start, end) };
}

function split(source: string, boundary: RegExp): Span[] {
  const parts: Span[] = [];
  let from = 0;
  for (const match of source.matchAll(boundary)) {
    parts.push(trimSpan(source, from, match.index));
    from = match.index + match[0].length;
  }
  parts.push(trimSpan(source, from, source.length));
  return parts.filter((p) => p.text.length > 0);
}

/** Short pieces of the request, split at sentence ends, commas and "but". */
export function clauses(text: string): Span[] {
  return split(
    text,
    /(?<!\b(?:Rs|e\.g|i\.e|approx))[.!?](?=\s|$)|[;\n]+|,(?!\d)|\bbut\b/gi,
  );
}

/** Whole sentences, used to show which parts of the request no finding touches. */
export function sentences(text: string): Span[] {
  return split(text, /(?<!\b(?:Rs|e\.g|i\.e|approx))[.!?](?=\s|$)|\n+/gi);
}

const TERMS: [Term['kind'], RegExp][] = [
  ['subjective', /\b(modern|simple|clean|premium|professional|attractive|nice|user[- ]friendly|elegant)\b/gi],
  ['time', /\b(asap|soon|quickly|urgent(?:ly)?|later|no rush)\b/gi],
  [
    'uncertain',
    /\b(maybe|might|approximately|approx|if possible|not sure)\b|\b(?:around|about)(?=\s*(?:₹|rs\.?|inr|\$)?\s*\d)/gi,
  ],
  ['open', /\b(etc|and more|such as|including but not limited to)\b/gi],
];

export function vagueTerms(text: string): Term[] {
  return TERMS.flatMap(([kind, pattern]) =>
    [...text.matchAll(pattern)].map((m) => ({
      kind,
      start: m.index,
      end: m.index + m[0].length,
      text: m[0],
    })),
  ).sort((a, b) => a.start - b.start);
}

const MONTH =
  '(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)';

const DATE = new RegExp(
  `\\b(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}(?:\\s+\\d{4})?|${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?|\\d{1,2}/\\d{1,2}/\\d{2,4}|(?:in|within)\\s+\\d+\\s+(?:days?|weeks?|months?)|next\\s+(?:week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|end of (?:the |this )?(?:week|month|year))\\b`,
  'i',
);

const AMOUNT =
  /(?:₹|\$|€|£|\bRs\.?|\bINR)\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:k|lakh)\b)?|\b\d[\d,]*\s?(?:rupees|dollars|INR|USD|lakh|k)\b/i;

const NEGATION =
  /(?<!\b(?:have|has|is|are)\s)\b(?:no(?!\s+(?:later|problem|idea|rush|worries))|without|don['’]?t (?:need|want)|do not (?:need|want))\b.*/i;

function within(clause: Span, match: RegExpExecArray | null): Span | null {
  if (!match) return null;
  const start = clause.start + match.index;
  return { start, end: start + match[0].length, text: match[0] };
}

export const findDate = (clause: Span) => within(clause, DATE.exec(clause.text));
export const findAmount = (clause: Span) => within(clause, AMOUNT.exec(clause.text));

/** "no online payment" is an exclusion; "no domain yet" is not. */
export function findExclusion(clause: Span): Span | null {
  if (/\byet\b/i.test(clause.text)) return null;
  return within(clause, NEGATION.exec(clause.text));
}
