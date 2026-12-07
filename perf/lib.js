// Shared helpers of the k6 scripts (docs/test-design/performance-suite.md).
import http from 'k6/http';
import { sleep } from 'k6';

export const BASE = (__ENV.BASE_URL || 'http://localhost:3456').replace(/\/+$/, '');
export const ENVIRONMENT = __ENV.PERF_ENV || 'local';
export const PROFILE = __ENV.PROFILE || 'sanity';

/** Load profiles (design section 2): sanity on every merge, load = the baseline profile, spike nightly, soak weekly. */
export const PROFILES = {
  sanity: { scenario: { executor: 'constant-vus', vus: 1, duration: '20s' } },
  ci: { scenario: { executor: 'ramping-vus', startVUs: 0, stages: [{ duration: '15s', target: 5 }, { duration: '45s', target: 5 }, { duration: '10s', target: 0 }] } },
  load: { scenario: { executor: 'ramping-vus', startVUs: 0, stages: [{ duration: '30s', target: 10 }, { duration: '2m', target: 10 }, { duration: '20s', target: 0 }] } },
  spike: { scenario: { executor: 'ramping-vus', startVUs: 0, stages: [{ duration: '10s', target: 30 }, { duration: '30s', target: 30 }, { duration: '10s', target: 0 }] } },
  soak: { scenario: { executor: 'constant-vus', vus: 10, duration: '15m' } },
};

const json = { headers: { 'Content-Type': 'application/json' } };

/** One sign-in per run (authentication budget): the token is shared by every virtual user through setup data. */
export function signIn() {
  // Sign-in is limited to 10 per minute per IP: on HTTP 429 wait for Retry-After and try again (up to 3 attempts).
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = http.post(`${BASE}/api/v1/login`, JSON.stringify({ username: __ENV.USER_NAME, password: __ENV.USER_PASSWORD }), json);
    if (res.status === 200) return res.json('token');
    if (res.status === 429 && attempt < 3) { sleep(Math.min(Number(res.headers['Retry-After'] || 60) + 1, 75)); continue; }
    throw new Error(`sign-in failed with HTTP ${res.status}`);
  }
}

export const authed = (token, extra = {}) => ({ headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, ...extra });

export function createProject(token, title) {
  const res = http.put(`${BASE}/api/v1/projects`, JSON.stringify({ title }), authed(token));
  if (res.status !== 201) throw new Error(`project creation failed with HTTP ${res.status}`);
  return res.json('id');
}

export function deleteProject(token, id) {
  http.del(`${BASE}/api/v1/projects/${id}`, null, authed(token));
}

/**
 * Thresholds from the stored baseline of the same environment AND profile (a baseline of one load shape says nothing about
 * another one). Latency thresholds are applied only when a baseline of that profile exists (design section 1): p95 at most 1.5 times the
 * baseline, error rate below 1 percent. Without a baseline file only the error rate is applied; --record-baseline writes one.
 */
export function thresholdsFrom(baselineText, names, factor = 1.5) {
  const thresholds = { http_req_failed: ['rate<0.01'], checks: ['rate>0.99'] };
  // k6 keeps a tagged sub-metric only when a threshold names it: an always-true one makes every request name measurable.
  for (const name of names) thresholds[`http_req_duration{name:${name}}`] = ['max>=0'];
  let note = 'no baseline for this environment: thresholds limited to error rate (--record-baseline writes one)';
  if (baselineText) {
    const baseline = JSON.parse(baselineText);
    for (const name of names) {
      const p95 = baseline.metrics && baseline.metrics[name] && baseline.metrics[name].p95;
      if (p95) thresholds[`http_req_duration{name:${name}}`] = [`p(95)<${Math.ceil(p95 * factor)}`, 'max>=0'];
    }
    note = `thresholds: p95 <= ${factor} x baseline of ${baseline.environment} (${baseline.recorded_at})`;
  }
  return { thresholds, note };
}

/** Summary written for every run; with RECORD_BASELINE=1 also the baseline file of the environment. */
export function summaryOf(caseId, data, names, extra = {}) {
  const metrics = {};
  for (const name of names) {
    const m = data.metrics[`http_req_duration{name:${name}}`];
    if (m) metrics[name] = { count: m.values.count, avg: m.values.avg, med: m.values.med, p90: m.values['p(90)'], p95: m.values['p(95)'], max: m.values.max };
  }
  const summary = {
    case: caseId, environment: ENVIRONMENT, profile: PROFILE, recorded_at: new Date().toISOString(),
    requests: data.metrics.http_reqs.values.count, rate: data.metrics.http_reqs.values.rate,
    error_rate: data.metrics.http_req_failed.values.rate, checks_rate: data.metrics.checks ? data.metrics.checks.values.rate : null,
    metrics, ...extra,
  };
  const out = { [`results/${caseId}-${ENVIRONMENT}-${PROFILE}.json`]: JSON.stringify(summary, null, 2) };
  if (__ENV.RECORD_BASELINE === '1') out[`baselines/${caseId}-${ENVIRONMENT}-${PROFILE}.json`] = JSON.stringify(summary, null, 2);
  return out;
}
