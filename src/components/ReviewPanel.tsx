import { useEffect, useRef } from 'react';
import { decisionName } from '../lib/decisions';
import type { Finding } from '../lib/types';
import { STATE_NAME } from './DecisionMap';

interface Props {
  findings: Finding[];
  selectedId: string | null;
  onSelect: (finding: Finding) => void;
}

export default function ReviewPanel({ findings, selectedId, onSelect }: Props) {
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    list.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [selectedId]);

  return (
    <ul className="findings" ref={list}>
      {findings.map((f) => (
        <li key={f.id}>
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
        </li>
      ))}
    </ul>
  );
}
