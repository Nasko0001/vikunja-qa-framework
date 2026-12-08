import { test } from '@playwright/test';
import { feature, label, layer, parameter, severity, story, tag } from 'allure-js-commons';

export type Priority = 'P1' | 'P2' | 'P3' | 'P4';
const SEVERITY = { P1: 'blocker', P2: 'critical', P3: 'normal', P4: 'minor' } as const;

/** Traceability metadata of an end-to-end case (same labels as the API suites: README 1.3). */
export async function trace(t: { id: string; priority: Priority; srs: string[]; rules: string[]; feature: string; story: string; behaviour?: string }): Promise<void> {
  await layer('e2e');
  await parameter('browser', test.info().project.name);
  await feature(t.feature);
  await story(t.story);
  await severity(SEVERITY[t.priority]);
  await label('testCaseId', t.id);
  for (const clause of t.srs) await label('requirement', clause);
  for (const rule of t.rules) await label('epic', rule);
  if (t.behaviour) await label('behaviour', t.behaviour);
  await tag(t.priority);
}

export const title = (id: string, priority: Priority, text: string): string => `[${priority}] ${id} - ${text}`;
