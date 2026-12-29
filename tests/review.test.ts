import { describe, expect, it } from 'vitest';
import { reviewByRules } from '../src/lib/review';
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
