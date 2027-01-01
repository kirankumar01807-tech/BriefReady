const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function request(path, options = {}) {
  const url = `${API_BASE_URL}${path}`;
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  return {
    ok: response.ok,
    status: response.status,
    data,
  };
}

/**
 * Checks whether the BriefReady Express backend is reachable and whether Gemini is configured.
 */
export async function checkApiHealth() {
  return request('/api/health', { method: 'GET' });
}

/**
 * Sends a raw client request to POST /api/analyze for Gemini analysis.
 */
export async function analyzeClientRequest(requestText) {
  return request('/api/analyze', {
    method: 'POST',
    body: JSON.stringify({ requestText }),
  });
}

/**
 * Sends the original request + verified/reviewed analysis to POST /api/brief.
 */
export async function generateProjectBrief(requestText, analysis) {
  return request('/api/brief', {
    method: 'POST',
    body: JSON.stringify({ requestText, analysis }),
  });
}

/**
 * Updates the current project brief using saved client clarification replies via POST /api/brief/update.
 */
export async function updateBriefWithReplies(payload) {
  return request('/api/brief/update', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
