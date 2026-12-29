import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../api/extract';
import {
  briefText,
  buildDraft,
  locate,
  questionsText,
  mergeModel,
  reviewByRules,
  type ModelItem,
  relabel,
  unusedSentences,
} from '../src/lib/review';
import { maskContacts } from '../src/lib/rules';

const BAKERY =
  'Hi, I need a modern website for my bakery quickly. Customers should be able to see our menu and send an order request. No online payment. We have some photos. Budget is around ₹15,000.';

const about = (text: string, decision: string) =>
  reviewByRules(text).findings.filter((f) => f.decision === decision);

describe('rule review', () => {
  const review = reviewByRules(BAKERY);

  it('quotes the request exactly', () => {
    for (const f of review.findings) expect(BAKERY.slice(f.start, f.end)).toBe(f.quote);
  });

  it('marks vague words as unclear', () => {
    expect(about(BAKERY, 'look')[0].status).toBe('unclear');
    expect(about(BAKERY, 'deadline')[0].status).toBe('unclear');
  });

  it('confirms an exclusion and keeps a hedged budget unclear', () => {
    expect(about(BAKERY, 'exclusions')[0]).toMatchObject({ status: 'confirmed', quote: 'No online payment' });
    expect(about(BAKERY, 'budget').map((f) => f.status)).toEqual(['unclear']);
  });

  it('lists unanswered decisions as missing', () => {
    expect(review.missing).toEqual(expect.arrayContaining(['pages', 'purpose', 'hosting', 'done', 'upkeep']));
    expect(review.missing).not.toContain('budget');
  });

  it('confirms a stated date and budget', () => {
    const text = 'It must be live by 15 March. Our budget is Rs. 20,000.';
    expect(about(text, 'deadline')[0].status).toBe('confirmed');
    expect(about(text, 'budget')[0].status).toBe('confirmed');
  });

  it('does not read "no domain yet" as an exclusion', () => {
    expect(about('We have no domain yet and need a site.', 'exclusions')).toHaveLength(0);
  });

  it('does not treat "about" as a hedge without a number', () => {
    expect(about('A website about our school.', 'features')).toHaveLength(0);
  });

  it('invents nothing from unrelated text', () => {
    expect(reviewByRules('The weather was pleasant yesterday.').findings).toHaveLength(0);
  });
});

describe('maskContacts', () => {
  it('hides email and phone but keeps amounts', () => {
    expect(maskContacts('Mail a@b.com or call +91 98765 43210. Budget ₹15,000.')).toBe(
      'Mail [email] or call [phone]. Budget ₹15,000.',
    );
  });
});

describe('model items', () => {
  const rules = reviewByRules(BAKERY);
  const item = (decision: ModelItem['decision'], quote: string, label = 'x'): ModelItem => ({
    decision,
    quote,
    label,
    status: 'confirmed',
  });
  const merged = (...items: ModelItem[]) => mergeModel(rules, items);
  const fromModel = (...items: ModelItem[]) =>
    merged(...items).findings.filter((f) => f.source === 'model');

  it('discards a quote the client did not write', () => {
    expect(fromModel(item('pages', 'a contact page'))).toHaveLength(0);
  });

  it('matches across spacing and capitals, but only whole words', () => {
    expect(locate('See  our\nMenu now', 'our menu')?.text).toBe('our\nMenu');
    expect(locate('We know this', 'no')).toBeNull();
  });

  it('keeps a supported item as confirmed', () => {
    expect(fromModel(item('features', 'send an order request'))[0].status).toBe('confirmed');
  });

  it('downgrades vague, hedged and invented-number items', () => {
    expect(fromModel(item('look', 'modern website'))[0].status).toBe('unclear');
    expect(fromModel(item('budget', '₹15,000'))[0].status).toBe('unclear');
    expect(fromModel(item('features', 'see our menu', 'Menu with 5 items'))[0].status).toBe('unclear');
  });

  it('moves a refused feature to exclusions', () => {
    expect(fromModel(item('features', 'online payment'))[0]).toMatchObject({
      decision: 'exclusions',
      quote: 'No online payment',
    });
  });

  it('keeps vague flags and recomputes missing decisions', () => {
    const result = merged(item('purpose', 'website for my bakery'));
    expect(result.findings.some((f) => f.source === 'term' && f.decision === 'deadline')).toBe(true);
    expect(result.missing).not.toContain('purpose');
    expect(result.mode).toBe('full');
  });
});

describe('server function', () => {
  let visitor = 0;
  const call = (text: string, from = `10.0.0.${++visitor}`) =>
    POST(
      new Request('http://local/api/extract', {
        method: 'POST',
        headers: { 'x-forwarded-for': from },
        body: JSON.stringify({ text }),
      }),
    );

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('rejects short input', async () => {
    expect((await call('hi')).status).toBe(400);
  });

  it('answers 503 without a key', async () => {
    vi.stubEnv('GROQ_API_KEY', '');
    expect((await call(BAKERY)).status).toBe(503);
  });

  it('masks contacts and passes on the model reply', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test');
    const fake = vi.fn(async (_url: string, _init: RequestInit) =>
      Response.json({ choices: [{ message: { content: '{"items":[]}' } }] }),
    );
    vi.stubGlobal('fetch', fake);
    const response = await call(`${BAKERY} Mail me@x.com`);
    expect(await response.json()).toEqual({ items: [] });
    expect(String(fake.mock.calls[0][1].body)).not.toContain('me@x.com');
  });

  it('limits repeated requests from one visitor', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test');
    vi.stubGlobal('fetch', async () =>
      Response.json({ choices: [{ message: { content: '{"items":[]}' } }] }),
    );
    for (let i = 0; i < 6; i++) expect((await call(BAKERY, '9.9.9.9')).status).toBe(200);
    expect((await call(BAKERY, '9.9.9.9')).status).toBe(429);
  });

  it('reports the free limit', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test');
    vi.stubGlobal('fetch', async () => new Response('', { status: 429 }));
    expect((await call(BAKERY)).status).toBe(429);
  });
});

describe('draft', () => {
  const draft = buildDraft(reviewByRules(BAKERY));
  const brief = (id: string) => draft.brief.find((l) => l.decision === id)!.text;

  it('states only confirmed words and marks the rest', () => {
    expect(brief('exclusions')).toBe('“No online payment”');
    expect(brief('budget')).toBe('To be confirmed');
    expect(brief('hosting')).toBe('To be confirmed');
    expect(draft.checklist.map((l) => l.text)).toEqual(['Deliverables: To be confirmed']);
  });

  it('orders questions by effort and quotes unclear words', () => {
    expect(draft.questions.map((q) => q.decision).slice(0, 3)).toEqual(['features', 'pages', 'deadline']);
    expect(draft.questions.find((q) => q.decision === 'deadline')!.text).toBe(
      'You wrote “quickly”. By what date must it be live?',
    );
    expect(draft.questions.some((q) => q.decision === 'exclusions')).toBe(false);
  });

  it('copies as plain text', () => {
    expect(briefText(draft)).toContain('Exclusions: “No online payment”');
    expect(questionsText(draft.questions.slice(0, 2)).split('\n')).toHaveLength(2);
  });
});

describe('labels and unused sentences', () => {
  const review = reviewByRules(BAKERY);
  const draft = buildDraft(review);
  const budget = review.findings.find((f) => f.decision === 'budget')!;

  it('moves a relabelled point into the brief and drops its question', () => {
    const next = relabel(review, draft, budget.id, 'confirmed');
    expect(next.draft.brief.find((l) => l.decision === 'budget')!.text).toBe('“Budget is around ₹15,000”');
    expect(next.draft.questions.some((q) => q.decision === 'budget')).toBe(false);
    const back = relabel(next.review, next.draft, budget.id, 'unclear');
    expect(back.draft.questions.map((q) => q.decision)).toEqual(draft.questions.map((q) => q.decision));
  });

  it('keeps a line the user edited', () => {
    const edited = {
      ...draft,
      brief: draft.brief.map((l) =>
        l.decision === 'budget' ? { ...l, text: 'Agreed on call', origin: 'edited' as const } : l,
      ),
    };
    const next = relabel(review, edited, budget.id, 'confirmed');
    expect(next.draft.brief.find((l) => l.decision === 'budget')!.text).toBe('Agreed on call');
  });

  it('adds a confirmed feature to the checklist', () => {
    const feature = review.findings.find((f) => f.decision === 'features')!;
    const next = relabel(review, draft, feature.id, 'confirmed');
    expect(next.draft.checklist).toHaveLength(1);
    expect(next.draft.checklist[0].text).toContain('send an order request');
  });

  it('lists sentences no finding uses', () => {
    const result = reviewByRules('My dog is called Bruno. No online payment.');
    expect(unusedSentences(result).map((s) => s.text)).toEqual(['My dog is called Bruno']);
  });
});
