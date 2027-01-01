/**
 * BriefReady Stage 4 — Readable Copy/Export Formatters & Safe Clipboard Helper
 */

export function formatDeliverablesAsText(deliverables = []) {
  const lines = ['DELIVERABLES CHECKLIST', '======================'];

  if (deliverables.length === 0) {
    lines.push('To be confirmed — no deliverables listed.');
    return lines.join('\n');
  }

  for (const item of deliverables) {
    const check = item.completed ? '[x]' : '[ ]';
    const customTag = item.isCustom ? ' [Manual]' : '';
    lines.push(`${check} ${item.title} (${item.status})${customTag}`);
    lines.push(`    ${item.description}`);
    if (item.evidence) {
      lines.push(`    Evidence: "${item.evidence}"`);
    }
  }

  return lines.join('\n');
}

export function formatQuestionsAsText(questions = [], clientReplies = {}) {
  const lines = ['CLARIFICATION QUESTIONS', '======================='];

  if (questions.length === 0) {
    lines.push('No clarification questions generated.');
    return lines.join('\n');
  }

  for (const q of questions) {
    const rec = clientReplies[q.number];
    const statusLabel =
      rec?.status === 'answered' && rec?.answer?.trim()
        ? 'Answered'
        : rec?.status === 'reopened'
          ? 'Reopened'
          : 'Pending';
    lines.push(
      `${q.number}. [${q.priority} | ${q.classification} | ${statusLabel}] ${q.question}`,
    );
    lines.push(`   Reason: ${q.reason}`);
    lines.push(`   Related requirement: ${q.relatedRequirement}`);
    if (rec?.answer?.trim()) {
      lines.push(`   Client reply: "${rec.answer.trim()}"`);
    }
  }

  return lines.join('\n');
}

export function formatBriefAsText(brief, clientReplies = {}) {
  if (!brief) return '';

  const lines = [];
  const overview = brief.overview ?? {};

  lines.push(
    `PROJECT BRIEF: ${overview.projectName || 'Untitled Project Brief'}${overview.projectNameIsProvisional ? ' (Provisional)' : ''}`,
  );
  lines.push('='.repeat(Math.max(20, (overview.projectName || '').length + 15)));
  lines.push('');
  lines.push('1. PROJECT OVERVIEW');
  lines.push(`Purpose: ${overview.purpose || 'To be confirmed'}`);
  lines.push(`Stated Objective: ${overview.statedObjective || 'To be confirmed'}`);
  lines.push(`Description: ${overview.shortDescription || 'To be confirmed'}`);
  lines.push('');

  lines.push('2. PROJECT REQUIREMENTS');
  if (brief.requirementsByCategory?.length > 0) {
    for (const group of brief.requirementsByCategory) {
      lines.push(`\n${group.category}:`);
      for (const item of group.items) {
        const srcTag = item.source === 'client_reply' ? ' [From Client Reply]' : '';
        lines.push(`  - [${item.status}]${srcTag} ${item.title}: ${item.description}`);
        if (item.source === 'client_reply' && item.replyQuote) {
          lines.push(`    Client reply: "${item.replyQuote}"`);
        } else if (item.evidence) {
          lines.push(`    Evidence: "${item.evidence}"`);
        }
      }
    }
  } else {
    lines.push('No categorized requirements available.');
  }
  lines.push('');

  lines.push('3. ' + formatDeliverablesAsText(brief.deliverables).replace(/^DELIVERABLES CHECKLIST\n=+\n?/, 'DELIVERABLES CHECKLIST\n'));
  lines.push('');

  const scope = brief.scope ?? { included: [], excluded: [], unresolved: [] };
  lines.push('4. SCOPE & EXCLUSIONS');
  lines.push('Included:');
  if (scope.included?.length > 0) {
    scope.included.forEach((s) => lines.push(`  - ${s}`));
  } else {
    lines.push('  - To be confirmed');
  }
  lines.push('Explicitly Excluded:');
  if (scope.excluded?.length > 0) {
    scope.excluded.forEach((s) => lines.push(`  - ${s}`));
  } else {
    lines.push('  - None explicitly stated');
  }
  lines.push('Unresolved Decisions:');
  if (scope.unresolved?.length > 0) {
    scope.unresolved.forEach((s) => lines.push(`  - ${s}`));
  } else {
    lines.push('  - None flagged');
  }
  lines.push('');

  lines.push('5. CLIENT RESPONSIBILITIES');
  if (brief.clientResponsibilities?.length > 0) {
    for (const r of brief.clientResponsibilities) {
      const srcTag = r.source === 'client_reply' ? ' [From Client Reply]' : '';
      lines.push(`  - ${r.title}${srcTag}: ${r.description}`);
      if (r.source === 'client_reply' && r.replyQuote) {
        lines.push(`    Client reply: "${r.replyQuote}"`);
      } else if (r.evidence) {
        lines.push(`    Evidence: "${r.evidence}"`);
      }
    }
  } else {
    lines.push('  - None explicitly stated by the client (To be confirmed).');
  }
  lines.push('');

  const tb = brief.timelineAndBudget ?? {};
  lines.push('6. TIMELINE & BUDGET');
  lines.push(`Deadline: ${tb.deadline || 'To be confirmed'}${tb.deadlineSource === 'client_reply' ? ' [From Client Reply]' : ''}`);
  if (tb.deadlineEvidence) lines.push(`  Evidence: "${tb.deadlineEvidence}"`);
  lines.push(`Budget: ${tb.budget || 'To be confirmed'}${tb.budgetSource === 'client_reply' ? ' [From Client Reply]' : ''}`);
  if (tb.budgetEvidence) lines.push(`  Evidence: "${tb.budgetEvidence}"`);
  lines.push('Milestones:');
  if (tb.milestones?.length > 0) {
    tb.milestones.forEach((m) =>
      lines.push(`  - ${m.title} (${m.timing})${m.evidence ? ` — "${m.evidence}"` : ''}`),
    );
  } else {
    lines.push('  - To be confirmed');
  }
  lines.push('');

  lines.push('7. ' + formatQuestionsAsText(brief.clarificationQuestions, clientReplies).replace(/^CLARIFICATION QUESTIONS\n=+\n?/, 'CLARIFICATION QUESTIONS\n'));
  lines.push('');
  lines.push('---');
  lines.push('Generated with BriefReady — "An unstated detail is never presented as fact."');

  return lines.join('\n');
}

export async function copyToClipboard(text) {
  if (!text || typeof text !== 'string') {
    throw new Error('Nothing available to copy.');
  }

  if (navigator?.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  // Fallback for restricted contexts without navigator.clipboard
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(textarea);

  if (!ok) {
    throw new Error('Clipboard permission denied. Please copy manually.');
  }
}
