import { useState } from 'react';
import { decisionName } from '../lib/decisions';
import { briefText, questionsText } from '../lib/review';
import type { Draft, Line } from '../lib/types';

const SHOWN = 7;

interface Props {
  draft: Draft;
  onChange: (draft: Draft) => void;
  onDelete: () => void;
}

export default function OutputPanel({ draft, onChange, onDelete }: Props) {
  const [more, setMore] = useState(false);
  const [message, setMessage] = useState('');
  // Your own questions are never hidden behind "Show more".
  const first = draft.questions.filter((q, i) => i < SHOWN || q.origin === 'added');
  const hidden = draft.questions.length - first.length;
  const questions = more ? draft.questions : first;

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(`${what} copied.`);
    } catch {
      setMessage('Could not copy. Select the text and copy it yourself.');
    }
  }

  function update(section: keyof Draft, id: string, change: Partial<Line>) {
    onChange({ ...draft, [section]: draft[section].map((l) => (l.id === id ? { ...l, ...change } : l)) });
  }

  function add(section: keyof Draft) {
    const line: Line = { id: `u-${Date.now()}`, text: '', origin: 'added' };
    onChange({ ...draft, [section]: [...draft[section], line] });
  }

  function remove(section: keyof Draft, id: string) {
    onChange({ ...draft, [section]: draft[section].filter((l) => l.id !== id) });
  }

  function row(section: keyof Draft, line: Line, label: string) {
    return (
      <li key={line.id} className="row">
        {section === 'checklist' && (
          <input
            type="checkbox"
            aria-label={`Done: ${line.text}`}
            checked={line.done ?? false}
            onChange={(e) => update(section, line.id, { done: e.target.checked })}
          />
        )}
        <div className="field">
          <label htmlFor={line.id}>
            {label}
            {line.origin === 'added' && <span className="tag">Added by you</span>}
            {line.origin === 'edited' && <span className="tag">Edited by you</span>}
          </label>
          <textarea
            id={line.id}
            rows={2}
            value={line.text}
            onChange={(e) =>
              update(section, line.id, {
                text: e.target.value,
                origin: line.origin === 'added' ? 'added' : 'edited',
              })
            }
          />
        </div>
        {(section !== 'brief' || line.origin === 'added') && (
          <button type="button" aria-label={`Remove ${label}`} onClick={() => remove(section, line.id)}>
            Remove
          </button>
        )}
      </li>
    );
  }

  return (
    <div className="output">
      <section aria-labelledby="brief-heading">
        <h2 id="brief-heading">Brief</h2>
        <ul className="rows">
          {draft.brief.map((l) => row('brief', l, l.decision ? decisionName(l.decision) : 'Note'))}
        </ul>
        <button type="button" onClick={() => add('brief')}>
          Add a note
        </button>

        <h2>Deliverables checklist</h2>
        <ul className="rows">{draft.checklist.map((l, i) => row('checklist', l, `Item ${i + 1}`))}</ul>
        <button type="button" onClick={() => add('checklist')}>
          Add an item
        </button>{' '}
        <button type="button" className="primary" onClick={() => copy(briefText(draft), 'Brief and checklist')}>
          Copy brief and checklist
        </button>
      </section>

      <section aria-labelledby="questions-heading">
        <h2 id="questions-heading">Questions for the client</h2>
        <ul className="rows">{questions.map((l, i) => row('questions', l, `Question ${i + 1}`))}</ul>
        {hidden > 0 && (
          <>
            <button type="button" aria-expanded={more} onClick={() => setMore(!more)}>
              {more ? 'Show fewer' : `Show ${hidden} more`}
            </button>{' '}
          </>
        )}
        <button type="button" onClick={() => add('questions')}>
          Add a question
        </button>{' '}
        <button
          type="button"
          className="primary"
          disabled={questions.length === 0}
          onClick={() => copy(questionsText(questions.filter((q) => q.text.trim())), 'Questions')}
        >
          Copy {questions.length} questions
        </button>
      </section>

      <p role="status" className="note">
        {message}
      </p>
      <p>
        <button type="button" onClick={onDelete}>
          Delete saved review
        </button>{' '}
        <span className="note">This review is saved only in this browser.</span>
      </p>
    </div>
  );
}
