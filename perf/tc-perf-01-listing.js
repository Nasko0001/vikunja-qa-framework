// TC-PERF-01: task listing under load (SRS-NF-008). Pages of 50 items over a project of 120 tasks (design section 3).
import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE, PROFILE, PROFILES, authed, createProject, deleteProject, signIn, summaryOf, thresholdsFrom } from './lib.js';

const NAMES = ['list_v2_first', 'list_v2_last', 'list_v1', 'projects'];
let baselineText = null;
try { baselineText = open(`./baselines/tc-perf-01-${__ENV.PERF_ENV || 'local'}-${PROFILE}.json`); } catch (e) { /* no baseline yet */ }
const { thresholds, note } = thresholdsFrom(baselineText, NAMES);
if (__VU === 0) console.log(note);

export const options = { scenarios: { listing: PROFILES[PROFILE].scenario }, thresholds, summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'max'] };

export function setup() {
  const token = signIn();
  const project = createProject(token, `[TEST] perf listing ${Date.now()}`);
  // 120 tasks with three v2 bulk calls (at most 100 per call).
  for (const size of [50, 50, 20]) {
    const tasks = Array.from({ length: size }, (_, i) => ({ title: `[TEST] perf task ${i}` }));
    const res = http.post(`${BASE}/api/v2/projects/${project}/tasks/bulk`, JSON.stringify({ tasks }), authed(token));
    if (res.status !== 201) throw new Error(`bulk create failed with HTTP ${res.status}`);
  }
  return { token, project };
}

export default function (data) {
  const params = (name) => authed(data.token, { tags: { name } });
  const first = http.get(`${BASE}/api/v2/projects/${data.project}/tasks?per_page=50&page=1`, params('list_v2_first'));
  check(first, { 'v2 page 1: 200 with 50 items of 120': (r) => r.status === 200 && r.json('items').length === 50 && r.json('total') === 120 && r.json('total_pages') === 3 });
  const last = http.get(`${BASE}/api/v2/projects/${data.project}/tasks?per_page=50&page=3`, params('list_v2_last'));
  check(last, { 'v2 page 3: 200 with 20 items': (r) => r.status === 200 && r.json('items').length === 20 });
  const v1 = http.get(`${BASE}/api/v1/projects/${data.project}/tasks?per_page=50`, params('list_v1'));
  check(v1, { 'v1: 200, 50 items, 3 pages': (r) => r.status === 200 && r.json().length === 50 && r.headers['X-Pagination-Total-Pages'] === '3' });
  const all = http.get(`${BASE}/api/v1/projects`, params('projects'));
  check(all, { 'projects: 200': (r) => r.status === 200 });
  sleep(0.1 + Math.random() * 0.4);
}

export function teardown(data) {
  deleteProject(data.token, data.project);
}

export function handleSummary(data) {
  return summaryOf('tc-perf-01', data, NAMES, { dataset: { tasks: 120, page_size: 50 } });
}
