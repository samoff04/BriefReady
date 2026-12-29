import { useEffect, useRef, useState } from 'react';
import DecisionMap from './components/DecisionMap';
import OutputPanel from './components/OutputPanel';
import RequestPanel from './components/RequestPanel';
import ReviewPanel from './components/ReviewPanel';
import {
  buildDraft,
  fetchItems,
  forgetReplies,
  mergeModel,
  relabel,
  reviewByRules,
  unusedSentences,
} from './lib/review';
import { clearSaved, load, save } from './lib/storage';
import type { DecisionId, Draft, Finding, Review } from './lib/types';

type Tab = 'findings' | 'brief' | 'questions';

const TABS: { id: Tab; name: string }[] = [
  { id: 'findings', name: 'Findings' },
  { id: 'brief', name: 'Brief' },
  { id: 'questions', name: 'Questions' },
];

const NOTICES = {
  checking: 'Checking with the AI model',
  done: 'AI-assisted review. Check it against the request.',
  limit: 'Partial review: request limit reached. Try again in a minute.',
  unavailable: 'Partial review: the AI model could not be reached.',
};

export default function App() {
  const [saved] = useState(load);
  const [kept, setKept] = useState('');
  const [review, setReview] = useState<Review | null>(saved?.review ?? null);
  const [draft, setDraft] = useState<Draft | null>(saved?.draft ?? null);
  const [selected, setSelected] = useState<Finding | null>(null);
  const [status, setStatus] = useState<'checking' | 'done' | 'limit' | 'unavailable'>(saved?.status ?? 'done');
  const latest = useRef(0);
  const [tab, setTab] = useState<Tab>('findings');
  const [decision, setDecision] = useState<DecisionId | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);

  useEffect(() => {
    if (review && draft && status !== 'checking') save({ review, draft, status });
  }, [review, draft, status]);

  const reset = () => {
    latest.current++;
    setReview(null);
    setDraft(null);
    setSelected(null);
    setTab('findings');
    setDecision(null);
    setFocusId(null);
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

  const select = (finding: Finding) => {
    setSelected(finding);
    setDecision(finding.decision);
    setTab('findings');
    setFocusId(null);
  };

  // A found decision shows its words; a missing one jumps to the question about it.
  const pick = (id: DecisionId) => {
    const finding = review?.findings.find((f) => f.decision === id);
    if (finding) return select(finding);
    setDecision(id);
    setSelected(null);
    if (draft && review!.findings.length > 0) {
      setTab('questions');
      setFocusId(`q-${id}`);
    }
  };

  const changeLabel = (finding: Finding) => {
    const status = finding.status === 'confirmed' ? 'unclear' : 'confirmed';
    const next = relabel(review!, draft!, finding.id, status);
    setReview(next.review);
    setDraft(next.draft);
    setSelected(next.review.findings.find((f) => f.id === finding.id)!);
  };

  const change = () => {
    const edited = draft && JSON.stringify(draft) !== JSON.stringify(buildDraft(review!));
    if (edited && !window.confirm('Changing the request discards your edits. Continue?')) return;
    setKept(review!.text);
    reset();
  };

  const empty = review !== null && review.findings.length === 0;
  const view: Tab = draft && !empty ? tab : 'findings';

  return (
    <main className={review ? 'page working' : 'page'}>
      <header>
        <span className="brand">BriefReady</span>
        {review && (
          <>
            <p className={`pill ${status}`} role="status">
              {NOTICES[status]}
            </p>
            <button type="button" onClick={change}>
              Change request
            </button>
            {draft && (
              <button type="button" title="This review is saved only in this browser"
                onClick={() => {
                  forgetReplies();
                  reset();
                }}
              >
                Delete saved review
              </button>
            )}
          </>
        )}
      </header>

      <div className={review ? 'workspace' : undefined}>
        {review && <DecisionMap review={review} active={decision} onPick={pick} />}
        <RequestPanel
          key={review ? 'reviewed' : 'entry'}
          reviewed={review?.text ?? null}
          initial={kept}
          findings={review?.findings ?? []}
          unused={review ? unusedSentences(review) : []}
          selected={selected}
          checking={status === 'checking'}
          onReview={(text) => start(text.trim())}
          onSelect={select}
        />
        {review && (
          <div className="panel">
            <nav aria-label="Result">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={view === t.id}
                  disabled={t.id !== 'findings' && (!draft || empty)}
                  onClick={() => {
                    setTab(t.id);
                    setFocusId(null);
                  }}
                >
                  {t.name}
                </button>
              ))}
            </nav>
            <div className="scroll">
              {view === 'findings' &&
                (empty && draft ? (
                  <p className="empty">
                    No project details were found, so no brief has been made. Check that you pasted the
                    client’s request.
                  </p>
                ) : (
                  <ReviewPanel
                    findings={review.findings}
                    selectedId={selected?.id ?? null}
                    onSelect={select}
                    onRelabel={draft ? changeLabel : undefined}
                  />
                ))}
              {draft && !empty && (
                <OutputPanel
                  draft={draft}
                  onChange={setDraft}
                  view={view === 'findings' ? null : view}
                  focusId={focusId}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
