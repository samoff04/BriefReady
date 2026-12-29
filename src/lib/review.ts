import { DECISIONS } from './decisions';
import { clauses, findAmount, findDate, findExclusion, vagueTerms, type Span, type Term } from './rules';
import type { DecisionId, Finding, Review, Status } from './types';

export const MAX_LENGTH = 4000;
export const MIN_LENGTH = 15;

const DEADLINE_CUE = /\b(by|before|deadline|launch|live|within|in \d|due|deliver|ready|need)\b/i;
const BUDGET_CUE = /\b(budget|pay|spend|cost|under|up ?to|maximum|max)\b/i;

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
  const add = (decision: DecisionId, status: Status, span: Span, note: string) => {
    findings.push({
      id: `f${findings.length + 1}`,
      decision,
      status,
      quote: span.text,
      start: span.start,
      end: span.end,
      note,
    });
  };

  const parts = clauses(text);
  const terms = vagueTerms(text);
  const termsIn = (clause: Span) => terms.filter((t) => t.start >= clause.start && t.end <= clause.end);

  for (const clause of parts) {
    const vague = termsIn(clause);
    const hedged = vague.some((t) => t.kind === 'uncertain');

    for (const term of vague) {
      add(decisionForTerm(term, clause), 'unclear', clause, `"${term.text}" can mean different things`);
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
    if (clause) add(decision.id, 'unclear', clause, 'Mentioned; check what is meant');
  }

  const covered = new Set(findings.map((f) => f.decision));
  const missing = DECISIONS.map((d) => d.id).filter((id) => !covered.has(id));

  return { text, findings, missing };
}
