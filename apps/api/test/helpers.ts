import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/db';
import { consoleOtp } from '../src/providers';

export const app = createApp();
export { prisma };

const TABLES = [
  'login_events', 'consents', 'refresh_tokens', 'otp_codes', 'shortlists', 'site_visits', 'enquiries',
  'property_images', 'properties', 'job_applications', 'jobs', 'users',
];

/** Empties the TEST database (guarded: refuses any other database). */
export async function resetDb() {
  if (!process.env.DATABASE_URL?.includes('/realestate_test')) throw new Error('refusing to truncate a non-test database');
  await prisma.$executeRawUnsafe(`TRUNCATE ${TABLES.map((t) => `"${t}"`).join(', ')} CASCADE`);
}

let seq = 0;
export function uniquePhone() {
  seq += 1;
  return `9${String(Date.now() % 1e6).padStart(6, '0')}${String(seq).padStart(3, '0')}`;
}

export async function otpLogin(
  channel: 'phone' | 'email',
  target: string,
  signup: Record<string, unknown> = { name: 'Test Patron', consentPrivacy: true },
) {
  const r1 = await request(app).post('/api/auth/otp/request').send({ channel, target });
  if (r1.status !== 200) throw new Error(`otp request failed ${r1.status} ${JSON.stringify(r1.body)}`);
  const key = channel === 'phone' ? target.replace(/\D/g, '').slice(-10) : target.toLowerCase();
  const code = consoleOtp.lastCodes.get(key)!;
  const r2 = await request(app).post('/api/auth/otp/verify').send({ channel, target, code, ...signup });
  if (r2.status !== 200) throw new Error(`otp verify failed ${r2.status} ${JSON.stringify(r2.body)}`);
  return r2.body as { accessToken: string; refreshToken: string; user: { id: string; role: string } };
}

export async function loginUser(opts: { whatsapp?: boolean } = {}) {
  return otpLogin('phone', uniquePhone(), { name: 'Test Patron', city: 'Mumbai', consentPrivacy: true, consentWhatsapp: !!opts.whatsapp });
}

export async function loginAdmin() {
  const email = `admin${++seq}@srinivasa.test`;
  await prisma.user.create({ data: { name: 'Test Admin', email, role: 'ADMIN' } });
  return otpLogin('email', email, {});
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

export function propertyInput(over: Record<string, unknown> = {}) {
  return {
    title: 'Test Residences',
    type: 'APARTMENT',
    status: 'READY_TO_MOVE',
    priceMinLakh: 800,
    priceMaxLakh: 1200,
    reraNumber: 'P51800099999',
    location: 'Worli',
    address: 'Worli Sea Face, Mumbai 400018',
    latitude: 19.01,
    longitude: 72.81,
    sizeMinSqft: 2000,
    sizeMaxSqft: 3000,
    bhk: 3,
    bathrooms: 3,
    floor: '10th',
    facing: 'West',
    parking: 2,
    amenities: ['Pool', 'Gym'],
    description: 'A test property with a sea view.',
    imageUrls: ['https://example.com/a.jpg'],
    published: true,
    featured: false,
    ...over,
  };
}

export async function createProperty(adminToken: string, over: Record<string, unknown> = {}) {
  const r = await request(app).post('/api/admin/properties').set(auth(adminToken)).send(propertyInput(over));
  if (r.status !== 201) throw new Error(`create property failed ${r.status} ${JSON.stringify(r.body)}`);
  return r.body as { id: string; slug: string };
}
