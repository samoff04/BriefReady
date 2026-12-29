import { decisionName } from '../lib/decisions';
import type { Finding, Review, Status } from '../lib/types';

const GROUPS: { status: Status; title: string }[] = [
  { status: 'confirmed', title: 'Confirmed' },
  { status: 'unclear', title: 'Unclear' },
];

const NOTICES = {
  checking: 'Checking with the AI model. Results by fixed rules are shown meanwhile.',
  done: 'AI-assisted review. Quotes are checked against the request, but points can be missed or misread.',
  limit: 'Partial review by fixed rules: the request limit is reached. Try again in a minute.',
  unavailable: 'Partial review by fixed rules: the AI model could not be reached.',
};

interface Props {
  review: Review;
  status: keyof typeof NOTICES;
  selectedId: string | null;
  onSelect: (finding: Finding) => void;
}

export default function ReviewPanel({ review, status, selectedId, onSelect }: Props) {
  return (
    <section aria-labelledby="review-heading">
      <h2 id="review-heading">Review</h2>
      <p className="note" role="status">
        {NOTICES[status]}
      </p>
      <p className="note">Select a finding to see its words.</p>

      {GROUPS.map(({ status: group, title }) => {
        const items = review.findings.filter((f) => f.status === group);
        return (
          <div key={group}>
            <h3>
              {title} ({items.length})
            </h3>
            {items.length === 0 && <p className="note">None found.</p>}
            <ul className="findings">
              {items.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    className={`finding ${group}`}
                    aria-pressed={f.id === selectedId}
                    onClick={() => onSelect(f)}
                  >
                    <strong>{decisionName(f.decision)}</strong>
                    <q>{f.quote}</q>
                    <span className="note">{f.note}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}

      <h3>Missing ({review.missing.length})</h3>
      <ul className="missing">
        {review.missing.map((id) => (
          <li key={id}>{decisionName(id)}</li>
        ))}
      </ul>
    </section>
  );
}
