import { useEffect, useState } from 'react';
import { decisionName } from '../lib/decisions';
import { briefText, questionsText } from '../lib/review';
import type { Draft, Line } from '../lib/types';

const SHOWN = 7;

interface Props {
  draft: Draft;
  onChange: (draft: Draft) => void;
  view: 'brief' | 'questions' | null;
  /** A question to jump to, chosen on the decision map. */
  focusId: string | null;
}

export default function OutputPanel({ draft, onChange, view, focusId }: Props) {
  const [more, setMore] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setMessage(''), 4000);
    return () => clearTimeout(timer);
  }, [message]);
  // Your own questions are never hidden behind "Show more".
  const first = draft.questions.filter((q, i) => i < SHOWN || q.origin === 'added');
  const hidden = draft.questions.length - first.length;
  const questions = more ? draft.questions : first;

  useEffect(() => {
    if (!focusId) return;
    if (!questions.some((q) => q.id === focusId)) {
      setMore(true);
      return;
    }
    document.getElementById(focusId)?.focus();
  }, [focusId, more]);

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
            rows={1}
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
    <>
      <section hidden={view !== 'brief'} aria-labelledby="brief-heading">
        <div className="actions">
          <h2 id="brief-heading">Brief</h2>
          <button type="button" onClick={() => add('brief')}>
            Add a note
          </button>
          <button type="button" className="primary" onClick={() => copy(briefText(draft), 'Brief and checklist')}>
            Copy brief and checklist
          </button>
        </div>
        <ul className="rows">
          {draft.brief.map((l) => row('brief', l, l.decision ? decisionName(l.decision) : 'Note'))}
        </ul>
        <div className="actions">
          <h3>Deliverables checklist</h3>
          <button type="button" onClick={() => add('checklist')}>
            Add an item
          </button>
        </div>
        <ul className="rows">{draft.checklist.map((l, i) => row('checklist', l, `Item ${i + 1}`))}</ul>
      </section>

      <section hidden={view !== 'questions'} aria-labelledby="questions-heading">
        <div className="actions">
          <h2 id="questions-heading">Ask the client</h2>
          <button type="button" onClick={() => add('questions')}>
            Add a question
          </button>
          <button
            type="button"
            className="primary"
            disabled={questions.length === 0}
            onClick={() => copy(questionsText(questions.filter((q) => q.text.trim())), 'Questions')}
          >
            Copy {questions.length} questions
          </button>
        </div>
        <ul className="rows">{questions.map((l, i) => row('questions', l, `Question ${i + 1}`))}</ul>
        {hidden > 0 && (
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)}>
            {more ? 'Show fewer' : `Show ${hidden} more`}
          </button>
        )}
      </section>

      <p role="status" className="toast">
        {message}
      </p>
    </>
  );
}
