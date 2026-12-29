import { useState } from 'react';
import { MAX_LENGTH, MIN_LENGTH } from '../lib/review';
import type { Finding } from '../lib/types';

const EXAMPLE =
  'Hi, I need a modern website for my bakery quickly. Customers should be able to see our menu and send an order request. No online payment. We have some photos. Budget is around ₹15,000.';

interface Props {
  reviewed: string | null;
  selected: Finding | null;
  onReview: (text: string) => void;
  onEdit: () => void;
}

export default function RequestPanel({ reviewed, selected, onReview, onEdit }: Props) {
  const [draft, setDraft] = useState(reviewed ?? '');

  if (reviewed !== null) {
    return (
      <section aria-labelledby="original-heading">
        <h2 id="original-heading">Original request</h2>
        <div className="original">
          {selected ? (
            <>
              {reviewed.slice(0, selected.start)}
              <mark>{reviewed.slice(selected.start, selected.end)}</mark>
              {reviewed.slice(selected.end)}
            </>
          ) : (
            reviewed
          )}
        </div>
        <button type="button" onClick={onEdit}>
          Change request
        </button>
      </section>
    );
  }

  const length = draft.trim().length;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onReview(draft);
      }}
    >
      <label htmlFor="request">Client's request</label>
      <textarea
        id="request"
        rows={10}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Paste the message exactly as the client sent it"
      />
      <p className="note">
        {length} of {MAX_LENGTH} characters
        {length > 0 && length < MIN_LENGTH && '. Too short to review.'}
        {length > MAX_LENGTH && '. Too long: shorten it or review it in parts.'}
      </p>
      <p className="note">
        Your text is sent to an AI model (gpt-oss-120b on Groq) with emails and phone numbers hidden.
        Do not paste confidential details.
      </p>
      <button type="submit" className="primary" disabled={length < MIN_LENGTH || length > MAX_LENGTH}>
        Review request
      </button>{' '}
      <button type="button" onClick={() => setDraft(EXAMPLE)}>
        Use an example
      </button>
    </form>
  );
}
