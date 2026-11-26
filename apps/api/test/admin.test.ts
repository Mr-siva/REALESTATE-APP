import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { app, auth, createProperty, loginAdmin, loginUser, prisma, propertyInput, resetDb } from './helpers';
import { istDate } from '../src/lib/dates';
import { mockWhatsApp } from '../src/providers';
import { loginsCsv } from '../src/services/reports';
import { runDailyReport } from '../src/services/daily-report';

let admin: Awaited<ReturnType<typeof loginAdmin>>;
let user: Awaited<ReturnType<typeof loginUser>>;

beforeAll(async () => {
  await resetDb();
  admin = await loginAdmin();
  user = await loginUser({ whatsapp: true });
});

describe('admin role enforcement', () => {
  const endpoints: [string, string][] = [
    ['get', '/api/admin/stats'],
    ['get', '/api/admin/properties'],
    ['post', '/api/admin/properties'],
    ['get', '/api/admin/users'],
    ['get', `/api/admin/users/logins?date=2026-01-01`],
    ['get', `/api/admin/users/logins/export.csv?date=2026-01-01`],
    ['get', `/api/admin/users/logins/export.pdf?date=2026-01-01`],
    ['get', '/api/admin/enquiries'],
    ['get', '/api/admin/site-visits'],
    ['get', '/api/admin/jobs'],
    ['get', '/api/admin/applications'],
    ['post', '/api/admin/ai/chat'],
  ];

  it.each(endpoints)('%s %s -> 401 without token, 403 for customers', async (method, path) => {
    const m = method as 'get' | 'post';
    expect((await request(app)[m](path)).status).toBe(401);
    expect((await request(app)[m](path).set(auth(user.accessToken)).send({})).status).toBe(403);
  });

  it('re-checks the role in the database (a demoted admin loses access immediately)', async () => {
    const a2 = await loginAdmin();
    await request(app).get('/api/admin/stats').set(auth(a2.accessToken)).expect(200);
    await prisma.user.update({ where: { id: a2.user.id }, data: { role: 'USER' } });
    expect((await request(app).get('/api/admin/stats').set(auth(a2.accessToken))).status).toBe(403);
  });
});

describe('property CRUD', () => {
  it('validates input (400) and creates, updates, publishes and deletes', async () => {
    const bad = await request(app).post('/api/admin/properties').set(auth(admin.accessToken)).send(propertyInput({ priceMinLakh: 500, priceMaxLakh: 100 }));
    expect(bad.status).toBe(400);
    expect((await request(app).post('/api/admin/properties').set(auth(admin.accessToken)).send(propertyInput({ reraNumber: '' }))).status).toBe(400);

    const p = await createProperty(admin.accessToken, { title: 'CRUD Tower', published: false });
    const dup = await createProperty(admin.accessToken, { title: 'CRUD Tower', published: false });
    expect(dup.slug).toBe('crud-tower-2');

    const upd = await request(app)
      .put(`/api/admin/properties/${p.id}`)
      .set(auth(admin.accessToken))
      .send(propertyInput({ title: 'CRUD Tower', bhk: 5, imageUrls: ['https://example.com/1.jpg', 'https://example.com/2.jpg'], published: false }));
    expect(upd.status).toBe(200);
    expect(upd.body.bhk).toBe(5);
    expect(upd.body.images).toHaveLength(2);

    expect((await request(app).get('/api/properties/public')).body.items.some((x: { id: string }) => x.id === p.id)).toBe(false);
    const pub = await request(app).patch(`/api/admin/properties/${p.id}/publish`).set(auth(admin.accessToken)).send({ published: true });
    expect(pub.body.published).toBe(true);
    expect((await request(app).get('/api/properties/public')).body.items.some((x: { id: string }) => x.id === p.id)).toBe(true);
    expect((await request(app).patch(`/api/admin/properties/${p.id}/publish`).set(auth(admin.accessToken)).send({ published: 'yes' })).status).toBe(400);

    await request(app).delete(`/api/admin/properties/${p.id}`).set(auth(admin.accessToken)).expect(200);
    expect((await request(app).delete(`/api/admin/properties/${p.id}`).set(auth(admin.accessToken))).status).toBe(404);
    expect((await request(app).get(`/api/admin/properties/missing`).set(auth(admin.accessToken))).status).toBe(404);
  });

  it('accepts image uploads and rejects non-images', async () => {
    const p = await createProperty(admin.accessToken, { title: 'Image Tower', imageUrls: [] });
    const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
    const ok = await request(app).post(`/api/admin/properties/${p.id}/images`).set(auth(admin.accessToken)).attach('images', png, { filename: 'a.png', contentType: 'image/png' });
    expect(ok.status).toBe(201);
    expect(ok.body.images[0].url).toMatch(/\/media\/property-images\/.+\.png$/);
    const served = await request(app).get(new URL(ok.body.images[0].url).pathname);
    expect(served.status).toBe(200);
    const bad = await request(app).post(`/api/admin/properties/${p.id}/images`).set(auth(admin.accessToken)).attach('images', Buffer.from('MZ'), { filename: 'evil.exe', contentType: 'application/octet-stream' });
    expect(bad.status).toBe(400);
  });
});

describe('users by date + exports', () => {
  it('lists every user who logged in on a date with consent flag', async () => {
    const today = istDate();
    const r = await request(app).get(`/api/admin/users/logins?date=${today}`).set(auth(admin.accessToken));
    expect(r.status).toBe(200);
    const row = r.body.find((x: { userId: string }) => x.userId === user.user.id);
    expect(row).toMatchObject({ name: 'Test Patron', city: 'Mumbai', whatsappConsent: true, method: 'PHONE_OTP' });
    expect((await request(app).get('/api/admin/users/logins?date=26-11-2026').set(auth(admin.accessToken))).status).toBe(400);
    expect((await request(app).get('/api/admin/users/logins?date=2001-01-01').set(auth(admin.accessToken))).body).toEqual([]);
  });

  it('exports CSV and PDF', async () => {
    const today = istDate();
    const csv = await request(app).get(`/api/admin/users/logins/export.csv?date=${today}`).set(auth(admin.accessToken));
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.headers['content-disposition']).toContain(`srinivasa-logins-${today}.csv`);
    expect(csv.text).toContain('Name,Phone,Email,City');
    expect(csv.text).toContain('Test Patron');
    const pdf = await request(app).get(`/api/admin/users/logins/export.pdf?date=${today}`).set(auth(admin.accessToken)).buffer(true).parse((res, cb) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(pdf.status).toBe(200);
    expect((pdf.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('neutralises spreadsheet formula injection in CSV', () => {
    const csv = loginsCsv([{ userId: 'x', name: '=HYPERLINK("http://evil")', phone: null, email: null, city: '+cmd', loginAt: new Date().toISOString(), method: 'EMAIL_OTP', whatsappConsent: false }]);
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(csv).toContain(`'+cmd`);
  });

  it('daily report job writes PDF and CSV files', async () => {
    const r = await runDailyReport(istDate());
    expect(r.count).toBeGreaterThan(0);
    const fs = await import('node:fs');
    expect(fs.existsSync(r.pdfFile)).toBe(true);
    expect(fs.existsSync(r.csvFile)).toBe(true);
  });
});

describe('pipeline admin', () => {
  it('moves enquiries between stages and confirms visits (WhatsApp to consenting patron)', async () => {
    const p = await createProperty(admin.accessToken, { title: 'Pipeline Tower' });
    const e = await request(app).post('/api/enquiries').set(auth(user.accessToken)).send({ propertyId: p.id, message: 'Interested in 4 BHK' });
    const moved = await request(app).patch(`/api/admin/enquiries/${e.body.id}`).set(auth(admin.accessToken)).send({ stage: 'NEGOTIATION', assignedTo: 'Rajiv Menon' });
    expect(moved.body).toMatchObject({ stage: 'NEGOTIATION', assignedTo: 'Rajiv Menon' });
    expect((await request(app).patch(`/api/admin/enquiries/${e.body.id}`).set(auth(admin.accessToken)).send({ stage: 'WON' })).status).toBe(400);

    const date = new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10);
    const v = await request(app).post('/api/site-visits').set(auth(user.accessToken)).send({ propertyId: p.id, date, timeSlot: '15:00' });
    const before = mockWhatsApp.sent.length;
    const c = await request(app).patch(`/api/admin/site-visits/${v.body.id}`).set(auth(admin.accessToken)).send({ status: 'CONFIRMED' });
    expect(c.body.status).toBe('CONFIRMED');
    expect(mockWhatsApp.sent.at(-1)).toMatchObject({ template: 'site_visit_confirmed' });
    expect(mockWhatsApp.sent.length).toBe(before + 1);
  });

  it('dashboard stats reflect the data', async () => {
    const s = await request(app).get('/api/admin/stats').set(auth(admin.accessToken));
    expect(s.status).toBe(200);
    expect(s.body.loginsToday).toBeGreaterThanOrEqual(2);
    expect(s.body.dailyLogins).toHaveLength(30);
    expect(s.body.totalProperties).toBeGreaterThan(0);
  });
});
