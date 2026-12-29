import { z } from 'zod';
import { DECISIONS, decisionName } from './decisions';
import {
  clauses,
  findAmount,
  findDate,
  findExclusion,
  maskContacts,
  sentences,
  vagueTerms,
  type Span,
  type Term,
} from './rules';
import type { DecisionId, Draft, Finding, Line, Review, Status } from './types';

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
    term?: string,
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
      term,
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
      add(decisionForTerm(term, clause), 'unclear', clause, note, 'term', term.text);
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
      term: vague?.text,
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

// An unchanged request reuses its last reply, which saves the free quota.
const replies = new Map<string, ModelItem[]>();
export const forgetReplies = () => replies.clear();

export async function fetchItems(text: string): Promise<ModelItem[]> {
  const known = replies.get(text);
  if (known) return known;
  const response = await fetch('/api/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: maskContacts(text) }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) throw new Error(response.status === 429 ? 'limit' : 'unavailable');
  const { items } = ItemsSchema.parse(await response.json());
  replies.set(text, items);
  return items;
}

export const TO_CONFIRM = 'To be confirmed';

const unique = <T>(values: T[]) => [...new Set(values)];

/** Brief, checklist and questions, built only from the client's quoted words and fixed templates. */
export function buildDraft(review: Review): Draft {
  const line = (id: string, text: string, decision?: DecisionId): Line => ({
    id,
    decision,
    text,
    origin: 'request',
  });
  const of = (decision: DecisionId, status: Status) =>
    review.findings.filter((f) => f.decision === decision && f.status === status);

  const brief = DECISIONS.map((d) => {
    const quotes = unique(of(d.id, 'confirmed').map((f) => `“${f.quote}”`));
    // An unsettled part keeps the decision open even when another part is confirmed.
    if (quotes.length === 0 || of(d.id, 'unclear').length > 0) quotes.push(TO_CONFIRM);
    return line(`b-${d.id}`, quotes.join('; '), d.id);
  });

  const checklist = (['features', 'pages', 'content'] as const).flatMap((id) =>
    unique(of(id, 'confirmed').map((f) => f.quote)).map((quote, i) =>
      line(`c-${id}-${i}`, `${decisionName(id)}: “${quote}”`),
    ),
  );
  if (checklist.length === 0) checklist.push(line('c-none', `Deliverables: ${TO_CONFIRM}`));

  // DECISIONS is already in question order: effort first, then design, then the rest.
  const questions = DECISIONS.flatMap((d) => {
    const unclear = of(d.id, 'unclear');
    if (unclear.length === 0) {
      return review.missing.includes(d.id) ? [line(`q-${d.id}`, d.question, d.id)] : [];
    }
    const words = unique(unclear.map((f) => f.term ?? f.quote)).map((w) => `“${w}”`);
    return [line(`q-${d.id}`, `You wrote ${words.join(' and ')}. ${d.question}`, d.id)];
  });

  return { brief, checklist, questions };
}

export const briefText = (draft: Draft): string =>
  [
    'PROJECT BRIEF',
    ...draft.brief.map((l) => `${l.decision ? decisionName(l.decision) : 'Note'}: ${l.text}`),
    '',
    'DELIVERABLES CHECKLIST',
    ...draft.checklist.map((l) => `[${l.done ? 'x' : ' '}] ${l.text}`),
  ].join('\n');

export const questionsText = (questions: Line[]): string =>
  questions.map((q, i) => `${i + 1}. ${q.text}`).join('\n');

/** Sentences that no finding draws on. */
export const unusedSentences = ({ text, findings }: Review): Span[] =>
  sentences(text).filter((s) => !findings.some((f) => overlaps(f, s)));

/** The user's own label wins. Lines the user wrote or changed are left alone. */
export function relabel(review: Review, draft: Draft, id: string, status: Status) {
  const target = review.findings.find((f) => f.id === id)!;
  const findings = review.findings.map((f) =>
    f.id === id ? { ...f, status, note: 'Label changed by you', term: undefined } : f,
  );
  const next: Review = { ...review, findings };
  const fresh = buildDraft(next);
  const { decision } = target;

  const brief = draft.brief.map((l) =>
    l.decision === decision && l.origin === 'request'
      ? fresh.brief.find((f) => f.id === l.id)!
      : l,
  );

  const question = fresh.questions.find((q) => q.decision === decision);
  const at = draft.questions.findIndex((q) => q.decision === decision);
  const questions = [...draft.questions];
  if (at >= 0 && questions[at].origin === 'request') {
    questions.splice(at, 1, ...(question ? [question] : []));
  } else if (at < 0 && question) {
    const order = (l: Line) => DECISIONS.findIndex((d) => d.id === l.decision);
    const before = questions.findIndex((q) => order(q) < 0 || order(q) > order(question));
    questions.splice(before < 0 ? questions.length : before, 0, question);
  }

  let checklist = draft.checklist;
  if (decision === 'features' || decision === 'pages' || decision === 'content') {
    const mine = (l: Line) => l.origin === 'request' && (l.id.startsWith(`c-${decision}-`) || l.id === 'c-none');
    const ticked = new Set(draft.checklist.filter((l) => l.done).map((l) => l.text));
    const added = fresh.checklist
      .filter((l) => l.id.startsWith(`c-${decision}-`))
      .map((l) => ({ ...l, done: ticked.has(l.text) }));
    checklist = [...draft.checklist.filter((l) => !mine(l)), ...added];
    if (checklist.length === 0) checklist = fresh.checklist.filter((l) => l.id === 'c-none');
  }

  return { review: next, draft: { brief, checklist, questions } };
}
