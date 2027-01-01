/**
 * BriefReady Stage 5 — Pure Client Clarification Reply Helpers
 * (No side effects; directly unit-testable with node --test)
 */

export function validateReplyText(text) {
  const trimmed = String(text ?? '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Please enter the client reply before saving.' };
  }
  if (trimmed.length > 4000) {
    return { ok: false, error: 'Client reply must be 4,000 characters or fewer.' };
  }
  return { ok: true, value: trimmed };
}

export function createReplyRecord(existingRecord, newAnswer) {
  const validated = validateReplyText(newAnswer);
  if (!validated.ok) {
    return validated;
  }

  const hadPrevious = Boolean(existingRecord?.answer && existingRecord.answer.trim());
  const changed = hadPrevious && existingRecord.answer.trim() !== validated.value;

  return {
    ok: true,
    record: {
      answer: validated.value,
      status: 'answered',
      edited: Boolean(existingRecord?.edited || changed),
      updatedAt: new Date().toISOString(),
    },
  };
}

export function reopenReplyRecord(existingRecord) {
  if (!existingRecord) {
    return {
      answer: '',
      status: 'reopened',
      edited: false,
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    ...existingRecord,
    status: 'reopened',
    updatedAt: new Date().toISOString(),
  };
}

export function getReplyProgress(questions = [], repliesMap = {}) {
  const total = questions.length;
  let answered = 0;
  let reopened = 0;
  let pending = 0;

  for (const q of questions) {
    const rec = repliesMap[q.number];
    if (rec?.status === 'answered' && rec?.answer?.trim()) {
      answered += 1;
    } else if (rec?.status === 'reopened') {
      reopened += 1;
    } else {
      pending += 1;
    }
  }

  const percent = total > 0 ? Math.round((answered / total) * 100) : 0;
  return { total, answered, pending, reopened, percent };
}

export function buildClientReplyPayload(questions = [], repliesMap = {}) {
  return questions.map((q) => {
    const rec = repliesMap[q.number];
    const hasAnswer = Boolean(rec?.answer?.trim());
    const status =
      rec?.status === 'answered' && hasAnswer
        ? 'answered'
        : rec?.status === 'reopened'
          ? 'reopened'
          : 'pending';

    return {
      questionNumber: q.number,
      question: q.question,
      relatedRequirement: q.relatedRequirement || '',
      classification: q.classification || 'MISSING',
      answer: hasAnswer ? rec.answer.trim() : '',
      status,
      associationConfirmed: Boolean(rec?.associationConfirmed),
    };
  });
}
