import { useState } from 'react';
import RequestPanel from './components/RequestPanel';
import ReviewPanel from './components/ReviewPanel';
import { reviewByRules } from './lib/review';
import type { Finding, Review } from './lib/types';

export default function App() {
  const [review, setReview] = useState<Review | null>(null);
  const [selected, setSelected] = useState<Finding | null>(null);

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
          onReview={(text) => setReview(reviewByRules(text))}
          onEdit={() => {
            setReview(null);
            setSelected(null);
          }}
        />
        {review && (
          <ReviewPanel review={review} selectedId={selected?.id ?? null} onSelect={setSelected} />
        )}
      </div>
    </main>
  );
}
