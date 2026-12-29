import type { DecisionId } from './types.js';

export interface Decision {
  id: DecisionId;
  name: string;
  /** 1 affects effort most, 3 least. */
  tier: 1 | 2 | 3;
  question: string;
  /** Words showing that the request touches this decision. */
  mention?: RegExp;
}

export const DECISIONS: Decision[] = [
  {
    id: 'features',
    name: 'Features',
    tier: 1,
    question: 'What must a visitor be able to do on the site?',
    mention: /\b(forms?|log ?in|sign[- ]?up|payments?|cart|checkout|bookings?|search|order(?:s|ing)?|chat|dashboard|map|newsletter|admin)\b/i,
  },
  {
    id: 'pages',
    name: 'Pages or screens',
    tier: 1,
    question: 'Which pages or screens do you need?',
    mention: /\b(pages?|homepage|about us|gallery|screens?)\b/i,
  },
  {
    id: 'deadline',
    name: 'Deadline',
    tier: 1,
    question: 'By what date must it be live?',
    mention: /\b(deadline|launch|go(?:es)? live)\b/i,
  },
  {
    id: 'audience',
    name: 'Audience',
    tier: 2,
    question: 'Who is it mainly for?',
    mention: /\b(customers?|users?|visitors?|students?|clients?|patients?|members?|parents?|audience)\b/i,
  },
  {
    id: 'look',
    name: 'Look and references',
    tier: 2,
    question: 'Can you share two sites you like?',
    mention: /\b(colou?rs?|design|style|theme|reference)\b|https?:\/\//i,
  },
  {
    id: 'content',
    name: 'Content',
    tier: 2,
    question: 'Who will supply the text and images, and when?',
    mention: /\b(photos?|images?|pictures?|videos?|logo|text|content|copywriting)\b/i,
  },
  {
    id: 'purpose',
    name: 'Purpose',
    tier: 3,
    question: 'What should this site achieve for you?',
    mention: /\b(goal|purpose|aim|so that|want to (?:sell|show|reach|attract|take|promote))\b/i,
  },
  {
    id: 'exclusions',
    name: 'Exclusions',
    tier: 3,
    question: 'Is there anything you do not want in this version?',
  },
  {
    id: 'budget',
    name: 'Budget',
    tier: 3,
    question: 'What is the upper limit, and what must it cover?',
    mention: /\b(budget|price|cost)\b/i,
  },
  {
    id: 'hosting',
    name: 'Hosting and domain',
    tier: 3,
    question: 'Do you already have a domain or hosting?',
    mention: /\b(hosting|hosted|domain|server)\b/i,
  },
  {
    id: 'done',
    name: 'Definition of done',
    tier: 3,
    question: 'What must work for you to call it finished?',
    mention: /\b(done when|finished when|acceptance|must work)\b/i,
  },
  {
    id: 'upkeep',
    name: 'Revisions and upkeep',
    tier: 3,
    question: 'How many rounds of changes, and who updates it later?',
    mention: /\b(maintenance|maintain|revisions?|updates?|support)\b/i,
  },
];

export const decisionName = (id: DecisionId): string =>
  DECISIONS.find((d) => d.id === id)!.name;
