import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { app, auth, loginUser, otpLogin, prisma, resetDb, uniquePhone } from './helpers';
import { consoleOtp } from '../src/providers';

beforeAll(resetDb);

describe('health', () => {
  it('reports API and DB status', async () => {
    const r = await request(app).get('/api/health');
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ status: 'ok', db: 'ok' });
  });

  it('returns 404 JSON for unknown routes', async () => {
    const r = await request(app).get('/api/nope');
    expect(r.status).toBe(404);
  });
});

describe('OTP auth', () => {
  it('rejects invalid input with 400', async () => {
    expect((await request(app).post('/api/auth/otp/request').send({ channel: 'phone', target: '123' })).status).toBe(400);
    expect((await request(app).post('/api/auth/otp/request').send({ channel: 'email', target: 'not-an-email' })).status).toBe(400);
    expect((await request(app).post('/api/auth/otp/request').send({ channel: 'fax', target: '9999999999' })).status).toBe(400);
    expect((await request(app).post('/api/auth/otp/verify').send({ channel: 'phone', target: '9999999999', code: 'abc' })).status).toBe(400);
  });

  it('rejects malformed JSON with 400', async () => {
    const r = await request(app).post('/api/auth/otp/request').set('Content-Type', 'application/json').send('{bad');
    expect(r.status).toBe(400);
  });

  it('never stores the OTP in plain text', async () => {
    const phone = uniquePhone();
    await request(app).post('/api/auth/otp/request').send({ channel: 'phone', target: phone });
    const row = await prisma.otpCode.findFirst({ where: { target: phone }, orderBy: { createdAt: 'desc' } });
    expect(row?.codeHash).toMatch(/^[a-f0-9]{64}$/);
    expect(row?.codeHash).not.toContain(consoleOtp.lastCodes.get(phone)!);
  });

  it('requires privacy consent and a name to sign up', async () => {
    const phone = uniquePhone();
    const r1 = await request(app).post('/api/auth/otp/request').send({ channel: 'phone', target: phone });
    expect(r1.body.isNewUser).toBe(true);
    expect(r1.body.devCode).toBeUndefined(); // dev-only convenience is off in tests/production
    const code = consoleOtp.lastCodes.get(phone)!;
    const noName = await request(app).post('/api/auth/otp/verify').send({ channel: 'phone', target: phone, code, consentPrivacy: true });
    expect(noName.status).toBe(400);
    const noConsent = await request(app).post('/api/auth/otp/verify').send({ channel: 'phone', target: phone, code, name: 'A B' });
    expect(noConsent.status).toBe(400);
    expect(noConsent.body.details).toEqual({ needsSignup: true });
    const ok = await request(app).post('/api/auth/otp/verify').send({ channel: 'phone', target: phone, code, name: 'A B', consentPrivacy: true, consentWhatsapp: true });
    expect(ok.status).toBe(200);
    expect(ok.body.user).toMatchObject({ name: 'A B', role: 'USER', whatsappConsent: true });
    const consents = await prisma.consent.findMany({ where: { userId: ok.body.user.id } });
    expect(consents.map((c) => [c.type, c.granted]).sort()).toEqual([
      ['PRIVACY_POLICY', true],
      ['WHATSAPP_UPDATES', true],
    ]);
    expect(await prisma.loginEvent.count({ where: { userId: ok.body.user.id } })).toBe(1);
  });

  it('rejects a wrong code and a reused code', async () => {
    const phone = uniquePhone();
    await otpLogin('phone', phone); // creates the account
    await request(app).post('/api/auth/otp/request').send({ channel: 'phone', target: phone });
    const code = consoleOtp.lastCodes.get(phone)!;
    const wrong = String((Number(code) + 1) % 1_000_000).padStart(6, '0');
    expect((await request(app).post('/api/auth/otp/verify').send({ channel: 'phone', target: phone, code: wrong })).status).toBe(400);
    expect((await request(app).post('/api/auth/otp/verify').send({ channel: 'phone', target: phone, code })).status).toBe(200);
    expect((await request(app).post('/api/auth/otp/verify').send({ channel: 'phone', target: phone, code })).status).toBe(400);
  });

  it('limits OTP requests to 3 per number per 10 minutes (429)', async () => {
    const phone = uniquePhone();
    for (let i = 0; i < 3; i++) expect((await request(app).post('/api/auth/otp/request').send({ channel: 'phone', target: phone })).status).toBe(200);
    const r = await request(app).post('/api/auth/otp/request').send({ channel: 'phone', target: phone });
    expect(r.status).toBe(429);
    // +91 prefix is the same number and shares the limit
    expect((await request(app).post('/api/auth/otp/request').send({ channel: 'phone', target: `+91${phone}` })).status).toBe(429);
  });

  it('returns 401 without a token and with a forged token', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set(auth('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.bad'))).status).toBe(401);
  });

  it('rotates refresh tokens and revokes on logout', async () => {
    const s = await loginUser();
    expect((await request(app).get('/api/auth/me').set(auth(s.accessToken))).body.user.id).toBe(s.user.id);
    const r = await request(app).post('/api/auth/refresh').send({ refreshToken: s.refreshToken });
    expect(r.status).toBe(200);
    expect(r.body.refreshToken).not.toBe(s.refreshToken);
    // old refresh token is now revoked
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: s.refreshToken })).status).toBe(401);
    await request(app).post('/api/auth/logout').send({ refreshToken: r.body.refreshToken }).expect(200);
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: r.body.refreshToken })).status).toBe(401);
  });

  it('applies security headers and restricts CORS to known origins', async () => {
    const ok = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(ok.headers['x-content-type-options']).toBe('nosniff');
    const evil = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(evil.headers['access-control-allow-origin']).toBeUndefined();
  });
});
