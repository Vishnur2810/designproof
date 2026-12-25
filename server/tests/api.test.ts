import bcrypt from 'bcryptjs';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';

if (!process.env.DATABASE_URL?.includes('schema=test')) throw new Error('Refusing to run outside the test schema');

const as = (token: string) => {
  const send = (method: 'get' | 'post' | 'put' | 'patch' | 'delete') => (url: string, body?: object) => {
    const r = request(app)[method](`/api${url}`).set('Authorization', `Bearer ${token}`);
    return body ? r.send(body) : r;
  };
  return { get: send('get'), post: send('post'), put: send('put'), patch: send('patch'), del: send('delete') };
};
const login = async (email: string) => (await request(app).post('/api/auth/login').send({ email, password: 'password123' })).body.token as string;
const uploadTo = (token: string, url: string, file: Buffer, name = 'home.png', fields: Record<string, string> = {}) => {
  const r = request(app).post(`/api${url}`).set('Authorization', `Bearer ${token}`).attach('file', file, name);
  Object.entries(fields).forEach(([k, v]) => r.field(k, v));
  return r;
};

let png: Buffer;
let admin = '', team = '', asha = '', ravi = '', other = '';
let ashaId = '', raviId = '', otherId = '', projectId = '', clientId = '';

beforeAll(async () => {
  await prisma.$transaction([prisma.client.deleteMany(), prisma.user.deleteMany()]);
  png = await sharp({ create: { width: 400, height: 300, channels: 3, background: '#335577' } }).png().toBuffer();
  const passwordHash = await bcrypt.hash('password123', 4);
  await prisma.user.createMany({ data: [{ name: 'Ad', email: 'ad@x.test', role: 'ADMIN', passwordHash }, { name: 'Tia', email: 'tia@x.test', passwordHash }] });
  admin = await login('ad@x.test');
  team = await login('tia@x.test');
  clientId = (await as(team).post('/clients', { companyName: 'Acme', contactName: 'Asha' })).body.id;
  const second = (await as(team).post('/clients', { companyName: 'Rival', contactName: 'Olu' })).body.id;
  projectId = (await as(team).post('/projects', { title: 'Website', clientId })).body.id;
  const account = (id: string, name: string, projectIds: string[]) => as(team).post(`/clients/${id}/accounts`, { name, email: `${name}@x.test`, password: 'password123', projectIds });
  ashaId = (await account(clientId, 'asha', [projectId])).body.id;
  raviId = (await account(clientId, 'ravi', [])).body.id;
  otherId = (await account(second, 'olu', [projectId])).body.id;
  [asha, ravi, other] = await Promise.all(['asha@x.test', 'ravi@x.test', 'olu@x.test'].map(login));
});
afterAll(() => prisma.$disconnect());

const newDesign = async (title = 'Home page') => {
  const { body } = await uploadTo(team, `/projects/${projectId}/designs`, png, 'home.png', { title, description: 'First look' });
  return (await as(team).get(`/designs/${body.id}`)).body;
};

describe('access', () => {
  it('hides everything in a project from clients without access, even by direct link', async () => {
    const d = await newDesign('Secret');
    const v = d.versions[0].id;
    const { body: feedback } = await as(asha).post(`/versions/${v}/feedback`, { kind: 'REVISION', body: 'Bigger logo' });
    for (const token of [ravi, other]) {
      const c = as(token);
      expect((await c.get('/projects')).body).toEqual([]);
      expect((await c.get('/reviews')).body).toEqual([]);
      expect((await c.get(`/activity?projectId=${projectId}`)).body).toEqual([]);
      expect((await c.get('/reports/export?format=csv')).text).not.toContain('Secret');
      const tries = [c.get(`/projects/${projectId}`), c.get(`/designs/${d.id}`), c.get(`/versions/${v}/file`), c.get(`/versions/${v}/thumb`),
        c.post(`/versions/${v}/feedback`, { kind: 'COMMENT', body: 'hi' }), c.post(`/versions/${v}/decision`, { status: 'APPROVED' }),
        c.post(`/feedback/${feedback.id}/replies`, { body: 'hi' }), c.patch(`/feedback/${feedback.id}`, { isAddressed: false })];
      for (const r of await Promise.all(tries)) expect(r.status).toBe(404);
    }
    expect((await request(app).get(`/api/versions/${v}/file`)).status).toBe(401);
    expect((await as(asha).get(`/versions/${v}/file`)).body.equals(png)).toBe(true);
  });

  it('never shares a project with another client, and access can be given and taken away', async () => {
    expect((await as(team).put(`/projects/${projectId}/access`, { userIds: [ashaId, otherId] })).status).toBe(400);
    expect((await as(team).put(`/projects/${projectId}/access`, { userIds: [ashaId, raviId] })).status).toBe(200);
    const d = await newDesign('Shared');
    expect((await as(ravi).get(`/designs/${d.id}`)).status).toBe(200);
    expect((await as(ravi).get('/notifications')).body.unread).toBe(1);
    await as(team).put(`/projects/${projectId}/access`, { userIds: [ashaId] });
    expect((await as(ravi).get(`/designs/${d.id}`)).status).toBe(404);
    expect((await as(ravi).get('/notifications')).body.items).toEqual([]);
  });

  it('keeps team and admin actions from clients', async () => {
    const c = as(asha);
    const d = await newDesign('Guarded');
    const tries = [c.get('/clients'), c.post('/clients', { companyName: 'X', contactName: 'Y' }), c.get('/users'), c.post('/projects', { title: 'X', clientId }),
      c.put(`/projects/${projectId}/access`, { userIds: [] }), c.put(`/designs/${d.id}`, { title: 'X' }), c.del(`/designs/${d.id}`), c.patch(`/accounts/${raviId}`, { isActive: false }), as(team).get('/users')];
    for (const r of await Promise.all(tries)) expect(r.status).toBe(403);
    expect((await uploadTo(asha, `/projects/${projectId}/designs`, png, 'a.png', { title: 'X' })).status).toBe(403);
    expect((await as(admin).get('/users')).body).toHaveLength(2);
    expect((await c.get(`/projects/${projectId}`)).body.reviewers).toEqual([]);
  });

  it('closes accounts when they are disabled or the client is archived', async () => {
    await as(team).patch(`/accounts/${raviId}`, { isActive: false });
    expect((await as(ravi).get('/projects')).status).toBe(401);
    await as(team).post(`/clients/${clientId}/archive`, { isArchived: true });
    expect((await as(asha).get('/projects')).status).toBe(401);
    await as(team).post(`/clients/${clientId}/archive`, { isArchived: false });
    expect((await as(asha).get('/projects')).status).toBe(200);
  });

  it('shares demo accounts only when turned on, and protects them', async () => {
    delete process.env.DEMO_LOGIN;
    expect((await request(app).get('/api/auth/demo')).body).toBeNull();
    process.env.DEMO_LOGIN = 'true';
    process.env.DEMO_PASSWORD = 'password123';
    expect((await request(app).get('/api/auth/demo')).body.team).toBe('admin@designproof.test');
    const { body } = await as(admin).post('/users', { name: 'Shared', email: 'shared@designproof.test', password: 'password123' });
    expect((await as(admin).patch(`/users/${body.id}`, { isActive: false })).status).toBe(403);
    delete process.env.DEMO_LOGIN;
    expect((await as(admin).patch(`/users/${body.id}`, { isActive: false })).status).toBe(200);
  });
});

describe('files', () => {
  it('checks what the file really is, not its name', async () => {
    const url = `/projects/${projectId}/designs`;
    expect((await uploadTo(team, url, Buffer.from('<script>alert(1)</script>'), 'x.png', { title: 'Bad' })).status).toBe(415);
    expect((await uploadTo(team, url, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'), 'x.png', { title: 'Bad' })).status).toBe(415);
    expect((await uploadTo(team, url, Buffer.alloc(10 * 1024 * 1024 + 1), 'x.png', { title: 'Bad' })).status).toBe(413);
    expect((await as(team).post(url, { title: 'No file' })).status).toBe(400);
    expect((await uploadTo(team, url, Buffer.from('%PDF-1.4 test'), 'Résumé.pdf', { title: 'Brochure' })).status).toBe(201);
    const { body } = await as(team).get('/reviews?q=Brochure');
    expect(body[0].latest).toMatchObject({ fileName: 'Résumé.pdf', mimeType: 'application/pdf' });
  });
});

describe('review', () => {
  it('goes from a change request to a new version to an approval, and keeps the history', async () => {
    const d = await newDesign('Flow');
    const v1 = d.versions[0].id;
    expect(d.versions[0]).toMatchObject({ number: 1, width: 400, height: 300, status: 'PENDING_REVIEW' });
    expect((await as(asha).post(`/versions/${v1}/decision`, { status: 'CHANGES_REQUESTED' })).status).toBe(400);
    expect((await as(team).post(`/versions/${v1}/feedback`, { kind: 'REVISION', body: 'x' })).status).toBe(403);
    expect((await as(asha).post(`/versions/${v1}/feedback`, { kind: 'REVISION', body: 'x', x: 0.4 })).status).toBe(400);
    const { body: f } = await as(asha).post(`/versions/${v1}/feedback`, { kind: 'REVISION', body: 'Use the new logo', x: 0.4, y: 0.2 });
    expect((await as(asha).post(`/versions/${v1}/decision`, { status: 'CHANGES_REQUESTED' })).status).toBe(200);
    expect((await as(asha).patch(`/feedback/${f.id}`, { isAddressed: true })).status).toBe(403);
    expect((await as(team).post(`/feedback/${f.id}/replies`, { body: 'Done in version 2' })).status).toBe(201);
    expect((await as(team).patch(`/feedback/${f.id}`, { isAddressed: true })).status).toBe(200);

    const { body: v2 } = await uploadTo(team, `/designs/${d.id}/versions`, png, 'home-2.png', { note: 'New logo' });
    expect(v2.number).toBe(2);
    expect((await as(asha).post(`/versions/${v1}/decision`, { status: 'APPROVED' })).status).toBe(409);
    expect((await as(asha).post(`/versions/${v1}/feedback`, { kind: 'COMMENT', body: 'late' })).status).toBe(409);
    expect((await as(team).post(`/versions/${v2.id}/decision`, { status: 'APPROVED' })).status).toBe(403);
    expect((await as(asha).post(`/versions/${v2.id}/decision`, { status: 'APPROVED', note: 'Lovely' })).status).toBe(200);
    expect((await as(asha).post(`/versions/${v2.id}/decision`, { status: 'REJECTED', note: 'No' })).status).toBe(409);
    expect((await as(asha).post(`/versions/${v2.id}/feedback`, { kind: 'REVISION', body: 'late' })).status).toBe(409);

    const { body } = await as(asha).get(`/designs/${d.id}`);
    expect(body.versions.map((v: { status: string }) => v.status)).toEqual(['APPROVED', 'CHANGES_REQUESTED']);
    expect(body.versions[1].feedback[0]).toMatchObject({ body: 'Use the new logo', x: 0.4, addressedBy: { name: 'Tia' }, replies: [{ body: 'Done in version 2' }] });
    expect(body.activities.map((a: { type: string }) => a.type)).toEqual(['DECISION', 'VERSION', 'ADDRESSED', 'REPLY', 'DECISION', 'REVISION', 'UPLOAD']);
    expect((await as(asha).get(`/versions/${v1}/file`)).status).toBe(200);
    expect((await as(team).del(`/designs/${d.id}`)).status).toBe(409);
  });

  it('lets only one of two reviewers decide', async () => {
    const d = await newDesign('Race');
    const decide = (status: string) => as(asha).post(`/versions/${d.versions[0].id}/decision`, { status, note: 'x' });
    const codes = (await Promise.all([decide('APPROVED'), decide('REJECTED')])).map((r) => r.status).sort();
    expect(codes).toEqual([200, 409]);
  });

  it('gives simultaneous uploads different version numbers or refuses one', async () => {
    const d = await newDesign('Twice');
    const results = await Promise.all([1, 2].map(() => uploadTo(team, `/designs/${d.id}/versions`, png)));
    const made = results.filter((r) => r.status === 201).map((r) => r.body.number);
    expect(new Set(made).size).toBe(made.length);
    expect(results.every((r) => [201, 409].includes(r.status))).toBe(true);
  });

  it('notifies the other people on the project, not the one who acted', async () => {
    await as(asha).post('/notifications/read', {});
    await as(team).post('/notifications/read', {});
    const d = await newDesign('Bell');
    expect((await as(asha).get('/notifications')).body).toMatchObject({ unread: 1, items: [{ text: 'Tia submitted Bell for review', link: `/designs/${d.id}` }, ...(await as(asha).get('/notifications')).body.items.slice(1)] });
    expect((await as(team).get('/notifications')).body.unread).toBe(0);
    await as(asha).post(`/versions/${d.versions[0].id}/feedback`, { kind: 'COMMENT', body: 'Nice' });
    expect((await as(team).get('/notifications')).body.unread).toBe(1);
  });
});

describe('reports', () => {
  it('counts by the newest version and matches the filters and exports', async () => {
    const { body: dash } = await as(team).get('/dashboard');
    const { body: approved } = await as(team).get('/reviews?status=APPROVED');
    expect(dash.approved).toBe(approved.length);
    const { body: open } = await as(team).get('/reviews?open=true');
    expect(open.reduce((n: number, c: { openRequests: number }) => n + c.openRequests, 0)).toBe(dash.openRequests);
    const csv = await as(team).get('/reports/export?format=csv&status=APPROVED');
    expect(csv.text.trim().split('\r\n')).toHaveLength(approved.length + 1);
    expect((await as(team).get('/reports/export?format=pdf')).headers['content-type']).toBe('application/pdf');
    expect((await as(team).get('/reviews?status=NOPE')).status).toBe(400);
  });
});
