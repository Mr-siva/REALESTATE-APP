import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { app, auth, createProperty, loginAdmin, loginUser, prisma, resetDb } from './helpers';
import { mockWhatsApp } from '../src/providers';

let admin: Awaited<ReturnType<typeof loginAdmin>>;
let user: Awaited<ReturnType<typeof loginUser>>;
let worli: { id: string; slug: string };
let villa: { id: string };
let draft: { id: string };

beforeAll(async () => {
  await resetDb();
  admin = await loginAdmin();
  user = await loginUser({ whatsapp: true });
  worli = await createProperty(admin.accessToken, { title: 'Worli Sky', bhk: 4, priceMinLakh: 1500, priceMaxLakh: 2000, sizeMinSqft: 3500, sizeMaxSqft: 4200 });
  villa = await createProperty(admin.accessToken, { title: 'Juhu Villa', type: 'VILLA', location: 'Juhu', bhk: 5, priceMinLakh: 3000, priceMaxLakh: 4000, sizeMinSqft: 6000, sizeMaxSqft: 7000 });
  draft = await createProperty(admin.accessToken, { title: 'Secret Draft', published: false });
});

describe('public listings', () => {
  it('shows limited fields + RERA number to anonymous visitors, hides drafts', async () => {
    const r = await request(app).get('/api/properties/public');
    expect(r.status).toBe(200);
    expect(r.body.total).toBe(2);
    const card = r.body.items[0];
    expect(card).toHaveProperty('reraNumber');
    expect(card).toHaveProperty('coverImage');
    expect(card).not.toHaveProperty('address');
    expect(card).not.toHaveProperty('description');
    expect(r.body.items.map((p: { title: string }) => p.title)).not.toContain('Secret Draft');
  });

  it('requires login for full listing and detail (401)', async () => {
    expect((await request(app).get('/api/properties')).status).toBe(401);
    expect((await request(app).get(`/api/properties/${worli.id}`)).status).toBe(401);
  });

  it('filters by location, type, budget, size and BHK', async () => {
    const q = (s: string) => request(app).get(`/api/properties?${s}`).set(auth(user.accessToken));
    expect((await q('location=juhu')).body.items.map((p: { title: string }) => p.title)).toEqual(['Juhu Villa']);
    expect((await q('type=VILLA')).body.total).toBe(1);
    expect((await q('maxBudgetLakh=1800')).body.items.map((p: { title: string }) => p.title)).toEqual(['Worli Sky']);
    expect((await q('minBudgetLakh=3500')).body.items.map((p: { title: string }) => p.title)).toEqual(['Juhu Villa']);
    expect((await q('minSize=6500')).body.total).toBe(1);
    expect((await q('bhk=4')).body.items[0].title).toBe('Worli Sky');
    expect((await q('bhk=99')).status).toBe(400);
    expect((await q('type=CASTLE')).status).toBe(400);
  });

  it('returns full detail by id or slug and counts views; drafts are 404', async () => {
    const a = await request(app).get(`/api/properties/${worli.slug}`).set(auth(user.accessToken));
    expect(a.status).toBe(200);
    expect(a.body).toMatchObject({ title: 'Worli Sky', address: expect.any(String), latitude: 19.01, shortlisted: false });
    const b = await request(app).get(`/api/properties/${worli.id}`).set(auth(user.accessToken));
    expect(b.body.viewCount).toBe(a.body.viewCount + 1);
    expect((await request(app).get(`/api/properties/${draft.id}`).set(auth(user.accessToken))).status).toBe(404);
  });
});

describe('shortlist, enquiries, visits', () => {
  it('adds and removes shortlist entries', async () => {
    await request(app).post(`/api/shortlist/${villa.id}`).set(auth(user.accessToken)).expect(201);
    await request(app).post(`/api/shortlist/${villa.id}`).set(auth(user.accessToken)).expect(201); // idempotent
    let list = await request(app).get('/api/shortlist').set(auth(user.accessToken));
    expect(list.body.map((p: { id: string }) => p.id)).toEqual([villa.id]);
    await request(app).delete(`/api/shortlist/${villa.id}`).set(auth(user.accessToken)).expect(200);
    list = await request(app).get('/api/shortlist').set(auth(user.accessToken));
    expect(list.body).toEqual([]);
    expect((await request(app).post(`/api/shortlist/${draft.id}`).set(auth(user.accessToken))).status).toBe(404);
  });

  it('creates an enquiry and notifies via WhatsApp only with consent', async () => {
    const before = mockWhatsApp.sent.length;
    const bad = await request(app).post('/api/enquiries').set(auth(user.accessToken)).send({ propertyId: worli.id, message: 'hi' });
    expect(bad.status).toBe(400);
    const ok = await request(app).post('/api/enquiries').set(auth(user.accessToken)).send({ propertyId: worli.id, message: 'Please send the price sheet.' });
    expect(ok.status).toBe(201);
    expect(ok.body.stage).toBe('NEW');
    expect(mockWhatsApp.sent.length).toBe(before + 1);

    const noConsent = await loginUser({ whatsapp: false });
    await request(app).post('/api/enquiries').set(auth(noConsent.accessToken)).send({ propertyId: worli.id, message: 'Please send the price sheet.' }).expect(201);
    expect(mockWhatsApp.sent.length).toBe(before + 1);

    const mine = await request(app).get('/api/enquiries/mine').set(auth(user.accessToken));
    expect(mine.body).toHaveLength(1);
  });

  it('books a site visit, rejects past dates and bad slots', async () => {
    const future = new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10);
    const past = await request(app).post('/api/site-visits').set(auth(user.accessToken)).send({ propertyId: worli.id, date: '2020-01-01', timeSlot: '11:30' });
    expect(past.status).toBe(400);
    const slot = await request(app).post('/api/site-visits').set(auth(user.accessToken)).send({ propertyId: worli.id, date: future, timeSlot: '03:00' });
    expect(slot.status).toBe(400);
    const ok = await request(app).post('/api/site-visits').set(auth(user.accessToken)).send({ propertyId: worli.id, date: future, timeSlot: '11:30', chauffeur: true });
    expect(ok.status).toBe(201);
    expect(ok.body).toMatchObject({ date: future, status: 'PENDING', chauffeur: true });
    // A booked visit also lands in the sales pipeline
    expect(await prisma.enquiry.count({ where: { userId: user.user.id, stage: 'SITE_VISIT' } })).toBe(1);
    const mine = await request(app).get('/api/site-visits/mine').set(auth(user.accessToken));
    expect(mine.body[0].date).toBe(future);
  });

  it('accepts the public contact form without login, requires consent', async () => {
    const bad = await request(app).post('/api/contact').send({ name: 'Visitor', phone: '9876543210', message: 'Call me please' });
    expect(bad.status).toBe(400);
    const ok = await request(app).post('/api/contact').send({ name: 'Visitor', phone: '9876543210', message: 'Call me please', consentContact: true });
    expect(ok.status).toBe(201);
    expect(await prisma.enquiry.count({ where: { source: 'CONTACT_FORM' } })).toBe(1);
  });
});
