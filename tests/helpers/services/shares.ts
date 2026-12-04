import * as gate from '../authGate';
import { call, request } from '../http';

/** Share levels (SRS-F-002): 0 read, 1 read and write, 2 admin. */
export const Level = { read: 0, write: 1, admin: 2 } as const;

/** Share operations on API v1: user shares, team shares and link shares. */
export const shares = {
  shareWithUser: (token: string, projectId: number, username: string, permission: number) =>
    call('v1', 'put', `/projects/${projectId}/users`, token, { username, permission }),
  changeUserLevel: (token: string, projectId: number, username: string, permission: number) =>
    call('v1', 'post', `/projects/${projectId}/users/${username}`, token, { permission }),
  unshareUser: (token: string, projectId: number, username: string) =>
    call('v1', 'delete', `/projects/${projectId}/users/${username}`, token),

  shareWithTeam: (token: string, projectId: number, teamId: number, permission: number) =>
    call('v1', 'put', `/projects/${projectId}/teams`, token, { team_id: teamId, permission }),
  changeTeamLevel: (token: string, projectId: number, teamId: number, permission: number) =>
    call('v1', 'post', `/projects/${projectId}/teams/${teamId}`, token, { permission }),
  unshareTeam: (token: string, projectId: number, teamId: number) =>
    call('v1', 'delete', `/projects/${projectId}/teams/${teamId}`, token),

  createLink: (token: string, projectId: number, permission: number, extra: Record<string, unknown> = {}) =>
    call('v1', 'put', `/projects/${projectId}/shares`, token, { permission, name: 'test link', ...extra }),
  listLinks: (token: string, projectId: number) => call('v1', 'get', `/projects/${projectId}/shares`, token),
  deleteLink: (token: string, projectId: number, shareId: number) => call('v1', 'delete', `/projects/${projectId}/shares/${shareId}`, token),
  /** Authentication through a link share hash (no account needed); returns the link token on success. */
  /** Link authentication counts towards the per-IP authentication limit, so it goes through the gate. */
  authLink: async (hash: string, password?: string) => {
    await gate.pass();
    return request('v1', 'post', `/shares/${hash}/auth`, { data: password === undefined ? {} : { password } });
  },
};

export const teams = {
  create: (token: string, name: string) => call('v1', 'put', '/teams', token, { name }),
  addMember: (token: string, teamId: number, username: string) => call('v1', 'put', `/teams/${teamId}/members`, token, { username }),
  removeMember: (token: string, teamId: number, username: string) => call('v1', 'delete', `/teams/${teamId}/members/${username}`, token),
  setAdmin: (token: string, teamId: number, username: string) => call('v1', 'post', `/teams/${teamId}/members/${username}/admin`, token, {}),
  remove: (token: string, teamId: number) => call('v1', 'delete', `/teams/${teamId}`, token),
};
