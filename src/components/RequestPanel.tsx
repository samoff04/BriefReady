import { useState } from 'react';
import { MAX_LENGTH, MIN_LENGTH } from '../lib/review';
import type { Finding } from '../lib/types';

const EXAMPLE =
  'Hi, I need a modern website for my bakery quickly. Customers should be able to see our menu and send an order request. No online payment. We have some photos. Budget is around ₹15,000.';

interface Props {
  reviewed: string | null;
  initial: string;
  findings: Finding[];
  unused: { start: number; end: number }[];
  selected: Finding | null;
  checking: boolean;
  onReview: (text: string) => void;
  onSelect: (finding: Finding) => void;
}

/** The request cut at every quote boundary, so overlapping findings can be shown. */
function marked(
  text: string,
  findings: Finding[],
  unused: Props['unused'],
  selected: Finding | null,
  onSelect: Props['onSelect'],
) {
  const edges = [...findings, ...unused].flatMap((f) => [f.start, f.end]);
  const cuts = [...new Set([0, text.length, ...edges])].sort((a, b) => a - b);
  return cuts.slice(0, -1).map((from, i) => {
    const to = cuts[i + 1];
    const words = text.slice(from, to);
    const over = findings.filter((f) => f.start <= from && f.end >= to);
    if (over.length === 0) {
      const skipped = unused.some((u) => u.start <= from && u.end >= to);
      return skipped ? (
        <span key={from} className="unused" title="No finding uses this sentence">
          {words}
        </span>
      ) : (
        words
      );
    }
    const status = over.some((f) => f.status === 'unclear') ? 'unclear' : 'confirmed';
    const on = selected !== null && selected.start <= from && selected.end >= to;
    return (
      <mark key={from} className={`${status}${on ? ' is-selected' : ''}`} onClick={() => onSelect(over[0])}>
        {words}
      </mark>
    );
  });
}

export default function RequestPanel({ reviewed, initial, findings, unused, selected, checking, onReview, onSelect }: Props) {
  const [draft, setDraft] = useState(initial);

  if (reviewed !== null) {
    return (
      <section className={`source${checking ? ' scanning' : ''}`} aria-labelledby="original-heading">
        <h2 id="original-heading">The request</h2>
        <p className="original">{marked(reviewed, findings, unused, selected, onSelect)}</p>
        <ul className="legend">
          <li className="confirmed">Confirmed</li>
          <li className="unclear">Unclear</li>
          {unused.length > 0 && <li className="skipped">Not used</li>}
        </ul>
      </section>
    );
  }

  const length = draft.trim().length;
  return (
    <div className="start">
      <div className="intro">
        <h1>Know what to ask before you build</h1>
        <p className="lead">
          Paste a client’s message to get a brief that separates what they said from what they
          haven’t.
        </p>
        <form
          className="entry"
          onSubmit={(event) => {
            event.preventDefault();
            onReview(draft);
          }}
        >
          <textarea
            aria-label="Client's request"
            rows={7}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Paste the message exactly as the client sent it"
          />
          <div className="bar">
            <span className="count">
              {length > MAX_LENGTH
                ? `Too long by ${length - MAX_LENGTH}. Shorten it or review it in parts.`
                : length > 0 && length < MIN_LENGTH
                  ? 'Too short to review'
                  : `${length} / ${MAX_LENGTH}`}
            </span>
            <button type="button" onClick={() => setDraft(EXAMPLE)}>
              Use an example
            </button>
            <button type="submit" className="primary" disabled={length < MIN_LENGTH || length > MAX_LENGTH}>
              Review request
            </button>
          </div>
        </form>
      </div>
      <figure className="specimen">
        <figcaption>What a review shows</figcaption>
        <blockquote>
          I need a <span className="unclear">modern</span> website for my bakery{' '}
          <span className="unclear">quickly</span>.{' '}
          <span className="confirmed">No online payment</span>.
        </blockquote>
        <dl>
          <dt className="unclear">Unclear</dt>
          <dd>You wrote “quickly”. By what date must it be live?</dd>
          <dt className="confirmed">Confirmed</dt>
          <dd>Exclusions: “No online payment”</dd>
          <dt className="missing">Missing</dt>
          <dd>Which pages or screens do you need?</dd>
        </dl>
      </figure>
    </div>
  );
}
