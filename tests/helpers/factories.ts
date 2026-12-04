import { randomUUID } from 'crypto';

/** Unique suffix so that repeated runs never collide (QAP section 4). */
export const uid = (): string => randomUUID().slice(0, 8);

export const projectTitle = (label = 'project'): string => `[TEST] ${label} ${uid()}`;
export const taskTitle = (label = 'task'): string => `[TEST] ${label} ${uid()}`;
