import { useEffect, useRef } from 'react';
import { DECISIONS, decisionName } from '../lib/decisions';
import type { DecisionId, Finding } from '../lib/types';
import { STATE_NAME, type State } from './DecisionMap';

interface Props {
  findings: Finding[];
  selectedId: string | null;
  onSelect: (finding: Finding) => void;
  /** Absent while the review is still being checked. */
  onRelabel?: (finding: Finding) => void;
}

export default function ReviewPanel({ findings, selectedId, onSelect, onRelabel }: Props) {
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    list.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [selectedId]);

  return (
    <ul className="findings" ref={list}>
      {findings.map((f) => (
        <li key={f.id} className={f.status}>
          <button
            type="button"
            className={`finding ${f.status}`}
            aria-pressed={f.id === selectedId}
            onClick={() => onSelect(f)}
          >
            <span className="meta">
              <strong>{decisionName(f.decision)}</strong>
              <em>{STATE_NAME[f.status]}</em>
            </span>
            <q>{f.quote}</q>
            <small>{f.note}</small>
          </button>
          {onRelabel && (
            <button type="button" className="relabel" onClick={() => onRelabel(f)}>
              Mark as {f.status === 'confirmed' ? 'unclear' : 'confirmed'}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

interface RoomProps {
  id: DecisionId;
  state: State;
  /** The wording in the draft, which the user may have edited. */
  question?: string;
  /** Absent until there is a draft to edit. */
  onEdit?: () => void;
  onClose: () => void;
}

export function RoomCard({ id, state, question, onEdit, onClose }: RoomProps) {
  const decision = DECISIONS.find((d) => d.id === id)!;
  const card = useRef<HTMLElement>(null);

  // On a narrow screen the card is below the plan, so bring it into view.
  useEffect(() => {
    card.current?.scrollIntoView({ block: 'nearest' });
  }, [id]);

  return (
    <section ref={card} className={`card ${state}`} aria-labelledby="room-heading">
      <h2 id="room-heading">{decision.name}</h2>
      <p className="card-state">{STATE_NAME[state]}</p>
      {state === 'missing' && <p>The request never settles this.</p>}
      {state !== 'confirmed' && (
        <div className="ask">
          <span>Question for the client</span>
          <strong>{question ?? decision.question}</strong>
        </div>
      )}
      <div className="card-actions">
        {question !== undefined && onEdit && (
          <button type="button" className="primary" onClick={onEdit}>
            Edit question
          </button>
        )}
        <button type="button" onClick={onClose}>
          Show all findings
        </button>
      </div>
    </section>
  );
}
