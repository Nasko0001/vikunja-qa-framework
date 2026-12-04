/** TC-INT-SHR-03: link share (docs/test-design/integration-suite.md). */
import { randomBytes } from 'crypto';
import { tokenOf, usernameOf } from '../helpers/auth';
import { newProject, newTask } from '../helpers/fixtures';
import { request } from '../helpers/http';
import { projects } from '../helpers/services/projects';
import { Level, shares } from '../helpers/services/shares';
import { tasks } from '../helpers/services/tasks';
import { Teardown } from '../helpers/teardown';
import { stepOf, title, trace } from '../helpers/trace';

const cleanup = new Teardown();
afterAll(async () => cleanup.run());

describe('Link share', () => {
  it(title('TC-INT-SHR-03', 'P2', 'Link share: listing rights, password, no edit, revocation'), async () => {
    await trace({
      id: 'TC-INT-SHR-03', level: 'integration', priority: 'P2',
      srs: ['SRS-F-002.1', 'SRS-F-003.1', 'SRS-F-003.2', 'SRS-F-003.3', 'SRS-F-003.5'],
      rules: ['BR-02', 'BR-04'], feature: 'Share management and revocation', story: 'link share', behaviour: 'specified',
    });
    const a = await tokenOf('A');
    const b = await tokenOf('B');
    const B = usernameOf('B');
    const P = await newProject(cleanup, a, 'link share');
    await newTask(a, P, 'link task');

    const link = await stepOf('1 Create a read link share: 201 with a hash', async () => {
      const res = await shares.createLink(a, P, Level.read);
      expect(res.status).toBe(201);
      expect(typeof res.data.hash).toBe('string');
      return res.data as { id: number; hash: string };
    });
    const linkToken = await stepOf('2 Authenticate with the hash and no password: 200 and a link token', async () => {
      const res = await shares.authLink(link.hash);
      expect(res.status).toBe(200);
      expect(typeof res.data.token).toBe('string');
      return res.data.token as string;
    });
    await stepOf('3 The link token reads (200) but cannot write or delete (403)', async () => {
      expect((await projects.get(linkToken, P)).status).toBe(200);
      expect((await tasks.listOfProject(linkToken, P)).status).toBe(200);
      expect((await tasks.create(linkToken, P, '[TEST] by link')).status).toBe(403);
      expect((await projects.remove(linkToken, P)).status).toBe(403);
    });

    await stepOf('4 Listing link shares as B at level 0 and 1: 403 code 1', async () => {
      await shares.shareWithUser(a, P, B, Level.read);
      for (const level of [Level.read, Level.write]) {
        if (level !== Level.read) await shares.changeUserLevel(a, P, B, level);
        const res = await shares.listLinks(b, P);
        expect(res.status).toBe(403);
        expect(res.data.code).toBe(1);
      }
    });
    await stepOf('5 Listing link shares as B at level 2 and as the owner: 200', async () => {
      await shares.changeUserLevel(a, P, B, Level.admin);
      expect((await shares.listLinks(b, P)).status).toBe(200);
      expect((await shares.listLinks(a, P)).status).toBe(200);
    });
    await stepOf('6 A link share cannot be edited: POST and PUT answer 405', async () => {
      const post = await request('v1', 'post', `/projects/${P}/shares/${link.id}`, { token: a, data: { permission: Level.write } });
      const put = await request('v1', 'put', `/projects/${P}/shares/${link.id}`, { token: a, data: { permission: Level.write } });
      expect([post.status, put.status]).toEqual([405, 405]);
    });

    await stepOf('7 Password share: 412 code 13001 without, 403 code 13002 wrong, 200 right', async () => {
      const linkPassword = randomBytes(12).toString('base64url'); // random per run: nothing is written in the code
      const pw = await shares.createLink(a, P, Level.read, { password: linkPassword, name: 'protected' });
      expect(pw.status).toBe(201);
      const none = await shares.authLink(pw.data.hash);
      expect([none.status, none.data.code]).toEqual([412, 13001]);
      const wrong = await shares.authLink(pw.data.hash, 'wrong');
      expect([wrong.status, wrong.data.code]).toEqual([403, 13002]);
      const right = await shares.authLink(pw.data.hash, linkPassword);
      expect(right.status).toBe(200);
    });

    await stepOf('8 Deleting the share kills the link: old token 400 code 13003, hash 404 code 3006', async () => {
      expect((await shares.deleteLink(a, P, link.id)).status).toBe(200);
      const old = await projects.get(linkToken, P);
      expect([old.status, old.data.code]).toEqual([400, 13003]);
      const again = await shares.authLink(link.hash);
      expect([again.status, again.data.code]).toEqual([404, 3006]);
    });
  });
});
