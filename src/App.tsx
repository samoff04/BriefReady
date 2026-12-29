import { useRef, useState } from 'react';
import RequestPanel from './components/RequestPanel';
import ReviewPanel from './components/ReviewPanel';
import { fetchItems, mergeModel, reviewByRules } from './lib/review';
import type { Finding, Review } from './lib/types';

export default function App() {
  const [review, setReview] = useState<Review | null>(null);
  const [selected, setSelected] = useState<Finding | null>(null);
  const [status, setStatus] = useState<'checking' | 'done' | 'limit' | 'unavailable'>('done');
  const latest = useRef(0);

  // Rule results show at once; the model's checked items replace them when they arrive.
  async function start(text: string) {
    const run = ++latest.current;
    const rules = reviewByRules(text);
    setReview(rules);
    setSelected(null);
    setStatus('checking');
    try {
      const items = await fetchItems(text);
      if (run !== latest.current) return;
      setReview(mergeModel(rules, items));
      setSelected(null);
      setStatus('done');
    } catch (error) {
      if (run !== latest.current) return;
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
          onReview={start}
          onEdit={() => {
            latest.current++;
            setReview(null);
            setSelected(null);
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
    </main>
  );
}
