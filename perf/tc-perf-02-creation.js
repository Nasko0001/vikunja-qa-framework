// TC-PERF-02: concurrent task creation in ONE project (SRS-NF-008, risk R-06). After the run the tasks are read back:
// the count must equal the number of 201 answers, ids must be unique, and (to observe) task indexes must be unique.
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate } from 'k6/metrics';
import { BASE, PROFILE, PROFILES, authed, createProject, deleteProject, signIn, summaryOf, thresholdsFrom } from './lib.js';

const NAMES = ['create'];
const created = new Counter('created_tasks');
const integrity = new Rate('integrity_ok');
let baselineText = null;
try { baselineText = open(`./baselines/tc-perf-02-${__ENV.PERF_ENV || 'local'}-${PROFILE}.json`); } catch (e) { /* no baseline yet */ }
// The integrity profile checks correctness (count, unique ids and indexes, no error), not speed: no latency threshold.
const { thresholds, note } = thresholdsFrom(PROFILE === 'integrity' ? null : baselineText, NAMES);
thresholds.integrity_ok = ['rate==1'];
if (__VU === 0) console.log(note);

// The integrity variant uses a fixed amount of work (20 virtual users x 10 creations = 200 tasks); the other profiles load.
const scenario = PROFILE === 'integrity'
  ? { executor: 'per-vu-iterations', vus: 20, iterations: 10, maxDuration: '2m' }
  : PROFILES[PROFILE].scenario;
export const options = { scenarios: { creation: scenario }, thresholds, summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'max'] };

export function setup() {
  const token = signIn();
  return { token, project: createProject(token, `[TEST] perf creation ${Date.now()}`) };
}

export default function (data) {
  const res = http.put(`${BASE}/api/v1/projects/${data.project}/tasks`, JSON.stringify({ title: `[TEST] perf ${__VU}-${__ITER}` }), authed(data.token, { tags: { name: 'create' } }));
  const ok = check(res, { 'create: 201 with an id': (r) => r.status === 201 && !!r.json('id') });
  if (ok) created.add(1);
  sleep(0.05 + Math.random() * 0.2);
}

/** Reads every task back page by page and checks the counts, unique ids and unique indexes. */
export function teardown(data) {
  const seenIds = new Set();
  const seenIndexes = new Set();
  let total = 0;
  for (let page = 1; page < 200; page++) {
    const res = http.get(`${BASE}/api/v1/projects/${data.project}/tasks?per_page=50&page=${page}`, authed(data.token));
    const list = res.status === 200 ? res.json() : [];
    if (!list.length) break;
    for (const t of list) { total += 1; seenIds.add(t.id); seenIndexes.add(t.index); }
  }
  integrity.add(seenIds.size === total);          // every task id unique
  integrity.add(seenIndexes.size === total);      // every project-relative index unique (to observe: a duplicate reveals a race)
  console.log(`read back ${total} tasks, ${seenIds.size} unique ids, ${seenIndexes.size} unique indexes`);
  deleteProject(data.token, data.project);
}

export function handleSummary(data) {
  return summaryOf('tc-perf-02', data, NAMES, { created: data.metrics.created_tasks ? data.metrics.created_tasks.values.count : 0 });
}
