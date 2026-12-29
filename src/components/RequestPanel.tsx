import { useState } from 'react';
import { MAX_LENGTH, MIN_LENGTH } from '../lib/review';
import type { Finding } from '../lib/types';

const EXAMPLE =
  'Hi, I need a modern website for my bakery quickly. Customers should be able to see our menu and send an order request. No online payment. We have some photos. Budget is around ₹15,000.';

// Phrases clients really write, drifting behind the first screen.
const DRIFT = [
  ['make it modern', 'unclear'],
  ['ASAP', 'unclear'],
  ['no online payment', 'confirmed'],
  ['who sends the photos?', 'missing'],
  ['live by 15 March', 'confirmed'],
  ['and more, etc.', 'unclear'],
  ['which pages?', 'missing'],
] as const;

interface Props {
  reviewed: string | null;
  initial: string;
  findings: Finding[];
  selected: Finding | null;
  checking: boolean;
  onReview: (text: string) => void;
  onSelect: (finding: Finding) => void;
}

/** The request cut at every quote boundary, so overlapping findings can be shown. */
function marked(text: string, findings: Finding[], selected: Finding | null, onSelect: Props['onSelect']) {
  const cuts = [...new Set([0, text.length, ...findings.flatMap((f) => [f.start, f.end])])].sort(
    (a, b) => a - b,
  );
  return cuts.slice(0, -1).map((from, i) => {
    const to = cuts[i + 1];
    const words = text.slice(from, to);
    const over = findings.filter((f) => f.start <= from && f.end >= to);
    if (over.length === 0) return words;
    const status = over.some((f) => f.status === 'unclear') ? 'unclear' : 'confirmed';
    const on = selected !== null && selected.start <= from && selected.end >= to;
    return (
      <mark key={from} className={`${status}${on ? ' is-selected' : ''}`} onClick={() => onSelect(over[0])}>
        {words}
      </mark>
    );
  });
}

export default function RequestPanel({ reviewed, initial, findings, selected, checking, onReview, onSelect }: Props) {
  const [draft, setDraft] = useState(initial);

  if (reviewed !== null) {
    return (
      <section className={`sheet source${checking ? ' scanning' : ''}`} aria-labelledby="original-heading">
        <h2 id="original-heading">The request</h2>
        <p className="original">{marked(reviewed, findings, selected, onSelect)}</p>
      </section>
    );
  }

  const length = draft.trim().length;
  return (
    <div className="hero">
      <ul className="drift" aria-hidden="true">
        {DRIFT.map(([words, state]) => (
          <li key={words} className={state}>
            {words}
          </li>
        ))}
      </ul>
      <h1>See what your client didn’t say</h1>
      <p className="lead">
        Paste their message. Get a brief, the gaps in it and the questions to send back.
      </p>
      <form
        className="sheet entry"
        onSubmit={(event) => {
          event.preventDefault();
          onReview(draft);
        }}
      >
        <textarea
          aria-label="Client's request"
          rows={6}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Paste the message exactly as the client sent it"
        />
        <div className="bar">
          <button type="submit" className="primary" disabled={length < MIN_LENGTH || length > MAX_LENGTH}>
            Review request
          </button>
          <button type="button" onClick={() => setDraft(EXAMPLE)}>
            Use an example
          </button>
          <span className="count">
            {length > MAX_LENGTH
              ? `Too long by ${length - MAX_LENGTH}. Shorten it or review it in parts.`
              : length > 0 && length < MIN_LENGTH
                ? 'Too short to review'
                : `${length} / ${MAX_LENGTH}`}
          </span>
        </div>
      </form>
      <p className="fine">
        Your text goes to an AI model (gpt-oss-120b on Groq), with emails and phone numbers hidden. Leave
        out confidential details.
      </p>
    </div>
  );
}
