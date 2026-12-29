export type DecisionId =
  | 'purpose'
  | 'audience'
  | 'pages'
  | 'features'
  | 'exclusions'
  | 'content'
  | 'look'
  | 'deadline'
  | 'budget'
  | 'hosting'
  | 'done'
  | 'upkeep';

export type Status = 'confirmed' | 'unclear';

export interface Finding {
  id: string;
  decision: DecisionId;
  status: Status;
  /** Exact slice of the pasted request. */
  quote: string;
  start: number;
  end: number;
  note: string;
  /** The vague word that made it unclear. */
  term?: string;
  /** Which check produced it. */
  source: 'term' | 'fact' | 'mention' | 'model';
}

export interface Review {
  text: string;
  findings: Finding[];
  missing: DecisionId[];
  mode: 'partial' | 'full';
}

export interface Line {
  id: string;
  /** Set for brief lines and questions. */
  decision?: DecisionId;
  text: string;
  origin: 'request' | 'edited' | 'added';
  done?: boolean;
}

export interface Draft {
  brief: Line[];
  checklist: Line[];
  questions: Line[];
}
