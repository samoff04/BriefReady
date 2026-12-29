import { useEffect, useRef, useState } from 'react';
import OutputPanel from './components/OutputPanel';
import RequestPanel from './components/RequestPanel';
import ReviewPanel from './components/ReviewPanel';
import { buildDraft, fetchItems, mergeModel, reviewByRules } from './lib/review';
import { clearSaved, load, save } from './lib/storage';
import type { Draft, Finding, Review } from './lib/types';

export default function App() {
  const [saved] = useState(load);
  const [review, setReview] = useState<Review | null>(saved?.review ?? null);
  const [draft, setDraft] = useState<Draft | null>(saved?.draft ?? null);
  const [selected, setSelected] = useState<Finding | null>(null);
  const [status, setStatus] = useState<'checking' | 'done' | 'limit' | 'unavailable'>(saved?.status ?? 'done');
  const latest = useRef(0);

  useEffect(() => {
    if (review && draft && status !== 'checking') save({ review, draft, status });
  }, [review, draft, status]);

  const reset = () => {
    latest.current++;
    setReview(null);
    setDraft(null);
    setSelected(null);
    clearSaved();
  };

  // Rule results show at once; the model's checked items replace them when they arrive.
  async function start(text: string) {
    reset();
    const run = latest.current;
    const rules = reviewByRules(text);
    setReview(rules);
    setSelected(null);
    setStatus('checking');
    try {
      const items = await fetchItems(text);
      if (run !== latest.current) return;
      const full = mergeModel(rules, items);
      setReview(full);
      setDraft(buildDraft(full));
      setSelected(null);
      setStatus('done');
    } catch (error) {
      if (run !== latest.current) return;
      setDraft(buildDraft(rules));
      setStatus(error instanceof Error && error.message === 'limit' ? 'limit' : 'unavailable');
    }
  }

  return (
    <main className="page">
      <header>
        <h1>BriefReady</h1>
        <p>Paste a project request and see what is confirmed, unclear or missing.</p>
      </header>
      <div className={review ? 'columns' : undefined}>
        <RequestPanel
          reviewed={review?.text ?? null}
          selected={selected}
          onReview={(text) => start(text.trim())}
          onEdit={() => {
            const edited = draft && JSON.stringify(draft) !== JSON.stringify(buildDraft(review!));
            if (edited && !window.confirm('Changing the request discards your edits. Continue?')) return;
            reset();
          }}
        />
        {review && (
          <ReviewPanel
            review={review}
            status={status}
            selectedId={selected?.id ?? null}
            onSelect={setSelected}
          />
        )}
      </div>
      {review && draft && review.findings.length === 0 && (
        <p className="notice">
          No project details were found, so no brief has been made. Check that you pasted the client's
          request.
        </p>
      )}
      {review && draft && review.findings.length > 0 && <OutputPanel draft={draft} onChange={setDraft} onDelete={reset} />}
    </main>
  );
}
