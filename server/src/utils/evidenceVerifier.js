/**
 * BriefReady Stage 3 — Deterministic Evidence & Vague Term Verification
 * Core principle: "An unstated detail is never presented as fact."
 *
 * Strictly verifies quotations against the exact original client request.
 * Handles whitespace and smart-quote normalization while preserving original
 * character offsets and exact source text. Never performs fuzzy/approximate matching.
 */

function normalizeChar(ch) {
  if (ch === '\u2018' || ch === '\u2019' || ch === '\u201A' || ch === '\u201B') {
    return "'";
  }
  if (ch === '\u201C' || ch === '\u201D' || ch === '\u201E' || ch === '\u201F') {
    return '"';
  }
  if (ch === '\u2013' || ch === '\u2014') {
    return '-';
  }
  return ch.toLowerCase();
}

/**
 * Normalizes a string by collapsing whitespace runs and normalizing smart quotes,
 * while tracking the exact original character index for every normalized character.
 */
function buildNormalizedIndex(text) {
  const chars = [];
  const startMap = [];
  const endMap = [];
  let prevWasSpace = true; // trim leading whitespace

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (/\s/.test(ch)) {
      if (!prevWasSpace) {
        chars.push(' ');
        startMap.push(i);
        endMap.push(i + 1);
        prevWasSpace = true;
      } else if (endMap.length > 0 && chars[chars.length - 1] === ' ') {
        endMap[endMap.length - 1] = i + 1;
      }
      continue;
    }

    chars.push(normalizeChar(ch));
    startMap.push(i);
    endMap.push(i + 1);
    prevWasSpace = false;
  }

  // Trim trailing space
  while (chars.length > 0 && chars[chars.length - 1] === ' ') {
    chars.pop();
    startMap.pop();
    endMap.pop();
  }

  return {
    normalized: chars.join(''),
    startMap,
    endMap,
  };
}

function normalizeQuery(text) {
  return buildNormalizedIndex(text).normalized;
}

/**
 * Finds all exact literal occurrences of `quote` inside `sourceText`.
 */
function findExactSpans(sourceText, quote) {
  const spans = [];
  if (!quote) return spans;

  let offset = 0;
  while (offset <= sourceText.length - quote.length) {
    const idx = sourceText.indexOf(quote, offset);
    if (idx === -1) break;
    spans.push({
      start: idx,
      end: idx + quote.length,
      text: sourceText.slice(idx, idx + quote.length),
    });
    offset = idx + Math.max(1, quote.length);
  }
  return spans;
}

/**
 * Finds all normalized (whitespace + smart-quote + case-insensitive) occurrences
 * of `quote` in `sourceText`, returning exact spans mapped back to `sourceText`.
 */
function findNormalizedSpans(sourceText, quote) {
  const spans = [];
  const normQuery = normalizeQuery(quote);
  if (!normQuery) return spans;

  const { normalized, startMap, endMap } = buildNormalizedIndex(sourceText);
  let offset = 0;

  while (offset <= normalized.length - normQuery.length) {
    const idx = normalized.indexOf(normQuery, offset);
    if (idx === -1) break;
    const origStart = startMap[idx];
    const origEnd = endMap[idx + normQuery.length - 1];
    spans.push({
      start: origStart,
      end: origEnd,
      text: sourceText.slice(origStart, origEnd),
    });
    offset = idx + Math.max(1, normQuery.length);
  }

  return spans;
}

/**
 * Verifies a candidate quotation against the original client request.
 * Returns:
 *   {
 *     verified: boolean,
 *     evidenceStatus: 'VERIFIED_EXACT' | 'VERIFIED_NORMALIZED' | 'UNVERIFIED' | 'NOT_APPLICABLE',
 *     evidence: string,         // Exact verbatim substring from sourceText, or ""
 *     evidenceSpan: { start, end, text } | null,
 *     evidenceSpans: Array<{ start, end, text }>,
 *   }
 */
export function verifyEvidence(candidateQuote, sourceText, status) {
  if (status === 'MISSING') {
    return {
      verified: true,
      evidenceStatus: 'NOT_APPLICABLE',
      evidence: '',
      evidenceSpan: null,
      evidenceSpans: [],
    };
  }

  const trimmed = typeof candidateQuote === 'string' ? candidateQuote.trim() : '';
  if (!trimmed || typeof sourceText !== 'string' || !sourceText.length) {
    return {
      verified: false,
      evidenceStatus: 'UNVERIFIED',
      evidence: '',
      evidenceSpan: null,
      evidenceSpans: [],
    };
  }

  // 1. Strict exact character match first (preserves exact casing, punctuation, spacing)
  const exactSpans = findExactSpans(sourceText, trimmed);
  if (exactSpans.length > 0) {
    return {
      verified: true,
      evidenceStatus: 'VERIFIED_EXACT',
      evidence: exactSpans[0].text,
      evidenceSpan: exactSpans[0],
      evidenceSpans: exactSpans,
    };
  }

  // 2. Careful normalization (whitespace collapse, smart quotes, case-insensitive)
  //    Still strictly contiguous substring — never fuzzy or approximate.
  const normalizedSpans = findNormalizedSpans(sourceText, trimmed);
  if (normalizedSpans.length > 0) {
    return {
      verified: true,
      evidenceStatus: 'VERIFIED_NORMALIZED',
      // Always store the exact slice from the original sourceText!
      evidence: normalizedSpans[0].text,
      evidenceSpan: normalizedSpans[0],
      evidenceSpans: normalizedSpans,
    };
  }

  // 3. Not found — reject as unsupported quotation.
  return {
    verified: false,
    evidenceStatus: 'UNVERIFIED',
    evidence: '',
    evidenceSpan: null,
    evidenceSpans: [],
  };
}

/**
 * Splits source text into sentence-like segments with exact original start/end offsets.
 */
export function extractSentencesWithOffsets(sourceText) {
  if (typeof sourceText !== 'string' || !sourceText.trim()) {
    return [];
  }

  const sentences = [];
  const regex = /[^.!?\n]+(?:[.!?]+|$)/g;
  let match;

  while ((match = regex.exec(sourceText)) !== null) {
    const raw = match[0];
    const leadingTrim = raw.length - raw.trimStart().length;
    const trimmed = raw.trim();
    if (!trimmed) continue;

    const start = match.index + leadingTrim;
    const end = start + trimmed.length;
    sentences.push({ start, end, text: sourceText.slice(start, end) });
  }

  return sentences;
}

function findWholeTermSpan(text, term) {
  const normTerm = normalizeQuery(term);
  if (!normTerm) return null;

  const { normalized, startMap, endMap } = buildNormalizedIndex(text);
  let offset = 0;

  while (offset <= normalized.length - normTerm.length) {
    const idx = normalized.indexOf(normTerm, offset);
    if (idx === -1) break;

    const before = idx === 0 ? ' ' : normalized[idx - 1];
    const after =
      idx + normTerm.length >= normalized.length
        ? ' '
        : normalized[idx + normTerm.length];

    const isWordBoundaryBefore = !/[a-z0-9]/i.test(before);
    const isWordBoundaryAfter = !/[a-z0-9]/i.test(after);

    if (isWordBoundaryBefore && isWordBoundaryAfter) {
      const origStart = startMap[idx];
      const origEnd = endMap[idx + normTerm.length - 1];
      return {
        start: origStart,
        end: origEnd,
        text: text.slice(origStart, origEnd),
      };
    }

    offset = idx + 1;
  }

  return null;
}

/**
 * Validates and grounds detected contextual vague terms against the original request.
 * Drops terms that do not actually appear in sourceText and snaps every sentence
 * to the exact verbatim sentence from sourceText.
 */
export function verifyVagueTerms(rawVagueTerms, sourceText) {
  if (!Array.isArray(rawVagueTerms) || typeof sourceText !== 'string') {
    return [];
  }

  const sentences = extractSentencesWithOffsets(sourceText);
  const seen = new Set();
  const verified = [];

  for (const entry of rawVagueTerms) {
    const isString = typeof entry === 'string';
    const rawTerm = isString ? entry.trim() : String(entry?.term ?? '').trim();
    if (!rawTerm) continue;

    const termSpan = findWholeTermSpan(sourceText, rawTerm);
    if (!termSpan) {
      // Never flag a vague term that is not actually present in the original text.
      continue;
    }

    // Prefer the sentence that AI cited if it matches verbatim AND contains the term;
    // otherwise locate the exact sentence in sourceText containing termSpan.
    let matchedSentence = null;
    if (!isString && entry?.sentence) {
      const candidateSentence = verifyEvidence(entry.sentence, sourceText, 'UNCLEAR');
      if (
        candidateSentence.verified &&
        candidateSentence.evidenceSpan &&
        findWholeTermSpan(candidateSentence.evidenceSpan.text, rawTerm)
      ) {
        matchedSentence = candidateSentence.evidenceSpan;
      }
    }

    if (!matchedSentence) {
      matchedSentence =
        sentences.find((s) => termSpan.start >= s.start && termSpan.end <= s.end) ??
        termSpan;
    }

    // Ensure termSpan points to the exact occurrence inside matchedSentence
    // (avoids grabbing e.g. "fast" from "fast food" when the flagged sentence is about "fast checkout").
    const inSentenceTerm = findWholeTermSpan(matchedSentence.text, rawTerm);
    const resolvedTermSpan = inSentenceTerm
      ? {
          start: matchedSentence.start + inSentenceTerm.start,
          end: matchedSentence.start + inSentenceTerm.end,
          text: inSentenceTerm.text,
        }
      : termSpan;

    const dedupeKey = `${normalizeQuery(resolvedTermSpan.text)}::${matchedSentence.start}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    verified.push({
      term: resolvedTermSpan.text,
      sentence: matchedSentence.text,
      sentenceSpan: {
        start: matchedSentence.start,
        end: matchedSentence.end,
        text: matchedSentence.text,
      },
      termSpan: resolvedTermSpan,
      reason: isString
        ? `The expression "${resolvedTermSpan.text}" is subjective or underspecified and needs measurable criteria.`
        : String(entry.reason ?? '').trim() ||
          `The expression "${resolvedTermSpan.text}" is subjective or underspecified and needs measurable criteria.`,
      question: isString
        ? `What specific outcome or standard do you mean by "${resolvedTermSpan.text}"?`
        : String(entry.question ?? '').trim() ||
          `What specific outcome or standard do you mean by "${resolvedTermSpan.text}"?`,
    });
  }

  return verified;
}
