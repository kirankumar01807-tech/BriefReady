import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseAndVerifyAnalysis } from '../src/services/geminiService.js';
import {
  verifyEvidence,
  verifyVagueTerms,
} from '../src/utils/evidenceVerifier.js';

describe('Stage 3: Deterministic Evidence Verification', () => {
  it('1. matches exact quotation and preserves exact character offsets', () => {
    const source =
      'Build a clothing store. Customers must browse products and add items to cart.';
    const quote = 'browse products and add items to cart';
    const result = verifyEvidence(quote, source, 'CONFIRMED');

    assert.equal(result.verified, true);
    assert.equal(result.evidenceStatus, 'VERIFIED_EXACT');
    assert.equal(result.evidence, quote);
    assert.equal(
      source.slice(result.evidenceSpan.start, result.evidenceSpan.end),
      quote,
    );
  });

  it('2. rejects unsupported or approximate quotations (no fuzzy match)', () => {
    const source = 'We need an e-commerce website for selling clothes.';
    const approx = 'We need an e-commerce site for selling clothing.';
    const invented = 'Payment processing via Stripe must be included.';

    const approxResult = verifyEvidence(approx, source, 'CONFIRMED');
    assert.equal(approxResult.verified, false);
    assert.equal(approxResult.evidenceStatus, 'UNVERIFIED');
    assert.equal(approxResult.evidence, '');
    assert.equal(approxResult.evidenceSpan, null);

    const inventedResult = verifyEvidence(invented, source, 'CONFIRMED');
    assert.equal(inventedResult.verified, false);
    assert.equal(inventedResult.evidenceStatus, 'UNVERIFIED');
  });

  it('3. strips evidence from MISSING requirements unconditionally', () => {
    const source = 'Build a modern website.';
    const result = verifyEvidence('Build a modern website.', source, 'MISSING');

    assert.equal(result.verified, true);
    assert.equal(result.evidenceStatus, 'NOT_APPLICABLE');
    assert.equal(result.evidence, '');
    assert.equal(result.evidenceSpan, null);
    assert.deepEqual(result.evidenceSpans, []);
  });

  it('4. preserves UNCLEAR vs MISSING distinction and downgrades unverified CONFIRMED', () => {
    const source = 'Build a modern website.';
    const payload = JSON.stringify({
      projectOverview: 'Modern website request.',
      requirements: [
        {
          id: '1',
          title: 'Modern design',
          description: 'Website should look modern.',
          status: 'UNCLEAR',
          evidence: 'Build a modern website.',
          reason: '"Modern" is subjective and unspecified.',
          category: 'design',
        },
        {
          id: '2',
          title: 'Mobile responsiveness',
          description: 'Responsive behavior is not mentioned.',
          status: 'MISSING',
          evidence: 'fabricated quote should disappear',
          reason: 'Not addressed in original request.',
          category: 'technical',
        },
        {
          id: '3',
          title: 'CMS integration',
          description: 'Client allegedly requested headless CMS.',
          status: 'CONFIRMED',
          evidence: 'use a headless CMS',
          reason: 'Claimed as confirmed.',
          category: 'technical',
        },
      ],
      vagueTerms: [
        {
          term: 'modern',
          sentence: 'Build a modern website.',
          reason: 'Subjective visual style with no references.',
          question: 'Which reference websites reflect the style you want?',
        },
      ],
      missingDecisions: ['Mobile responsiveness'],
      overallSummary: 'Vague design and missing technical decisions.',
    });

    const parsed = parseAndVerifyAnalysis(payload, source);
    assert.equal(parsed.requirements[0].status, 'UNCLEAR');
    assert.equal(parsed.requirements[0].evidenceStatus, 'VERIFIED_EXACT');
    assert.equal(parsed.requirements[1].status, 'MISSING');
    assert.equal(parsed.requirements[1].evidence, '');
    assert.equal(parsed.requirements[1].evidenceStatus, 'NOT_APPLICABLE');
    // Unverified CONFIRMED downgraded to UNCLEAR and flagged for review
    assert.equal(parsed.requirements[2].status, 'UNCLEAR');
    assert.equal(parsed.requirements[2].evidenceStatus, 'UNVERIFIED');
    assert.equal(parsed.requirements[2].needsReview, true);
    assert.equal(parsed.meta.evidenceSummary.unverifiedDowngrades, 1);
  });

  it('5. locates distinct spans for multiple requirements referencing different sentences', () => {
    const source =
      'First sentence: customers register accounts. Second sentence: admins export reports. Third sentence: launch in Q3.';
    const r1 = verifyEvidence('customers register accounts', source, 'CONFIRMED');
    const r2 = verifyEvidence('admins export reports', source, 'CONFIRMED');
    const r3 = verifyEvidence('launch in Q3', source, 'UNCLEAR');

    assert.ok(r1.evidenceSpan.start < r2.evidenceSpan.start);
    assert.ok(r2.evidenceSpan.start < r3.evidenceSpan.start);
    assert.equal(source.slice(r2.evidenceSpan.start, r2.evidenceSpan.end), 'admins export reports');
  });

  it('6. detects duplicate quotations and returns all source occurrences', () => {
    const source =
      'The checkout must be fast. Product search must also be fast for shoppers.';
    const result = verifyEvidence('be fast', source, 'UNCLEAR');

    assert.equal(result.verified, true);
    assert.equal(result.evidenceSpans.length, 2);
    assert.notEqual(result.evidenceSpans[0].start, result.evidenceSpans[1].start);
    assert.equal(
      source.slice(result.evidenceSpans[0].start, result.evidenceSpans[0].end),
      'be fast',
    );
    assert.equal(
      source.slice(result.evidenceSpans[1].start, result.evidenceSpans[1].end),
      'be fast',
    );
  });

  it('7. normalizes whitespace differences while returning exact original source slice', () => {
    const source = 'Customers   should\nbrowse\tproducts easily.';
    const aiQuote = 'Customers should browse products';
    const result = verifyEvidence(aiQuote, source, 'CONFIRMED');

    assert.equal(result.verified, true);
    assert.equal(result.evidenceStatus, 'VERIFIED_NORMALIZED');
    assert.equal(result.evidence, 'Customers   should\nbrowse\tproducts');
    assert.equal(
      source.slice(result.evidenceSpan.start, result.evidenceSpan.end),
      'Customers   should\nbrowse\tproducts',
    );
  });

  it('8. normalizes smart quotes while preserving exact original source slice', () => {
    const source = 'Build the client\u2019s \u201Cmodern\u201D clothing shop.';
    const aiQuote = 'the client\'s "modern" clothing shop';
    const result = verifyEvidence(aiQuote, source, 'UNCLEAR');

    assert.equal(result.verified, true);
    assert.equal(result.evidenceStatus, 'VERIFIED_NORMALIZED');
    assert.equal(result.evidence, 'the client\u2019s \u201Cmodern\u201D clothing shop');
  });

  it('9. verifies contextual vague terms, grounds exact sentences, and rejects absent terms', () => {
    const source =
      'We run a fast food blog. The redesign must look modern and load quickly.';
    const verified = verifyVagueTerms(
      [
        {
          term: 'modern',
          sentence: 'The redesign must look modern and load quickly.',
          reason: 'Subjective design preference.',
          question: 'Can you share 2–3 reference sites?',
        },
        {
          term: 'scalable',
          sentence: 'The platform should be scalable.',
          reason: 'Should be dropped because "scalable" is not in source.',
          question: 'N/A',
        },
        {
          term: 'quickly',
          sentence: 'hallucinated sentence not in source',
          reason: 'No measurable load-time target.',
          question: 'What target page load time (e.g., <2s) do you expect?',
        },
      ],
      source,
    );

    assert.equal(verified.length, 2);
    assert.equal(verified[0].term, 'modern');
    assert.equal(verified[0].sentence, 'The redesign must look modern and load quickly.');
    assert.equal(verified[1].term, 'quickly');
    // Snaps hallucinated sentence back to exact original sentence from source!
    assert.equal(verified[1].sentence, 'The redesign must look modern and load quickly.');
    assert.ok(verified[1].termSpan.start >= verified[1].sentenceSpan.start);
    assert.ok(verified[1].termSpan.end <= verified[1].sentenceSpan.end);
    assert.equal(
      source.slice(verified[1].termSpan.start, verified[1].termSpan.end),
      'quickly',
    );
  });

  it('10. resolves termSpan inside the flagged sentence even if the word appears earlier (e.g. "fast food" vs "fast checkout")', () => {
    const source = 'We run a fast food shop. Checkout must be fast.';
    const verified = verifyVagueTerms(
      [
        {
          term: 'fast',
          sentence: 'Checkout must be fast.',
          reason: 'Performance metric not specified.',
          question: 'What target checkout completion time do you expect?',
        },
      ],
      source,
    );

    assert.equal(verified.length, 1);
    assert.equal(verified[0].sentence, 'Checkout must be fast.');
    assert.ok(verified[0].termSpan.start >= verified[0].sentenceSpan.start);
    assert.ok(verified[0].termSpan.end <= verified[0].sentenceSpan.end);
    assert.equal(
      source.slice(verified[0].termSpan.start, verified[0].termSpan.end),
      'fast',
    );
  });
});
