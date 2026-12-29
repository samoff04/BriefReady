import { decisionName } from '../lib/decisions';
import type { Finding, Review, Status } from '../lib/types';

const GROUPS: { status: Status; title: string }[] = [
  { status: 'confirmed', title: 'Confirmed' },
  { status: 'unclear', title: 'Unclear' },
];

interface Props {
  review: Review;
  selectedId: string | null;
  onSelect: (finding: Finding) => void;
}

export default function ReviewPanel({ review, selectedId, onSelect }: Props) {
  return (
    <section aria-labelledby="review-heading">
      <h2 id="review-heading">Review</h2>
      <p className="note">
        Partial review by fixed rules. It can miss points, so read the request as well. Select a
        finding to see its words.
      </p>

      {GROUPS.map(({ status, title }) => {
        const items = review.findings.filter((f) => f.status === status);
        return (
          <div key={status}>
            <h3>
              {title} ({items.length})
            </h3>
            {items.length === 0 && <p className="note">None found.</p>}
            <ul className="findings">
              {items.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    className={`finding ${status}`}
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
