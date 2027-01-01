/**
 * BriefReady Stage 6 — Deterministic Question-to-Reply Topic Association Validator
 *
 * Detects when a recorded client reply clearly addresses a different project
 * topic than its assigned clarification question, so BriefReady never silently
 * associates unrelated answers with the wrong question/requirement.
 *
 * Always preserves the client's original answer — flags mismatches for human review.
 */

const TOPIC_RULES = [
  {
    id: 'payment',
    label: 'Payment / Checkout',
    patterns: [
      /\b(payment|payments|gateway|processor|razorpay|stripe|paypal|upi|card|cards|credit\s+card|debit|checkout\s+payment|pay\s+online|billing|refund|invoice|cod|cash\s+on\s+delivery)\b/i,
    ],
  },
  {
    id: 'timeline',
    label: 'Timeline / Deadline',
    patterns: [
      /\b(deadline|launch|timeline|timeframe|schedule|milestone|milestones|delivery\s+date|due\s+date|target\s+date|go\s+live|complete\s+by|finish\s+by|quickly|asap|soon|weeks?|months?|days?|quarter|q[1-4]|20\d{2}|january|february|march|april|may|june|july|august|september|october|november|december)\b/i,
    ],
  },
  {
    id: 'budget',
    label: 'Budget / Cost',
    patterns: [
      /\b(budget|cost|price|pricing|spend|usd|inr|eur|gbp|rupees?|dollars?|euros?|pounds?|quote|estimate|affordable|financial|investment)\b/i,
      /[\$€£₹]\s*\d/,
    ],
  },
  {
    id: 'tech_stack',
    label: 'Technology Stack / Platform',
    patterns: [
      /\b(tech\s+stack|technology|platform|cms|shopify|woocommerce|wordpress|webflow|wix|magento|custom\s+build|react|next\.?js|vue|angular|node\.?js|python|django|php|laravel|framework|database|sql|mongodb|postgres|firebase|supabase)\b/i,
    ],
  },
  {
    id: 'hosting',
    label: 'Hosting / Deployment',
    patterns: [
      /\b(host|hosting|deploy|deployment|domain|dns|server|cloud|aws|azure|gcp|vercel|netlify|render|heroku|digitalocean|ssl|infrastructure)\b/i,
    ],
  },
  {
    id: 'auth',
    label: 'User Accounts / Authentication',
    patterns: [
      /\b(account|accounts|login|log\s+in|sign\s+in|sign\s+up|signup|register|registration|authentication|auth|password|guest\s+checkout|profile|profiles|roles?|permissions?)\b/i,
    ],
  },
  {
    id: 'design',
    label: 'Design / Branding',
    patterns: [
      /\b(design|modern|look|style|theme|color|colour|palette|font|typography|logo|branding|brand|mockup|figma|wireframe|reference\s+sites?|layout|ui|ux|minimal|professional|attractive)\b/i,
    ],
  },
  {
    id: 'mobile',
    label: 'Mobile / Responsiveness',
    patterns: [
      /\b(mobile|phone|phones|tablet|responsive|responsiveness|ios|android|mobile-first|desktop|screen\s+sizes?|browser)\b/i,
    ],
  },
  {
    id: 'content',
    label: 'Content / Assets',
    patterns: [
      /\b(photo|photos|image|images|video|videos|copy|copywriting|text|descriptions?|assets?|content|media|catalog|catalogue|product\s+list)\b/i,
    ],
  },
  {
    id: 'orders',
    label: 'Order Management / Admin',
    patterns: [
      /\b(order|orders|admin|dashboard|notification|notifications|email\s+alert|fulfillment|fulfilment|inventory|stock|tracking|cms\s+panel|back\s+office|reports?)\b/i,
    ],
  },
  {
    id: 'shipping',
    label: 'Shipping / Delivery',
    patterns: [
      /\b(ship|shipping|delivery\s+zones?|courier|tracking\s+number|pickup|pick-up|flat-rate|freight|international)\b/i,
    ],
  },
  {
    id: 'security',
    label: 'Security / Compliance',
    patterns: [
      /\b(secure|security|ssl|https|encryption|gdpr|pci|compliance|backup|privacy|terms)\b/i,
    ],
  },
];

const TOPIC_LABEL_MAP = Object.fromEntries(TOPIC_RULES.map((t) => [t.id, t.label]));

const GENERIC_SHORT_REPLY =
  /^(yes|no|yep|nope|sure|okay|ok|tbd|tbc|to be confirmed|not sure|not decided|undecided|none|n\/a|later|same|either|both|default|no preference)\b/i;

export function detectTopics(text) {
  const value = String(text ?? '').trim();
  if (!value) return [];
  const hits = [];
  for (const rule of TOPIC_RULES) {
    if (rule.patterns.some((re) => re.test(value))) {
      hits.push(rule.id);
    }
  }
  return hits;
}

export function getTopicLabel(topicId) {
  return TOPIC_LABEL_MAP[topicId] ?? topicId;
}

/**
 * Assesses whether a client reply addresses its assigned clarification question.
 * Returns:
 *   {
 *     status: 'matched' | 'mismatch' | 'confirmed' | 'unanswered',
 *     questionTopics: string[],
 *     answerTopics: string[],
 *     suggestedQuestionNumber: number | null,
 *     reason: string,
 *   }
 */
export function assessReplyAssociation(reply, allQuestions = []) {
  const replyQuestionNum = reply?.questionNumber ?? reply?.number;
  const answer = String(reply?.answer ?? '').trim();
  if (!answer || reply?.status !== 'answered') {
    return {
      status: 'unanswered',
      questionTopics: [],
      answerTopics: [],
      suggestedQuestionNumber: null,
      reason: '',
    };
  }

  // Respect explicit user confirmation overriding a flagged mismatch
  if (reply?.associationConfirmed) {
    return {
      status: 'confirmed',
      questionTopics: detectTopics(`${reply.question ?? ''} ${reply.relatedRequirement ?? ''}`),
      answerTopics: detectTopics(answer),
      suggestedQuestionNumber: null,
      reason: 'Association manually confirmed by reviewer.',
    };
  }

  const questionText = `${reply.question ?? ''} ${reply.relatedRequirement ?? ''}`;
  const questionTopics = detectTopics(questionText);
  const answerTopics = detectTopics(answer);

  // Short generic replies ("Yes", "No preference", "TBD") are always valid for their question
  if (answer.split(/\s+/).length <= 5 && GENERIC_SHORT_REPLY.test(answer)) {
    return {
      status: 'matched',
      questionTopics,
      answerTopics,
      suggestedQuestionNumber: null,
      reason: '',
    };
  }

  // If either side has no detectable specific topic, avoid false-positive warnings
  if (questionTopics.length === 0 || answerTopics.length === 0) {
    return {
      status: 'matched',
      questionTopics,
      answerTopics,
      suggestedQuestionNumber: null,
      reason: '',
    };
  }

  // Overlap means the reply addresses the question's topic
  const overlap = answerTopics.some((t) => questionTopics.includes(t));
  if (overlap) {
    return {
      status: 'matched',
      questionTopics,
      answerTopics,
      suggestedQuestionNumber: null,
      reason: '',
    };
  }

  // Find a better matching question (if one exists)
  let suggestedQuestionNumber = null;
  let bestScore = 0;
  for (const q of allQuestions) {
    if (q.number === replyQuestionNum) continue;
    const qTopics = detectTopics(`${q.question ?? ''} ${q.relatedRequirement ?? ''}`);
    const score = answerTopics.filter((t) => qTopics.includes(t)).length;
    if (score > bestScore) {
      bestScore = score;
      suggestedQuestionNumber = q.number;
    }
  }

  const ansLabels = answerTopics.map(getTopicLabel).join(', ');
  const qLabels = questionTopics.map(getTopicLabel).join(', ');
  const suggestionText = suggestedQuestionNumber
    ? ` Consider moving it to Q${suggestedQuestionNumber}.`
    : ' No generated question matches this topic — consider confirming or recording it as an additional note.';

  return {
    status: 'mismatch',
    questionTopics,
    answerTopics,
    suggestedQuestionNumber,
    reason: `This reply appears to address ${ansLabels}, whereas Q${replyQuestionNum} asks about ${qLabels}.${suggestionText}`,
  };
}
