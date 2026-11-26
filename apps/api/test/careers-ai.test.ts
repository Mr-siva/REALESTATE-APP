import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { AI_QUERY_NAMES } from '@srinivasa/shared';
import { app, auth, loginAdmin, loginUser, prisma, resetDb } from './helpers';
import { answer, MockLlmProvider, type LlmProvider } from '../src/services/ai';

let admin: Awaited<ReturnType<typeof loginAdmin>>;
let user: Awaited<ReturnType<typeof loginUser>>;
let jobId: string;

const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');

beforeAll(async () => {
  await resetDb();
  admin = await loginAdmin();
  user = await loginUser();
  const j = await request(app)
    .post('/api/admin/jobs')
    .set(auth(admin.accessToken))
    .send({ title: 'Site Engineer', department: 'PROJECT_MANAGEMENT', location: 'Mumbai', experience: '3+ years', description: 'Supervise site execution.', requirements: ['B.E. Civil'] });
  expect(j.status).toBe(201);
  jobId = j.body.id;
});

describe('careers', () => {
  it('lists open jobs publicly and validates job input', async () => {
    expect((await request(app).get('/api/jobs')).body.map((j: { id: string }) => j.id)).toContain(jobId);
    expect((await request(app).post('/api/admin/jobs').set(auth(admin.accessToken)).send({ title: 'x' })).status).toBe(400);
  });

  it('accepts a PDF resume and rejects other types, missing files and bad fields', async () => {
    const form = (r: request.Test) => r.field('fullName', 'Asha Rao').field('email', 'asha@example.com').field('phone', '9876501234');
    const ok = await form(request(app).post(`/api/jobs/${jobId}/apply`)).attach('resume', PDF, { filename: 'cv.pdf', contentType: 'application/pdf' });
    expect(ok.status).toBe(201);
    const exe = await form(request(app).post(`/api/jobs/${jobId}/apply`)).attach('resume', Buffer.from('MZ'), { filename: 'cv.exe', contentType: 'application/x-msdownload' });
    expect(exe.status).toBe(400);
    const spoof = await form(request(app).post(`/api/jobs/${jobId}/apply`)).attach('resume', PDF, { filename: 'cv.exe', contentType: 'application/pdf' });
    expect(spoof.status).toBe(400);
    const none = await form(request(app).post(`/api/jobs/${jobId}/apply`));
    expect(none.status).toBe(400);
    const badEmail = await request(app).post(`/api/jobs/${jobId}/apply`).field('fullName', 'A R').field('email', 'nope').field('phone', '9876501234').attach('resume', PDF, { filename: 'cv.pdf', contentType: 'application/pdf' });
    expect(badEmail.status).toBe(400);
  });

  it('rejects resumes over 5 MB', async () => {
    const big = Buffer.alloc(5 * 1024 * 1024 + 10, 0x20);
    const r = await request(app).post(`/api/jobs/${jobId}/apply`).field('fullName', 'Big File').field('email', 'big@example.com').field('phone', '9876501234').attach('resume', big, { filename: 'cv.pdf', contentType: 'application/pdf' });
    expect(r.status).toBe(400);
    expect(r.body.error).toMatch(/too large/i);
  });

  it('lets admins (only) download resumes; storage path is never exposed', async () => {
    const apps = await request(app).get('/api/admin/applications').set(auth(admin.accessToken));
    expect(apps.body).toHaveLength(1);
    expect(apps.body[0]).not.toHaveProperty('resumePath');
    const id = apps.body[0].id;
    const dl = await request(app).get(`/api/admin/applications/${id}/resume`).set(auth(admin.accessToken));
    expect(dl.status).toBe(200);
    expect(dl.headers['content-type']).toBe('application/pdf');
    expect((await request(app).get(`/api/admin/applications/${id}/resume`).set(auth(user.accessToken))).status).toBe(403);
    expect((await request(app).get('/media/resumes/anything.pdf')).status).toBe(404);
  });

  it('closes a job so it disappears publicly and stops accepting applications', async () => {
    await request(app).patch(`/api/admin/jobs/${jobId}/status`).set(auth(admin.accessToken)).send({ open: false }).expect(200);
    expect((await request(app).get('/api/jobs')).body).toEqual([]);
    expect((await request(app).get(`/api/jobs/${jobId}`)).status).toBe(404);
    const r = await request(app).post(`/api/jobs/${jobId}/apply`).field('fullName', 'Late').field('email', 'l@example.com').field('phone', '9876501234').attach('resume', PDF, { filename: 'cv.pdf', contentType: 'application/pdf' });
    expect(r.status).toBe(404);
  });
});

describe('AI assistant (fixed safe queries only)', () => {
  it('maps questions to the allow-listed queries', async () => {
    const llm = new MockLlmProvider();
    expect((await llm.choose('How many users logged in today?'))?.query).toBe('logins_by_date');
    expect((await llm.choose('Top 3 most viewed properties'))?.params.limit).toBe(3);
    expect((await llm.choose('pending site visits'))?.query).toBe('pending_visits');
    expect((await llm.choose('who signed up yesterday'))?.query).toBe('signups_by_date');
    expect((await llm.choose('enquiry pipeline'))?.query).toBe('enquiry_pipeline');
    expect((await llm.choose('open jobs'))?.query).toBe('open_jobs');
    expect(await llm.choose('what is the weather')).toBeNull();
  });

  it('never runs a query outside the allow-list, even if the model asks for one', async () => {
    const rogue: LlmProvider = { choose: async () => ({ query: 'drop_users' as never, params: {} }) };
    const r = await answer('DROP TABLE users;', rogue);
    expect(r.query).toBeNull();
    expect(r.rows).toEqual([]);
  });

  it('answers through the API with a data table', async () => {
    const r = await request(app).post('/api/admin/ai/chat').set(auth(admin.accessToken)).send({ message: 'How many users logged in today?' });
    expect(r.status).toBe(200);
    expect(r.body.query).toBe('logins_by_date');
    expect(r.body.columns).toContain('Name');
    expect(r.body.rows.length).toBeGreaterThanOrEqual(2);
    expect((await request(app).post('/api/admin/ai/chat').set(auth(admin.accessToken)).send({ message: '' })).status).toBe(400);
    // Injection-style input can at most select one of the fixed read-only reports; nothing is executed from the text.
    const usersBefore = await prisma.user.count();
    const sqlish = await request(app).post('/api/admin/ai/chat').set(auth(admin.accessToken)).send({ message: "'; DELETE FROM users; --" });
    expect(sqlish.status).toBe(200);
    expect([null, ...AI_QUERY_NAMES]).toContain(sqlish.body.query);
    expect(await prisma.user.count()).toBe(usersBefore);
  });
});
