import { z } from 'zod';
import { DECISIONS } from './decisions';
import {
  clauses,
  findAmount,
  findDate,
  findExclusion,
  maskContacts,
  vagueTerms,
  type Span,
  type Term,
} from './rules';
import type { DecisionId, Finding, Review, Status } from './types';

export const MAX_LENGTH = 4000;
export const MIN_LENGTH = 15;

const DEADLINE_CUE = /\b(by|before|deadline|launch|live|within|in \d|due|deliver|ready|need)\b/i;
const BUDGET_CUE = /\b(budget|pay|spend|cost|under|up ?to|maximum|max)\b/i;

function missingFrom(findings: Finding[]): DecisionId[] {
  const covered = new Set(findings.map((f) => f.decision));
  return DECISIONS.map((d) => d.id).filter((id) => !covered.has(id));
}

function mentioned(clause: Span): DecisionId | undefined {
  return DECISIONS.find((d) => d.mention?.test(clause.text))?.id;
}

function decisionForTerm(term: Term, clause: Span): DecisionId {
  const about = mentioned(clause);
  if (term.kind === 'subjective') return /user/i.test(term.text) ? 'done' : 'look';
  if (term.kind === 'time') return about === 'upkeep' ? 'upkeep' : 'deadline';
  if (findAmount(clause)) return 'budget';
  if (findDate(clause)) return 'deadline';
  return about ?? 'features';
}

/** Review made by fixed rules only. */
export function reviewByRules(text: string): Review {
  const findings: Finding[] = [];
  const add = (
    decision: DecisionId,
    status: Status,
    span: Span,
    note: string,
    source: Finding['source'] = 'fact',
  ) => {
    findings.push({
      id: `f${findings.length + 1}`,
      decision,
      status,
      quote: span.text,
      start: span.start,
      end: span.end,
      note,
      source,
    });
  };

  const parts = clauses(text);
  const terms = vagueTerms(text);
  const termsIn = (clause: Span) => terms.filter((t) => t.start >= clause.start && t.end <= clause.end);

  for (const clause of parts) {
    const vague = termsIn(clause);
    const hedged = vague.some((t) => t.kind === 'uncertain');

    for (const term of vague) {
      const note = `"${term.text}" can mean different things`;
      add(decisionForTerm(term, clause), 'unclear', clause, note, 'term');
    }

    const exclusion = findExclusion(clause);
    if (exclusion) add('exclusions', hedged ? 'unclear' : 'confirmed', exclusion, 'Stated as not wanted');

    const date = findDate(clause);
    if (date && !hedged) {
      const sure = DEADLINE_CUE.test(clause.text) && !/^next/i.test(date.text);
      add('deadline', sure ? 'confirmed' : 'unclear', clause, sure ? 'Date or duration stated' : 'Check the exact date');
    }

    const amount = findAmount(clause);
    if (amount && !hedged) {
      const sure = BUDGET_CUE.test(clause.text);
      add('budget', sure ? 'confirmed' : 'unclear', clause, sure ? 'Amount stated' : 'Check whether this is the budget');
    }
  }

  // A mention alone is never treated as confirmed.
  for (const decision of DECISIONS) {
    if (!decision.mention || findings.some((f) => f.decision === decision.id)) continue;
    const clause = parts.find((p) => decision.mention!.test(p.text) && !findExclusion(p));
    if (clause) add(decision.id, 'unclear', clause, 'Mentioned; check what is meant', 'mention');
  }

  return { text, findings, missing: missingFrom(findings), mode: 'partial' };
}

const ItemsSchema = z.object({
  items: z.array(
    z.object({
      decision: z.enum(DECISIONS.map((d) => d.id) as [DecisionId, ...DecisionId[]]),
      quote: z.string(),
      label: z.string(),
      status: z.enum(['confirmed', 'unclear']),
    }),
  ),
});

export type ModelItem = z.infer<typeof ItemsSchema>['items'][number];

/** Lower-cases, straightens quote marks and collapses spaces, remembering positions. */
function flatten(source: string) {
  let flat = '';
  const index: number[] = [];
  for (let i = 0; i < source.length; i++) {
    let char = source[i].replace(/[‘’]/, "'").replace(/[“”]/, '"');
    if (/\s/.test(char)) {
      if (flat.endsWith(' ')) continue;
      char = ' ';
    }
    flat += char.toLowerCase()[0];
    index.push(i);
  }
  return { flat, index };
}

/** Finds a quote in the request as whole words; null if the client did not write it. */
export function locate(text: string, quote: string): Span | null {
  const wanted = flatten(quote.trim().replace(/^["'“‘]+|["'”’.,;!?]+$/g, '')).flat.trim();
  if (wanted.length < 2) return null;
  const { flat, index } = flatten(text);
  const isWord = (c: string | undefined) => c !== undefined && /[\p{L}\p{N}]/u.test(c);
  for (let at = flat.indexOf(wanted); at >= 0; at = flat.indexOf(wanted, at + 1)) {
    if (isWord(flat[at - 1]) || isWord(flat[at + wanted.length])) continue;
    const start = index[at];
    const end = index[at + wanted.length - 1] + 1;
    return { start, end, text: text.slice(start, end) };
  }
  return null;
}

const overlaps = (a: { start: number; end: number }, b: { start: number; end: number }) =>
  a.start < b.end && b.start < a.end;

const numbers = (value: string): string[] => value.replace(/(?<=\d),(?=\d)/g, '').match(/\d+/g) ?? [];

/** Accepts only model items whose words are in the request, and downgrades doubtful ones. */
export function mergeModel(rules: Review, items: ModelItem[]): Review {
  const { text } = rules;
  const parts = clauses(text);
  const terms = vagueTerms(text);
  const accepted: Finding[] = [];

  for (const item of items) {
    let span = locate(text, item.quote);
    if (!span) continue;
    let { decision, status } = item;
    let note = `AI summary: ${item.label}`;
    const around = parts.filter((p) => overlaps(p, span!));

    // "online payment" quoted from "no online payment" is not a wanted feature.
    const excluded = around.map(findExclusion).find((e) => e && overlaps(e, span!));
    if (excluded && (decision === 'features' || decision === 'pages')) {
      span = excluded;
      decision = 'exclusions';
      note = 'Stated as not wanted';
    }

    const vague = terms.find(
      (t) => overlaps(t, span!) || (t.kind === 'uncertain' && around.some((p) => overlaps(p, t))),
    );
    const quoted = new Set(numbers(span.text));
    if (vague) {
      status = 'unclear';
      note = `"${vague.text}" can mean different things`;
    } else if (numbers(item.label).some((n) => !quoted.has(n))) {
      status = 'unclear';
      note = 'Check the number or date';
    }

    if (accepted.some((f) => f.decision === decision && overlaps(f, span!))) continue;
    accepted.push({
      id: `m${accepted.length + 1}`,
      decision,
      status,
      quote: span.text,
      start: span.start,
      end: span.end,
      note,
      source: 'model',
    });
  }

  const kept = rules.findings.filter((rule) => {
    const same = accepted.filter((f) => f.decision === rule.decision);
    if (rule.source === 'mention') return same.length === 0;
    if (rule.source === 'term') return !same.some((f) => f.status === 'unclear' && overlaps(f, rule));
    return !same.some((f) => overlaps(f, rule));
  });
  const findings = [...accepted, ...kept].sort((a, b) => a.start - b.start);
  return { text, findings, missing: missingFrom(findings), mode: 'full' };
}

export async function fetchItems(text: string): Promise<ModelItem[]> {
  const response = await fetch('/api/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: maskContacts(text) }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) throw new Error(response.status === 429 ? 'limit' : 'unavailable');
  return ItemsSchema.parse(await response.json()).items;
}
