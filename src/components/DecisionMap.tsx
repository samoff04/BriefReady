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
      <h2 id="map-heading">
        {count('confirmed')} confirmed, {count('unclear')} unclear, {count('missing')} missing
      </h2>
      {/* The key restarts the light-up when the model's result replaces the first one. */}
      <ul key={review.mode}>
        {states.map((d, i) => (
          <li key={d.id} style={{ animationDelay: `${i * 45}ms` }}>
            <button
              type="button"
              className={`tile ${d.state}`}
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
