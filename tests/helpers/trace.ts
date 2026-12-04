import { description, feature, label, layer, severity, step, story, tag } from 'allure-js-commons';

export type Priority = 'P1' | 'P2' | 'P3' | 'P4';
export type Level = 'smoke' | 'contract' | 'integration' | 'e2e' | 'performance';

export interface TraceInfo {
  /** Test case identifier, for example TC-SMK-01. */
  id: string;
  level: Level;
  priority: Priority;
  /** SRS clauses verified by the test (traceability: requirement to test case). */
  srs: string[];
  feature: string;
  story?: string;
  description?: string;
  /** Known discrepancy identifier (for example D-06): the test asserts expected behaviour and is reported apart. */
  known?: string;
  /** Business rules verified (epic label). */
  rules?: string[];
  /** Kind of the main expectations (README 1.2): specified, recorded or to-observe. */
  behaviour?: 'specified' | 'recorded' | 'to-observe';
}

const SEVERITY: Record<Priority, 'blocker' | 'critical' | 'normal' | 'minor'> = {
  P1: 'blocker',
  P2: 'critical',
  P3: 'normal',
  P4: 'minor',
};

/** Adds the traceability metadata of a test to the Allure result. Call it first in the test body. */
export async function trace(t: TraceInfo): Promise<void> {
  await layer(t.level);
  await feature(t.feature);
  if (t.story) await story(t.story);
  await severity(SEVERITY[t.priority]);
  await label('testCaseId', t.id);
  for (const clause of t.srs) await label('requirement', clause);
  await tag(t.priority);
  for (const rule of t.rules ?? []) await label('epic', rule);
  if (t.behaviour) await label('behaviour', t.behaviour);
  if (t.known) await tag(`known-issue:${t.known}`);
  if (t.description) await description(t.description);
}

/** Test title following the QAP convention: "[P1] TC-SMK-01 - text". */
export const title = (id: string, priority: Priority, text: string): string => `[${priority}] ${id} - ${text}`;

/** A named step in the Allure report (the numbered rows of the test design). */
export const stepOf = async <T>(name: string, body: () => Promise<T>): Promise<T> => step(name, body);
