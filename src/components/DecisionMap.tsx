import { DECISIONS } from '../lib/decisions';
import type { DecisionId, Review } from '../lib/types';

export type State = 'confirmed' | 'unclear' | 'missing';

export const STATE_NAME: Record<State, string> = {
  confirmed: 'Confirmed',
  unclear: 'Unclear',
  missing: 'Missing',
};

export function stateOf(review: Review, id: DecisionId): State {
  const found = review.findings.filter((f) => f.decision === id);
  if (found.length === 0) return 'missing';
  return found.some((f) => f.status === 'unclear') ? 'unclear' : 'confirmed';
}

/** Width of each room out of 12 columns; the rooms that change the effort most get more space. */
export const SPAN: Record<DecisionId, number> = {
  features: 5, pages: 3, deadline: 4,
  audience: 4, look: 4, content: 4,
  purpose: 3, exclusions: 3, budget: 3, hosting: 3,
  done: 6, upkeep: 6,
};

interface Props {
  review: Review;
  active: DecisionId | null;
  onPick: (id: DecisionId) => void;
}

export default function DecisionMap({ review, active, onPick }: Props) {
  const states = DECISIONS.map((d) => ({ ...d, state: stateOf(review, d.id) }));
  const count = (state: State) => states.filter((d) => d.state === state).length;

  return (
    <section className="map" aria-labelledby="map-heading">
      <div className="map-head">
        <h2 id="map-heading">{count('confirmed')} of 12 rooms built</h2>
        <p>
          {count('confirmed')} confirmed, {count('unclear')} unclear, {count('missing')} missing
        </p>
      </div>
      {/* The key redraws the plan when the model's result replaces the first one. */}
      <ul className="plan" key={review.mode}>
        {states.map((d, i) => (
          <li key={d.id} style={{ gridColumn: `span ${SPAN[d.id]}`, animationDelay: `${i * 60}ms` }}>
            <button
              type="button"
              className={`room ${d.state}`}
              aria-pressed={active === d.id}
              onClick={() => onPick(d.id)}
            >
              <span>{d.name}</span>
              <small>{STATE_NAME[d.state]}</small>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
