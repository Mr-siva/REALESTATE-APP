import { describe, expect, it } from 'vitest';
import { formatLakh, formatPriceRange, formatSqftRange, slugify } from './format';
import { contactSchema, otpRequestSchema, propertyInputSchema } from './schemas';

describe('format helpers', () => {
  it('formats lakhs and crores', () => {
    expect(formatLakh(85)).toBe('₹85 L');
    expect(formatLakh(100)).toBe('₹1 Cr');
    expect(formatLakh(1250)).toBe('₹12.5 Cr');
    expect(formatLakh(275)).toBe('₹2.75 Cr');
    expect(formatPriceRange(1250, 1800)).toBe('₹12.5 Cr – ₹18 Cr');
    expect(formatSqftRange(3400, 3400)).toBe('3,400 sq.ft');
  });

  it('slugifies titles', () => {
    expect(slugify('  The Srinivasa Sky Residences! ')).toBe('the-srinivasa-sky-residences');
  });
});

describe('schemas', () => {
  it('validates OTP targets per channel', () => {
    expect(otpRequestSchema.safeParse({ channel: 'phone', target: '9876543210' }).success).toBe(true);
    expect(otpRequestSchema.safeParse({ channel: 'phone', target: 'a@b.com' }).success).toBe(false);
    expect(otpRequestSchema.safeParse({ channel: 'email', target: 'a@b.com' }).success).toBe(true);
  });

  it('requires contact consent and sane property ranges', () => {
    expect(contactSchema.safeParse({ name: 'Al', phone: '9876543210', message: 'Hello there' }).success).toBe(false);
    const base = { title: 'Tower', type: 'APARTMENT', status: 'NEW_LAUNCH', priceMinLakh: 500, priceMaxLakh: 400, reraNumber: 'P51800012345', location: 'Worli', address: 'Worli, Mumbai', sizeMinSqft: 1000, sizeMaxSqft: 2000, bhk: 3, bathrooms: 3, parking: 1, description: 'A fine tower.' };
    expect(propertyInputSchema.safeParse(base).success).toBe(false);
    expect(propertyInputSchema.safeParse({ ...base, priceMaxLakh: 600 }).success).toBe(true);
  });
});
