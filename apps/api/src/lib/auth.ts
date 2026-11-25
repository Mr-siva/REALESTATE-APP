import crypto from 'node:crypto';
import type { RequestHandler } from 'express';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type { Role, User } from '@prisma/client';
import { prisma } from '../db';
import { env } from '../env';
import { forbidden, unauthorized } from './http';

export interface AuthedUser {
  id: string;
  role: Role;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthedUser;
  }
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function signAccessToken(user: Pick<User, 'id' | 'role'>): string {
  return jwt.sign({ sub: user.id, role: user.role }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ACCESS_TOKEN_TTL as SignOptions['expiresIn'],
  });
}

export async function issueTokens(user: Pick<User, 'id' | 'role'>) {
  const refreshToken = crypto.randomBytes(48).toString('base64url');
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: sha256(refreshToken),
      expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_DAYS * 86400_000),
    },
  });
  return { accessToken: signAccessToken(user), refreshToken };
}

/** Rotate a refresh token: the old one is revoked, a new pair is issued. */
export async function rotateRefreshToken(refreshToken: string) {
  const row = await prisma.refreshToken.findUnique({ where: { tokenHash: sha256(refreshToken) }, include: { user: true } });
  if (!row || row.revokedAt || row.expiresAt < new Date()) throw unauthorized('Session expired, please log in again');
  await prisma.refreshToken.update({ where: { id: row.id }, data: { revokedAt: new Date() } });
  const tokens = await issueTokens(row.user);
  return { ...tokens, user: row.user };
}

export async function revokeRefreshToken(refreshToken: string) {
  await prisma.refreshToken.updateMany({
    where: { tokenHash: sha256(refreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

function readBearer(header: string | undefined): AuthedUser | null {
  if (!header?.startsWith('Bearer ')) return null;
  try {
    const payload = jwt.verify(header.slice(7), env.JWT_ACCESS_SECRET) as jwt.JwtPayload;
    if (typeof payload.sub !== 'string') return null;
    return { id: payload.sub, role: payload.role as Role };
  } catch {
    return null;
  }
}

/** Attaches req.user when a valid token is present; never rejects. */
export const authOptional: RequestHandler = (req, _res, next) => {
  const u = readBearer(req.headers.authorization);
  if (u) req.user = u;
  next();
};

/** Rejects with 401 when there is no valid token. Role is re-read from the DB. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const u = readBearer(req.headers.authorization);
  if (!u) return next(unauthorized());
  prisma.user
    .findUnique({ where: { id: u.id }, select: { id: true, role: true } })
    .then((dbUser) => {
      if (!dbUser) return next(unauthorized());
      req.user = dbUser;
      next();
    })
    .catch(next);
};

/** Must run after requireAuth. Enforces the admin role server-side. */
export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.user) return next(unauthorized());
  if (req.user.role !== 'ADMIN') return next(forbidden());
  next();
};

export function toPublicUser(u: User) {
  return {
    id: u.id,
    name: u.name,
    phone: u.phone,
    email: u.email,
    city: u.city,
    role: u.role,
    tier: u.tier,
    whatsappConsent: u.whatsappConsent,
    createdAt: u.createdAt.toISOString(),
  };
}
