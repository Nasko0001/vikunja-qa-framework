// Runs one k6 case with the credentials of user A from infra/.env, respecting the authentication gate
// (README 1.5): a k6 run signs in once, and sign-in is limited to 10 per minute per IP.
// Usage: node run.mjs tc-perf-01 [sanity|ci|load|spike|soak|integrity] [--record-baseline]
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [caseId, profile = 'sanity', ...flags] = process.argv.slice(2);
const script = { 'tc-perf-01': 'tc-perf-01-listing.js', 'tc-perf-02': 'tc-perf-02-creation.js' }[caseId];
if (!script) { console.error('unknown case; use tc-perf-01 or tc-perf-02'); process.exit(2); }

const env = {};
for (const line of fs.readFileSync(path.join(here, '..', 'infra', '.env'), 'utf8').replace(/\r/g, '').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}

// Authentication gate: at most 8 calls per sliding minute, shared with the Jest suites through tests/.auth-calls.json.
const gateFile = path.join(here, '..', 'tests', '.auth-calls.json');
const read = () => { try { return JSON.parse(fs.readFileSync(gateFile, 'utf8')).filter((t) => Date.now() - t < 60000); } catch { return []; } };
for (let calls = read(); calls.length >= 8; calls = read()) await new Promise((r) => setTimeout(r, 1000));
fs.writeFileSync(gateFile, JSON.stringify([...read(), Date.now()]));

fs.mkdirSync(path.join(here, 'results'), { recursive: true });
fs.mkdirSync(path.join(here, 'baselines'), { recursive: true });
const args = ['run', '-e', `PROFILE=${profile}`, '-e', `PERF_ENV=${process.env.PERF_ENV || 'local'}`, '-e', `USER_NAME=${env.VIKUNJA_USER_A_NAME}`,
  '-e', `USER_PASSWORD=${env.VIKUNJA_USER_A_PASSWORD}`, '-e', `BASE_URL=${process.env.BASE_URL || 'http://localhost:3456'}`];
if (flags.includes('--record-baseline')) args.push('-e', 'RECORD_BASELINE=1');
args.push(script);
const started = Date.now();
const result = spawnSync('k6', args, { cwd: here, stdio: 'inherit' });
const exit = result.status ?? 1;

// Allure result of the run, so that the reporters (SquashTM, Mantis) and the report treat it like any other test.
const meta = { 'tc-perf-01': ['TC-PERF-01', 'Task listing under load'], 'tc-perf-02': ['TC-PERF-02', 'Concurrent task creation'] }[caseId];
const summaryFile = path.join(here, 'results', `${caseId}-${process.env.PERF_ENV || 'local'}-${profile}.json`);
const summary = fs.existsSync(summaryFile) ? JSON.parse(fs.readFileSync(summaryFile, 'utf8')) : null;
const uuid = crypto.randomUUID();
const resultsDir = path.join(here, '..', 'allure-results');
fs.mkdirSync(resultsDir, { recursive: true });
const attachment = `${uuid}-summary.json`;
if (summary) fs.writeFileSync(path.join(resultsDir, attachment), JSON.stringify(summary, null, 2));
const passed = exit === 0;
fs.writeFileSync(path.join(resultsDir, `${uuid}-result.json`), JSON.stringify({
  uuid, historyId: meta[0], name: `[P3] ${meta[0]} - ${meta[1]} (${profile} profile)`, fullName: `${meta[0]} ${profile}`,
  status: passed ? 'passed' : 'failed', stage: 'finished', start: started, stop: Date.now(),
  statusDetails: passed ? {} : { message: `k6 exited with ${exit}: a threshold failed (p95 above 1.5 times the baseline, error rate 1 percent, or the integrity check). See the attached summary.` },
  labels: [{ name: 'testCaseId', value: meta[0] }, { name: 'layer', value: 'performance' }, { name: 'requirement', value: 'SRS-NF-008' }, { name: 'epic', value: 'non-functional' },
    { name: 'feature', value: 'Performance' }, { name: 'tag', value: 'P3' }, { name: 'behaviour', value: 'recorded' }],
  steps: [], attachments: summary ? [{ name: 'k6 summary', source: attachment, type: 'application/json' }] : [],
}, null, 2));
process.exit(exit);
