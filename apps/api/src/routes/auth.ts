import crypto from 'node:crypto';
import { Router } from 'express';
import { otpRequestSchema, otpVerifySchema, refreshSchema, phoneSchema, emailSchema } from '@srinivasa/shared';
import { prisma } from '../db';
import { env } from '../env';
import { ah, badRequest, HttpError, parse, unauthorized } from '../lib/http';
import { issueTokens, requireAuth, revokeRefreshToken, rotateRefreshToken, toPublicUser } from '../lib/auth';
import { getOtpProvider } from '../providers';

export const OTP_TTL_MS = 5 * 60_000;
export const OTP_WINDOW_MS = 10 * 60_000;
export const OTP_MAX_PER_WINDOW = 3;
const OTP_MAX_ATTEMPTS = 5;

function normalizeTarget(channel: 'phone' | 'email', target: string): string {
  if (channel === 'email') return emailSchema.parse(target);
  const digits = phoneSchema.parse(target).replace(/\D/g, '');
  // Store Indian numbers as their last 10 digits so +91 / 0 prefixes match.
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function hashOtp(target: string, code: string): string {
  return crypto.createHmac('sha256', env.JWT_REFRESH_SECRET).update(`${target}:${code}`).digest('hex');
}

function findUserBy(channel: 'phone' | 'email', target: string) {
  return prisma.user.findUnique({ where: channel === 'phone' ? { phone: target } : { email: target } });
}

export const authRouter = Router();

authRouter.post(
  '/otp/request',
  ah(async (req, res) => {
    const body = parse(otpRequestSchema, req.body);
    const target = normalizeTarget(body.channel, body.target);

    const recent = await prisma.otpCode.count({
      where: { target, createdAt: { gte: new Date(Date.now() - OTP_WINDOW_MS) } },
    });
    if (recent >= OTP_MAX_PER_WINDOW) {
      throw new HttpError(429, 'Too many codes requested. Please wait 10 minutes and try again.');
    }

    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
    await prisma.otpCode.create({
      data: { channel: body.channel, target, codeHash: hashOtp(target, code), expiresAt: new Date(Date.now() + OTP_TTL_MS), ip: req.ip },
    });
    await getOtpProvider().send(body.channel, target, code);

    const existing = await findUserBy(body.channel, target);
    res.json({
      sent: true,
      isNewUser: !existing,
      expiresInSeconds: OTP_TTL_MS / 1000,
      // Local development convenience only: the console provider never runs in production.
      ...(env.OTP_PROVIDER === 'console' && env.NODE_ENV === 'development' ? { devCode: code } : {}),
    });
  }),
);

authRouter.post(
  '/otp/verify',
  ah(async (req, res) => {
    const body = parse(otpVerifySchema, req.body);
    const target = normalizeTarget(body.channel, body.target);

    const otp = await prisma.otpCode.findFirst({
      where: { target, consumedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!otp || otp.attempts >= OTP_MAX_ATTEMPTS) throw badRequest('Code expired or not found. Request a new one.');

    const expected = Buffer.from(otp.codeHash, 'hex');
    const actual = Buffer.from(hashOtp(target, body.code), 'hex');
    if (!crypto.timingSafeEqual(expected, actual)) {
      await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
      throw badRequest('Incorrect code');
    }

    let user = await findUserBy(body.channel, target);
    if (!user) {
      if (!body.name) throw badRequest('Name is required to create an account', { needsSignup: true });
      if (body.consentPrivacy !== true) throw badRequest('You must accept the privacy policy', { needsSignup: true });
      const whatsapp = body.consentWhatsapp === true && body.channel === 'phone';
      user = await prisma.user.create({
        data: {
          name: body.name,
          city: body.city || null,
          phone: body.channel === 'phone' ? target : null,
          email: body.channel === 'email' ? target : null,
          whatsappConsent: whatsapp,
          consents: {
            create: [
              { type: 'PRIVACY_POLICY', granted: true, ip: req.ip },
              { type: 'WHATSAPP_UPDATES', granted: whatsapp, ip: req.ip },
            ],
          },
        },
      });
    }

    await prisma.otpCode.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
    await prisma.loginEvent.create({
      data: { userId: user.id, method: body.channel === 'phone' ? 'PHONE_OTP' : 'EMAIL_OTP', ip: req.ip, userAgent: req.get('user-agent')?.slice(0, 250) },
    });

    const tokens = await issueTokens(user);
    res.json({ ...tokens, user: toPublicUser(user) });
  }),
);

authRouter.post(
  '/refresh',
  ah(async (req, res) => {
    const { refreshToken } = parse(refreshSchema, req.body);
    const r = await rotateRefreshToken(refreshToken);
    res.json({ accessToken: r.accessToken, refreshToken: r.refreshToken, user: toPublicUser(r.user) });
  }),
);

authRouter.post(
  '/logout',
  ah(async (req, res) => {
    const { refreshToken } = parse(refreshSchema, req.body);
    await revokeRefreshToken(refreshToken);
    res.json({ ok: true });
  }),
);

authRouter.get(
  '/me',
  requireAuth,
  ah(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw unauthorized();
    res.json({ user: toPublicUser(user) });
  }),
);
