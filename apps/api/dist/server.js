// src/env.ts
import { z } from "zod";
var envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().default(4e3),
  CORS_ORIGINS: z.string().default("http://localhost:5173"),
  PUBLIC_API_URL: z.string().default("http://localhost:4000"),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 chars"),
  JWT_REFRESH_SECRET: z.string().min(32, "JWT_REFRESH_SECRET must be at least 32 chars"),
  ACCESS_TOKEN_TTL: z.string().default("15m"),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().positive().default(30),
  UPLOAD_DIR: z.string().default("./storage"),
  OTP_PROVIDER: z.enum(["console"]).default("console"),
  WHATSAPP_PROVIDER: z.enum(["mock"]).default("mock"),
  LLM_PROVIDER: z.enum(["mock"]).default("mock"),
  DAILY_REPORT_CRON: z.string().default("0 21 * * *"),
  DAILY_REPORT_TZ: z.string().default("Asia/Kolkata")
});
var parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment:", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  process.exit(1);
}
var env = parsed.data;
if (env.NODE_ENV === "production") {
  const weak = (s) => /change[-_]?me/i.test(s) || new Set(s).size < 10;
  if (weak(env.JWT_ACCESS_SECRET) || weak(env.JWT_REFRESH_SECRET) || env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
    console.error("Refusing to start: JWT secrets are placeholders, too simple, or identical. Generate two long random strings.");
    process.exit(1);
  }
  if (env.OTP_PROVIDER === "console") {
    console.warn("[security] OTP_PROVIDER=console in production: codes are only written to the server log. Use this for STAGING only.");
  }
}
var corsOrigins = env.CORS_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean);

// src/app.ts
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";

// src/db.ts
import { PrismaClient } from "@prisma/client";
var prisma = new PrismaClient({
  log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"]
});

// src/lib/http.ts
import multer from "multer";
import { ZodError } from "zod";
var HttpError = class extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
  status;
  details;
};
var badRequest = (msg, details) => new HttpError(400, msg, details);
var unauthorized = (msg = "Authentication required") => new HttpError(401, msg);
var forbidden = (msg = "You do not have access to this resource") => new HttpError(403, msg);
var notFound = (msg = "Not found") => new HttpError(404, msg);
var ah = (fn) => (req, res, next) => {
  fn(req, res, next).catch(next);
};
function parse(schema, data) {
  return schema.parse(data);
}
var errorHandler = (err, _req, res, _next) => {
  void _next;
  if (err instanceof ZodError) {
    res.status(400).json({
      error: "Invalid input",
      details: err.issues.map((i) => ({ path: i.path.map(String).join("."), message: i.message }))
    });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, details: err.details });
    return;
  }
  if (err instanceof multer.MulterError) {
    const msg = err.code === "LIMIT_FILE_SIZE" ? "File is too large" : err.message;
    res.status(400).json({ error: msg });
    return;
  }
  if (err?.type === "entity.parse.failed") {
    res.status(400).json({ error: "Malformed JSON body" });
    return;
  }
  if (err?.type === "entity.too.large") {
    res.status(413).json({ error: "Request body too large" });
    return;
  }
  console.error("[api] unhandled error", err);
  res.status(500).json({ error: "Internal server error" });
};

// src/lib/uploads.ts
import crypto from "crypto";
import fs from "fs";
import path from "path";
import multer2 from "multer";
var uploadRoot = path.resolve(env.UPLOAD_DIR);
var resumeDir = path.join(uploadRoot, "resumes");
var imageDir = path.join(uploadRoot, "property-images");
var reportDir = path.join(uploadRoot, "reports");
for (const d of [resumeDir, imageDir, reportDir]) fs.mkdirSync(d, { recursive: true });
var RESUME_TYPES = {
  "application/pdf": ".pdf",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx"
};
var IMAGE_TYPES = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
function makeUploader(dir, types, maxBytes, maxFiles) {
  return multer2({
    storage: multer2.diskStorage({
      destination: dir,
      // Random server-side name: never trust the client's file name for paths.
      filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${types[file.mimetype]}`)
    }),
    limits: { fileSize: maxBytes, files: maxFiles, fields: 20 },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const expected = types[file.mimetype];
      const extOk = expected === ext || expected === ".jpg" && ext === ".jpeg";
      if (!expected || !extOk) return cb(badRequest(`Unsupported file type. Allowed: ${Object.values(types).join(", ")}`));
      cb(null, true);
    }
  });
}
var resumeUpload = makeUploader(resumeDir, RESUME_TYPES, 5 * 1024 * 1024, 1);
var imageUpload = makeUploader(imageDir, IMAGE_TYPES, 5 * 1024 * 1024, 10);

// src/routes/auth.ts
import crypto3 from "crypto";
import { Router } from "express";

// ../../packages/shared/src/schemas.ts
import { z as z2 } from "zod";
var PROPERTY_TYPES = ["APARTMENT", "VILLA", "PENTHOUSE", "PLOT", "COMMERCIAL"];
var PROPERTY_STATUSES = ["NEW_LAUNCH", "UNDER_CONSTRUCTION", "READY_TO_MOVE", "SOLD_OUT"];
var ENQUIRY_STAGES = ["NEW", "CONTACTED", "SITE_VISIT", "NEGOTIATION", "CLOSED"];
var VISIT_STATUSES = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"];
var JOB_DEPARTMENTS = ["ARCHITECTURE_DESIGN", "PROJECT_MANAGEMENT", "ADVISORY_SALES", "CORPORATE"];
var APPLICATION_STATUSES = ["RECEIVED", "SCREENING", "INTERVIEW", "OFFER", "REJECTED"];
var AI_QUERY_NAMES = [
  "logins_by_date",
  "signups_by_date",
  "top_properties",
  "pending_visits",
  "enquiry_pipeline",
  "open_jobs",
  "kpi_summary"
];
var propertyTypeSchema = z2.enum(PROPERTY_TYPES);
var propertyStatusSchema = z2.enum(PROPERTY_STATUSES);
var enquiryStageSchema = z2.enum(ENQUIRY_STAGES);
var visitStatusSchema = z2.enum(VISIT_STATUSES);
var jobDepartmentSchema = z2.enum(JOB_DEPARTMENTS);
var applicationStatusSchema = z2.enum(APPLICATION_STATUSES);
var phoneSchema = z2.string().trim().regex(/^\+?[0-9]{10,13}$/, "Enter a valid mobile number");
var emailSchema = z2.string().trim().toLowerCase().email("Enter a valid email");
var dateOnlySchema = z2.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
var idSchema = z2.string().min(1).max(64);
var otpChannelSchema = z2.enum(["phone", "email"]);
var otpRequestSchema = z2.object({ channel: otpChannelSchema, target: z2.string().trim().min(3).max(120) }).superRefine((v, ctx) => {
  const ok = v.channel === "phone" ? phoneSchema.safeParse(v.target).success : emailSchema.safeParse(v.target).success;
  if (!ok) ctx.addIssue({ code: z2.ZodIssueCode.custom, path: ["target"], message: `Invalid ${v.channel}` });
});
var otpVerifySchema = z2.object({
  channel: otpChannelSchema,
  target: z2.string().trim().min(3).max(120),
  code: z2.string().regex(/^\d{6}$/, "Code must be 6 digits"),
  // Only needed when the account does not exist yet (sign-up)
  name: z2.string().trim().min(2).max(80).optional(),
  city: z2.string().trim().max(60).optional(),
  consentPrivacy: z2.boolean().optional(),
  consentWhatsapp: z2.boolean().optional()
});
var refreshSchema = z2.object({ refreshToken: z2.string().min(10) });
var numberFromQuery = z2.coerce.number().int().nonnegative();
var propertyFilterSchema = z2.object({
  location: z2.string().trim().max(60).optional(),
  type: propertyTypeSchema.optional(),
  status: propertyStatusSchema.optional(),
  minBudgetLakh: numberFromQuery.optional(),
  maxBudgetLakh: numberFromQuery.optional(),
  minSize: numberFromQuery.optional(),
  maxSize: numberFromQuery.optional(),
  bhk: z2.coerce.number().int().min(1).max(10).optional(),
  q: z2.string().trim().max(80).optional(),
  page: z2.coerce.number().int().min(1).default(1),
  pageSize: z2.coerce.number().int().min(1).max(50).default(12)
});
var propertyInputSchema = z2.object({
  title: z2.string().trim().min(3).max(120),
  type: propertyTypeSchema,
  status: propertyStatusSchema,
  priceMinLakh: z2.number().int().positive(),
  priceMaxLakh: z2.number().int().positive(),
  reraNumber: z2.string().trim().min(5).max(40),
  location: z2.string().trim().min(2).max(80),
  address: z2.string().trim().min(5).max(250),
  latitude: z2.number().min(-90).max(90).nullable().optional(),
  longitude: z2.number().min(-180).max(180).nullable().optional(),
  sizeMinSqft: z2.number().int().positive(),
  sizeMaxSqft: z2.number().int().positive(),
  bhk: z2.number().int().min(0).max(10),
  bathrooms: z2.number().int().min(0).max(12),
  floor: z2.string().trim().max(40).optional().default(""),
  facing: z2.string().trim().max(40).optional().default(""),
  parking: z2.number().int().min(0).max(10),
  amenities: z2.array(z2.string().trim().min(1).max(60)).max(40).default([]),
  description: z2.string().trim().min(10).max(5e3),
  imageUrls: z2.array(z2.string().url().max(1e3)).max(20).default([]),
  published: z2.boolean().default(false),
  featured: z2.boolean().default(false)
}).refine((v) => v.priceMaxLakh >= v.priceMinLakh, { path: ["priceMaxLakh"], message: "Max price must be \u2265 min price" }).refine((v) => v.sizeMaxSqft >= v.sizeMinSqft, { path: ["sizeMaxSqft"], message: "Max size must be \u2265 min size" });
var publishToggleSchema = z2.object({ published: z2.boolean() });
var enquirySchema = z2.object({
  propertyId: idSchema,
  message: z2.string().trim().min(5).max(2e3)
});
var contactSchema = z2.object({
  name: z2.string().trim().min(2).max(80),
  phone: phoneSchema,
  email: emailSchema.optional().or(z2.literal("")),
  message: z2.string().trim().min(5).max(2e3),
  consentContact: z2.literal(true, { error: "Consent is required" })
});
var siteVisitSchema = z2.object({
  propertyId: idSchema,
  date: dateOnlySchema,
  timeSlot: z2.enum(["10:00", "11:30", "13:00", "15:00", "16:30"]),
  chauffeur: z2.boolean().default(false),
  notes: z2.string().trim().max(500).optional()
});
var enquiryStageUpdateSchema = z2.object({ stage: enquiryStageSchema, assignedTo: z2.string().trim().max(80).optional() });
var visitStatusUpdateSchema = z2.object({ status: visitStatusSchema });
var jobInputSchema = z2.object({
  title: z2.string().trim().min(3).max(120),
  department: jobDepartmentSchema,
  location: z2.string().trim().min(2).max(60),
  employmentType: z2.string().trim().min(2).max(40).default("Full-time"),
  experience: z2.string().trim().min(1).max(40),
  description: z2.string().trim().min(10).max(5e3),
  requirements: z2.array(z2.string().trim().min(1).max(200)).max(30).default([])
});
var jobStatusSchema = z2.object({ open: z2.boolean() });
var jobApplicationSchema = z2.object({
  fullName: z2.string().trim().min(2).max(80),
  email: emailSchema,
  phone: phoneSchema,
  portfolioUrl: z2.string().trim().url().max(500).optional().or(z2.literal("")),
  coverNote: z2.string().trim().max(3e3).optional()
});
var applicationStatusUpdateSchema = z2.object({ status: applicationStatusSchema });
var usersByDateQuerySchema = z2.object({ date: dateOnlySchema });
var aiChatSchema = z2.object({ message: z2.string().trim().min(1).max(500) });

// ../../packages/shared/src/format.ts
var ENQUIRY_STAGE_LABEL = {
  NEW: "New Enquiries",
  CONTACTED: "Contacted & Vetted",
  SITE_VISIT: "Site Visit Booked",
  NEGOTIATION: "Negotiation",
  CLOSED: "Closed & Booked"
};
var DEPARTMENT_LABEL = {
  ARCHITECTURE_DESIGN: "Architecture & Design",
  PROJECT_MANAGEMENT: "Project Management",
  ADVISORY_SALES: "Advisory & Sales",
  CORPORATE: "Corporate"
};
function slugify(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

// src/lib/auth.ts
import crypto2 from "crypto";
import jwt from "jsonwebtoken";
function sha256(value) {
  return crypto2.createHash("sha256").update(value).digest("hex");
}
function signAccessToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ACCESS_TOKEN_TTL
  });
}
async function issueTokens(user) {
  const refreshToken = crypto2.randomBytes(48).toString("base64url");
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: sha256(refreshToken),
      expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_DAYS * 864e5)
    }
  });
  return { accessToken: signAccessToken(user), refreshToken };
}
async function rotateRefreshToken(refreshToken) {
  const row = await prisma.refreshToken.findUnique({ where: { tokenHash: sha256(refreshToken) }, include: { user: true } });
  if (!row || row.revokedAt || row.expiresAt < /* @__PURE__ */ new Date()) throw unauthorized("Session expired, please log in again");
  await prisma.refreshToken.update({ where: { id: row.id }, data: { revokedAt: /* @__PURE__ */ new Date() } });
  const tokens = await issueTokens(row.user);
  return { ...tokens, user: row.user };
}
async function revokeRefreshToken(refreshToken) {
  await prisma.refreshToken.updateMany({
    where: { tokenHash: sha256(refreshToken), revokedAt: null },
    data: { revokedAt: /* @__PURE__ */ new Date() }
  });
}
function readBearer(header) {
  if (!header?.startsWith("Bearer ")) return null;
  try {
    const payload = jwt.verify(header.slice(7), env.JWT_ACCESS_SECRET);
    if (typeof payload.sub !== "string") return null;
    return { id: payload.sub, role: payload.role };
  } catch {
    return null;
  }
}
var requireAuth = (req, _res, next) => {
  const u = readBearer(req.headers.authorization);
  if (!u) return next(unauthorized());
  prisma.user.findUnique({ where: { id: u.id }, select: { id: true, role: true } }).then((dbUser) => {
    if (!dbUser) return next(unauthorized());
    req.user = dbUser;
    next();
  }).catch(next);
};
var requireAdmin = (req, _res, next) => {
  if (!req.user) return next(unauthorized());
  if (req.user.role !== "ADMIN") return next(forbidden());
  next();
};
function toPublicUser(u) {
  return {
    id: u.id,
    name: u.name,
    phone: u.phone,
    email: u.email,
    city: u.city,
    role: u.role,
    tier: u.tier,
    whatsappConsent: u.whatsappConsent,
    createdAt: u.createdAt.toISOString()
  };
}

// src/providers/index.ts
var ConsoleOtpProvider = class {
  lastCodes = /* @__PURE__ */ new Map();
  async send(channel, target, code) {
    this.lastCodes.set(target, code);
    if (env.NODE_ENV !== "test") console.log(`[OTP:console] ${channel} ${target} -> ${code} (valid 5 min)`);
  }
};
var consoleOtp = new ConsoleOtpProvider();
function getOtpProvider() {
  switch (env.OTP_PROVIDER) {
    case "console":
      return consoleOtp;
  }
}
var MockWhatsAppProvider = class {
  sent = [];
  async send(msg) {
    this.sent.push(msg);
    if (env.NODE_ENV !== "test") console.log(`[WhatsApp:mock] ${msg.template} -> ${msg.to}`, msg.params);
  }
};
var mockWhatsApp = new MockWhatsAppProvider();
function getWhatsAppProvider() {
  switch (env.WHATSAPP_PROVIDER) {
    case "mock":
      return mockWhatsApp;
  }
}
async function notifyWhatsApp(user, template, params) {
  if (!user.whatsappConsent || !user.phone) return false;
  try {
    await getWhatsAppProvider().send({ to: user.phone, template, params });
    return true;
  } catch (e) {
    console.error("[WhatsApp] send failed", e.message);
    return false;
  }
}

// src/routes/auth.ts
var OTP_TTL_MS = 5 * 6e4;
var OTP_WINDOW_MS = 10 * 6e4;
var OTP_MAX_PER_WINDOW = 3;
var OTP_MAX_ATTEMPTS = 5;
function normalizeTarget(channel, target) {
  if (channel === "email") return emailSchema.parse(target);
  const digits = phoneSchema.parse(target).replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}
function hashOtp(target, code) {
  return crypto3.createHmac("sha256", env.JWT_REFRESH_SECRET).update(`${target}:${code}`).digest("hex");
}
function findUserBy(channel, target) {
  return prisma.user.findUnique({ where: channel === "phone" ? { phone: target } : { email: target } });
}
var authRouter = Router();
authRouter.post(
  "/otp/request",
  ah(async (req, res) => {
    const body = parse(otpRequestSchema, req.body);
    const target = normalizeTarget(body.channel, body.target);
    const recent = await prisma.otpCode.count({
      where: { target, createdAt: { gte: new Date(Date.now() - OTP_WINDOW_MS) } }
    });
    if (recent >= OTP_MAX_PER_WINDOW) {
      throw new HttpError(429, "Too many codes requested. Please wait 10 minutes and try again.");
    }
    const code = String(crypto3.randomInt(0, 1e6)).padStart(6, "0");
    await prisma.otpCode.create({
      data: { channel: body.channel, target, codeHash: hashOtp(target, code), expiresAt: new Date(Date.now() + OTP_TTL_MS), ip: req.ip }
    });
    await getOtpProvider().send(body.channel, target, code);
    const existing = await findUserBy(body.channel, target);
    res.json({
      sent: true,
      isNewUser: !existing,
      expiresInSeconds: OTP_TTL_MS / 1e3,
      // Local development convenience only: the console provider never runs in production.
      ...env.OTP_PROVIDER === "console" && env.NODE_ENV === "development" ? { devCode: code } : {}
    });
  })
);
authRouter.post(
  "/otp/verify",
  ah(async (req, res) => {
    const body = parse(otpVerifySchema, req.body);
    const target = normalizeTarget(body.channel, body.target);
    const otp = await prisma.otpCode.findFirst({
      where: { target, consumedAt: null, expiresAt: { gt: /* @__PURE__ */ new Date() } },
      orderBy: { createdAt: "desc" }
    });
    if (!otp || otp.attempts >= OTP_MAX_ATTEMPTS) throw badRequest("Code expired or not found. Request a new one.");
    const expected = Buffer.from(otp.codeHash, "hex");
    const actual = Buffer.from(hashOtp(target, body.code), "hex");
    if (!crypto3.timingSafeEqual(expected, actual)) {
      await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
      throw badRequest("Incorrect code");
    }
    let user = await findUserBy(body.channel, target);
    if (!user) {
      if (!body.name) throw badRequest("Name is required to create an account", { needsSignup: true });
      if (body.consentPrivacy !== true) throw badRequest("You must accept the privacy policy", { needsSignup: true });
      const whatsapp = body.consentWhatsapp === true && body.channel === "phone";
      user = await prisma.user.create({
        data: {
          name: body.name,
          city: body.city || null,
          phone: body.channel === "phone" ? target : null,
          email: body.channel === "email" ? target : null,
          whatsappConsent: whatsapp,
          consents: {
            create: [
              { type: "PRIVACY_POLICY", granted: true, ip: req.ip },
              { type: "WHATSAPP_UPDATES", granted: whatsapp, ip: req.ip }
            ]
          }
        }
      });
    }
    await prisma.otpCode.update({ where: { id: otp.id }, data: { consumedAt: /* @__PURE__ */ new Date() } });
    await prisma.loginEvent.create({
      data: { userId: user.id, method: body.channel === "phone" ? "PHONE_OTP" : "EMAIL_OTP", ip: req.ip, userAgent: req.get("user-agent")?.slice(0, 250) }
    });
    const tokens = await issueTokens(user);
    res.json({ ...tokens, user: toPublicUser(user) });
  })
);
authRouter.post(
  "/refresh",
  ah(async (req, res) => {
    const { refreshToken } = parse(refreshSchema, req.body);
    const r = await rotateRefreshToken(refreshToken);
    res.json({ accessToken: r.accessToken, refreshToken: r.refreshToken, user: toPublicUser(r.user) });
  })
);
authRouter.post(
  "/logout",
  ah(async (req, res) => {
    const { refreshToken } = parse(refreshSchema, req.body);
    await revokeRefreshToken(refreshToken);
    res.json({ ok: true });
  })
);
authRouter.get(
  "/me",
  requireAuth,
  ah(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) throw unauthorized();
    res.json({ user: toPublicUser(user) });
  })
);

// src/routes/public.ts
import { Router as Router2 } from "express";

// src/lib/dates.ts
var IST_OFFSET_MS = 330 * 6e4;
function istDayRange(date) {
  const [y, m, d] = date.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, d) - IST_OFFSET_MS);
  return { start, end: new Date(start.getTime() + 864e5) };
}
function istDate(at = /* @__PURE__ */ new Date()) {
  return new Date(at.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}
function addDays(date, days) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
function formatIstTime(at) {
  return at.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true });
}

// src/services/properties.ts
function buildPropertyWhere(f, extra = {}) {
  const and = [extra];
  if (f.location) and.push({ location: { contains: f.location, mode: "insensitive" } });
  if (f.type) and.push({ type: f.type });
  if (f.status) and.push({ status: f.status });
  if (f.bhk) and.push({ bhk: f.bhk });
  if (f.minBudgetLakh !== void 0) and.push({ priceMaxLakh: { gte: f.minBudgetLakh } });
  if (f.maxBudgetLakh !== void 0) and.push({ priceMinLakh: { lte: f.maxBudgetLakh } });
  if (f.minSize !== void 0) and.push({ sizeMaxSqft: { gte: f.minSize } });
  if (f.maxSize !== void 0) and.push({ sizeMinSqft: { lte: f.maxSize } });
  if (f.q) {
    and.push({
      OR: [
        { title: { contains: f.q, mode: "insensitive" } },
        { location: { contains: f.q, mode: "insensitive" } },
        { reraNumber: { contains: f.q, mode: "insensitive" } }
      ]
    });
  }
  return { AND: and };
}
var imagesInclude = { images: { orderBy: { sortOrder: "asc" } } };
function toPublicProperty(p) {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    type: p.type,
    status: p.status,
    location: p.location,
    priceMinLakh: p.priceMinLakh,
    priceMaxLakh: p.priceMaxLakh,
    sizeMinSqft: p.sizeMinSqft,
    sizeMaxSqft: p.sizeMaxSqft,
    reraNumber: p.reraNumber,
    coverImage: p.images[0]?.url ?? null,
    featured: p.featured
  };
}
function toProperty(p, shortlisted) {
  return {
    ...toPublicProperty(p),
    address: p.address,
    latitude: p.latitude,
    longitude: p.longitude,
    bhk: p.bhk,
    bathrooms: p.bathrooms,
    floor: p.floor,
    facing: p.facing,
    parking: p.parking,
    amenities: p.amenities,
    description: p.description,
    images: p.images.map((i) => ({ id: i.id, url: i.url, sortOrder: i.sortOrder })),
    published: p.published,
    viewCount: p.viewCount,
    ...shortlisted === void 0 ? {} : { shortlisted },
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString()
  };
}

// src/routes/public.ts
var publicRouter = Router2();
publicRouter.get(
  "/properties/public",
  ah(async (req, res) => {
    const f = parse(propertyFilterSchema, req.query);
    const where = buildPropertyWhere(f, { published: true });
    const [items, total] = await Promise.all([
      prisma.property.findMany({
        where,
        include: imagesInclude,
        orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize
      }),
      prisma.property.count({ where })
    ]);
    res.json({ items: items.map(toPublicProperty), total, page: f.page, pageSize: f.pageSize });
  })
);
publicRouter.get(
  "/properties/locations",
  ah(async (_req, res) => {
    const rows = await prisma.property.findMany({ where: { published: true }, select: { location: true }, distinct: ["location"], orderBy: { location: "asc" } });
    res.json(rows.map((r) => r.location));
  })
);
publicRouter.get(
  "/properties",
  requireAuth,
  ah(async (req, res) => {
    const f = parse(propertyFilterSchema, req.query);
    const where = buildPropertyWhere(f, { published: true });
    const [items, total, shortlist] = await Promise.all([
      prisma.property.findMany({
        where,
        include: imagesInclude,
        orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize
      }),
      prisma.property.count({ where }),
      prisma.shortlist.findMany({ where: { userId: req.user.id }, select: { propertyId: true } })
    ]);
    const saved = new Set(shortlist.map((s) => s.propertyId));
    res.json({ items: items.map((p) => toProperty(p, saved.has(p.id))), total, page: f.page, pageSize: f.pageSize });
  })
);
publicRouter.get(
  "/properties/:id",
  requireAuth,
  ah(async (req, res) => {
    const id = String(req.params.id);
    const p = await prisma.property.findFirst({ where: { OR: [{ id }, { slug: id }], published: true }, include: imagesInclude });
    if (!p) throw notFound("Property not found");
    await prisma.property.update({ where: { id: p.id }, data: { viewCount: { increment: 1 } } });
    const saved = await prisma.shortlist.findUnique({ where: { userId_propertyId: { userId: req.user.id, propertyId: p.id } } });
    res.json(toProperty({ ...p, viewCount: p.viewCount + 1 }, !!saved));
  })
);
publicRouter.get(
  "/shortlist",
  requireAuth,
  ah(async (req, res) => {
    const rows = await prisma.shortlist.findMany({
      where: { userId: req.user.id, property: { published: true } },
      include: { property: { include: imagesInclude } },
      orderBy: { createdAt: "desc" }
    });
    res.json(rows.map((r) => toProperty(r.property, true)));
  })
);
publicRouter.post(
  "/shortlist/:propertyId",
  requireAuth,
  ah(async (req, res) => {
    const propertyId = String(req.params.propertyId);
    const p = await prisma.property.findFirst({ where: { id: propertyId, published: true }, select: { id: true } });
    if (!p) throw notFound("Property not found");
    await prisma.shortlist.upsert({
      where: { userId_propertyId: { userId: req.user.id, propertyId } },
      create: { userId: req.user.id, propertyId },
      update: {}
    });
    res.status(201).json({ ok: true });
  })
);
publicRouter.delete(
  "/shortlist/:propertyId",
  requireAuth,
  ah(async (req, res) => {
    await prisma.shortlist.deleteMany({ where: { userId: req.user.id, propertyId: String(req.params.propertyId) } });
    res.json({ ok: true });
  })
);
publicRouter.post(
  "/enquiries",
  requireAuth,
  ah(async (req, res) => {
    const body = parse(enquirySchema, req.body);
    const [user, property] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: req.user.id } }),
      prisma.property.findFirst({ where: { id: body.propertyId, published: true } })
    ]);
    if (!property) throw notFound("Property not found");
    const enquiry = await prisma.enquiry.create({
      data: {
        userId: user.id,
        propertyId: property.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        message: body.message,
        source: "PROPERTY_PAGE",
        intentScore: 70
      },
      include: { property: { select: { id: true, title: true, location: true } } }
    });
    await notifyWhatsApp(user, "enquiry_received", { name: user.name, property: property.title });
    res.status(201).json(enquiry);
  })
);
publicRouter.get(
  "/enquiries/mine",
  requireAuth,
  ah(async (req, res) => {
    const rows = await prisma.enquiry.findMany({
      where: { userId: req.user.id },
      include: { property: { select: { id: true, title: true, location: true } } },
      orderBy: { createdAt: "desc" }
    });
    res.json(rows);
  })
);
publicRouter.post(
  "/contact",
  ah(async (req, res) => {
    const body = parse(contactSchema, req.body);
    await prisma.enquiry.create({
      data: { name: body.name, phone: body.phone, email: body.email || null, message: body.message, source: "CONTACT_FORM", intentScore: 40 }
    });
    res.status(201).json({ ok: true });
  })
);
publicRouter.post(
  "/site-visits",
  requireAuth,
  ah(async (req, res) => {
    const body = parse(siteVisitSchema, req.body);
    if (body.date < istDate()) throw badRequest("Visit date cannot be in the past");
    const [user, property] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: req.user.id } }),
      prisma.property.findFirst({ where: { id: body.propertyId, published: true } })
    ]);
    if (!property) throw notFound("Property not found");
    const visit = await prisma.siteVisit.create({
      data: {
        userId: user.id,
        propertyId: property.id,
        date: /* @__PURE__ */ new Date(`${body.date}T00:00:00Z`),
        timeSlot: body.timeSlot,
        chauffeur: body.chauffeur,
        notes: body.notes || null
      },
      include: { property: { select: { id: true, title: true, location: true } } }
    });
    await prisma.enquiry.create({
      data: {
        userId: user.id,
        propertyId: property.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        message: `Site visit requested for ${body.date} at ${body.timeSlot}${body.chauffeur ? " (chauffeur requested)" : ""}`,
        source: "SITE_VISIT",
        stage: "SITE_VISIT",
        intentScore: 85
      }
    });
    await notifyWhatsApp(user, "site_visit_requested", { name: user.name, property: property.title, date: body.date, time: body.timeSlot });
    res.status(201).json({ ...visit, date: body.date });
  })
);
publicRouter.get(
  "/site-visits/mine",
  requireAuth,
  ah(async (req, res) => {
    const rows = await prisma.siteVisit.findMany({
      where: { userId: req.user.id },
      include: { property: { select: { id: true, title: true, location: true } } },
      orderBy: { date: "desc" }
    });
    res.json(rows.map((v) => ({ ...v, date: v.date.toISOString().slice(0, 10) })));
  })
);

// src/routes/jobs.ts
import fs2 from "fs";
import { Router as Router3 } from "express";
var jobsRouter = Router3();
jobsRouter.get(
  "/",
  ah(async (_req, res) => {
    const jobs = await prisma.job.findMany({ where: { open: true }, orderBy: { createdAt: "desc" } });
    res.json(jobs);
  })
);
jobsRouter.get(
  "/:id",
  ah(async (req, res) => {
    const job2 = await prisma.job.findFirst({ where: { id: String(req.params.id), open: true } });
    if (!job2) throw notFound("Job not found or closed");
    res.json(job2);
  })
);
jobsRouter.post(
  "/:id/apply",
  resumeUpload.single("resume"),
  ah(async (req, res) => {
    const cleanup = () => req.file && fs2.promises.unlink(req.file.path).catch(() => void 0);
    try {
      const job2 = await prisma.job.findFirst({ where: { id: String(req.params.id), open: true } });
      if (!job2) throw notFound("Job not found or closed");
      if (!req.file) throw badRequest("Resume file is required (PDF, DOC or DOCX, max 5 MB)");
      const body = parse(jobApplicationSchema, req.body);
      const app2 = await prisma.jobApplication.create({
        data: {
          jobId: job2.id,
          fullName: body.fullName,
          email: body.email,
          phone: body.phone,
          portfolioUrl: body.portfolioUrl || null,
          coverNote: body.coverNote || null,
          resumePath: req.file.filename,
          resumeOriginalName: req.file.originalname.slice(0, 200),
          resumeMime: req.file.mimetype
        }
      });
      res.status(201).json({ id: app2.id });
    } catch (e) {
      await cleanup();
      throw e;
    }
  })
);

// src/routes/admin.ts
import fs3 from "fs";
import path2 from "path";
import { Router as Router4 } from "express";
import { z as z3 } from "zod";

// src/services/reports.ts
import PDFDocument from "pdfkit";
async function loginsByDate(date) {
  const { start, end } = istDayRange(date);
  const events = await prisma.loginEvent.findMany({
    where: { createdAt: { gte: start, lt: end } },
    include: { user: true },
    orderBy: { createdAt: "asc" }
  });
  const seen = /* @__PURE__ */ new Map();
  for (const e of events) {
    if (seen.has(e.userId)) continue;
    seen.set(e.userId, {
      userId: e.userId,
      name: e.user.name,
      phone: e.user.phone,
      email: e.user.email,
      city: e.user.city,
      loginAt: e.createdAt.toISOString(),
      method: e.method,
      whatsappConsent: e.user.whatsappConsent
    });
  }
  return [...seen.values()];
}
function csvCell(v) {
  let s = v === null || v === void 0 ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function loginsCsv(rows) {
  const header = ["Name", "Phone", "Email", "City", "Login time (IST)", "Method", "WhatsApp consent"];
  const lines = rows.map(
    (r) => [r.name, r.phone, r.email, r.city, formatIstTime(new Date(r.loginAt)), r.method, r.whatsappConsent ? "Yes" : "No"].map(csvCell).join(",")
  );
  return "\uFEFF" + [header.join(","), ...lines].join("\r\n") + "\r\n";
}
function loginsPdf(date, rows) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 36 });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    const navy = "#0F2A44";
    const gold = "#C9A24D";
    doc.rect(0, 0, doc.page.width, 70).fill(navy);
    doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(18).text("AURELIA DEVELOPERS", 36, 22);
    doc.fillColor(gold).font("Helvetica").fontSize(10).text(`Daily Patron Login Report  \xB7  ${date} (IST)`, 36, 46);
    doc.fillColor(navy).fontSize(11).text(`Total patrons logged in: ${rows.length}`, 36, 86);
    const cols = [
      { h: "Name", w: 150 },
      { h: "Phone", w: 100 },
      { h: "Email", w: 190 },
      { h: "City", w: 90 },
      { h: "Login (IST)", w: 80 },
      { h: "Method", w: 80 },
      { h: "WhatsApp", w: 60 }
    ];
    let y = 110;
    const drawHeader = () => {
      let x = 36;
      doc.rect(36, y - 4, cols.reduce((a, c) => a + c.w, 0), 20).fill("#EDF4FF");
      doc.fillColor(navy).font("Helvetica-Bold").fontSize(9);
      for (const c of cols) {
        doc.text(c.h, x + 4, y + 1, { width: c.w - 8 });
        x += c.w;
      }
      y += 22;
      doc.font("Helvetica").fontSize(9).fillColor("#22252A");
    };
    drawHeader();
    for (const r of rows) {
      if (y > doc.page.height - 50) {
        doc.addPage();
        y = 40;
        drawHeader();
      }
      const vals = [r.name, r.phone ?? "\u2014", r.email ?? "\u2014", r.city ?? "\u2014", formatIstTime(new Date(r.loginAt)), r.method.replace("_", " "), r.whatsappConsent ? "Yes" : "No"];
      let x = 36;
      vals.forEach((v, i) => {
        doc.text(String(v), x + 4, y, { width: cols[i].w - 8, ellipsis: true, lineBreak: false });
        x += cols[i].w;
      });
      y += 18;
    }
    if (rows.length === 0) doc.text("No logins recorded for this date.", 40, y);
    doc.fontSize(8).fillColor("#6C7A89").text(`Generated ${(/* @__PURE__ */ new Date()).toISOString()} \xB7 Confidential`, 36, doc.page.height - 30);
    doc.end();
  });
}

// src/services/stats.ts
async function countLoginsOn(date) {
  const { start, end } = istDayRange(date);
  const rows = await prisma.loginEvent.findMany({ where: { createdAt: { gte: start, lt: end } }, distinct: ["userId"], select: { userId: true } });
  return rows.length;
}
async function dailyLogins(days) {
  const today = istDate();
  const from = istDayRange(addDays(today, -(days - 1))).start;
  const rows = await prisma.$queryRaw`
    SELECT to_char(("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata')::date, 'YYYY-MM-DD') AS d,
           COUNT(DISTINCT "userId") AS c
    FROM login_events WHERE "createdAt" >= ${from}
    GROUP BY 1`;
  const map = new Map(rows.map((r) => [r.d, Number(r.c)]));
  return Array.from({ length: days }, (_, i) => {
    const d = addDays(today, i - (days - 1));
    return { date: d, count: map.get(d) ?? 0 };
  });
}
async function topProperties(limit) {
  const props = await prisma.property.findMany({
    orderBy: { viewCount: "desc" },
    take: limit,
    select: { id: true, title: true, location: true, viewCount: true, _count: { select: { enquiries: true } } }
  });
  return props.map((p) => ({ id: p.id, title: p.title, location: p.location, views: p.viewCount, enquiries: p._count.enquiries }));
}
async function getAdminStats() {
  const today = istDate();
  const { start, end } = istDayRange(today);
  const weekEnd = /* @__PURE__ */ new Date(`${addDays(today, 7)}T00:00:00Z`);
  const weekStart = /* @__PURE__ */ new Date(`${today}T00:00:00Z`);
  const [loginsToday, signupsToday, totalProperties, publishedProperties, openEnquiries, visitsThisWeek, openJobs, logins, top, sources, recentEnq, recentVisits, recentApps, recentUsers] = await Promise.all([
    countLoginsOn(today),
    prisma.user.count({ where: { createdAt: { gte: start, lt: end }, role: "USER" } }),
    prisma.property.count(),
    prisma.property.count({ where: { published: true } }),
    prisma.enquiry.count({ where: { stage: { not: "CLOSED" } } }),
    prisma.siteVisit.count({ where: { date: { gte: weekStart, lt: weekEnd }, status: { in: ["PENDING", "CONFIRMED"] } } }),
    prisma.job.count({ where: { open: true } }),
    dailyLogins(30),
    topProperties(6),
    prisma.enquiry.groupBy({ by: ["source"], _count: { _all: true } }),
    prisma.enquiry.findMany({ take: 4, orderBy: { createdAt: "desc" }, include: { property: { select: { title: true } } } }),
    prisma.siteVisit.findMany({ take: 4, orderBy: { createdAt: "desc" }, include: { property: { select: { title: true } }, user: { select: { name: true } } } }),
    prisma.jobApplication.findMany({ take: 3, orderBy: { createdAt: "desc" }, include: { job: { select: { title: true, location: true } } } }),
    prisma.user.findMany({ take: 3, orderBy: { createdAt: "desc" }, where: { role: "USER" } })
  ]);
  const activity = [
    ...recentVisits.map((v) => ({
      id: `v-${v.id}`,
      kind: "SITE VISIT",
      title: `Site visit requested for ${v.property.title} by ${v.user.name}`,
      detail: `${v.date.toISOString().slice(0, 10)} \xB7 ${v.timeSlot}${v.chauffeur ? " \xB7 Chauffeur requested" : ""} \xB7 ${v.status}`,
      at: v.createdAt.toISOString()
    })),
    ...recentEnq.map((e) => ({
      id: `e-${e.id}`,
      kind: "ENQUIRY",
      title: `New enquiry from ${e.name}${e.property ? ` for ${e.property.title}` : ""}`,
      detail: `${e.source.replace(/_/g, " ")} \xB7 Stage: ${e.stage.replace("_", " ")}`,
      at: e.createdAt.toISOString()
    })),
    ...recentApps.map((a) => ({
      id: `a-${a.id}`,
      kind: "RECRUITMENT",
      title: `New application from ${a.fullName} for ${a.job.title}`,
      detail: `${a.job.location} \xB7 ${a.status}`,
      at: a.createdAt.toISOString()
    })),
    ...recentUsers.map((u) => ({
      id: `u-${u.id}`,
      kind: "NEW PATRON",
      title: `New patron registered: ${u.name}`,
      detail: `${u.city ?? "City not set"} \xB7 WhatsApp ${u.whatsappConsent ? "opted in" : "not opted in"}`,
      at: u.createdAt.toISOString()
    }))
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
  return {
    loginsToday,
    signupsToday,
    totalProperties,
    publishedProperties,
    openEnquiries,
    visitsThisWeek,
    openJobs,
    dailyLogins: logins,
    topProperties: top,
    enquirySources: sources.map((s) => ({ source: s.source, count: s._count._all })).sort((a, b) => b.count - a.count),
    recentActivity: activity
  };
}

// src/services/ai.ts
var SAFE_QUERIES = {
  logins_by_date: {
    description: "Users who logged in on a date",
    run: async ({ date = istDate() }) => {
      const rows = await loginsByDate(date);
      return {
        reply: `${rows.length} patron${rows.length === 1 ? "" : "s"} logged in on ${date}.`,
        columns: ["Name", "Phone", "City", "Login (IST)", "Method"],
        rows: rows.map((r) => ({ Name: r.name, Phone: r.phone, City: r.city, "Login (IST)": formatIstTime(new Date(r.loginAt)), Method: r.method }))
      };
    }
  },
  signups_by_date: {
    description: "New sign-ups on a date",
    run: async ({ date = istDate() }) => {
      const { start, end } = istDayRange(date);
      const users = await prisma.user.findMany({
        where: { role: "USER", createdAt: { gte: start, lt: end } },
        orderBy: { createdAt: "asc" }
      });
      return {
        reply: `${users.length} new sign-up${users.length === 1 ? "" : "s"} on ${date}.`,
        columns: ["Name", "City", "Phone", "Email", "WhatsApp"],
        rows: users.map((u) => ({ Name: u.name, City: u.city, Phone: u.phone, Email: u.email, WhatsApp: u.whatsappConsent }))
      };
    }
  },
  top_properties: {
    description: "Most viewed properties",
    run: async ({ limit = 5 }) => {
      const rows = await topProperties(limit);
      return {
        reply: rows.length ? `Top ${rows.length} properties by views. ${rows[0].title} leads with ${rows[0].views} views.` : "No properties yet.",
        columns: ["Property", "Location", "Views", "Enquiries"],
        rows: rows.map((r) => ({ Property: r.title, Location: r.location, Views: r.views, Enquiries: r.enquiries }))
      };
    }
  },
  pending_visits: {
    description: "Upcoming site visits awaiting confirmation",
    run: async () => {
      const visits = await prisma.siteVisit.findMany({
        where: { status: "PENDING", date: { gte: /* @__PURE__ */ new Date(`${istDate()}T00:00:00Z`) } },
        include: { user: { select: { name: true, phone: true } }, property: { select: { title: true } } },
        orderBy: [{ date: "asc" }, { timeSlot: "asc" }],
        take: 50
      });
      return {
        reply: `${visits.length} site visit${visits.length === 1 ? " is" : "s are"} pending confirmation.`,
        columns: ["Date", "Time", "Patron", "Property", "Chauffeur"],
        rows: visits.map((v) => ({ Date: v.date.toISOString().slice(0, 10), Time: v.timeSlot, Patron: v.user.name, Property: v.property.title, Chauffeur: v.chauffeur }))
      };
    }
  },
  enquiry_pipeline: {
    description: "Enquiries per pipeline stage",
    run: async () => {
      const g = await prisma.enquiry.groupBy({ by: ["stage"], _count: { _all: true } });
      const counts = new Map(g.map((x) => [x.stage, x._count._all]));
      const rows = Object.keys(ENQUIRY_STAGE_LABEL).map((s) => ({ Stage: ENQUIRY_STAGE_LABEL[s], Count: counts.get(s) ?? 0 }));
      const open = rows.filter((r) => r.Stage !== ENQUIRY_STAGE_LABEL.CLOSED).reduce((a, r) => a + r.Count, 0);
      return { reply: `${open} enquiries are open across the pipeline.`, columns: ["Stage", "Count"], rows };
    }
  },
  open_jobs: {
    description: "Open job positions with application counts",
    run: async () => {
      const jobs = await prisma.job.findMany({ where: { open: true }, include: { _count: { select: { applications: true } } }, orderBy: { createdAt: "desc" } });
      return {
        reply: `${jobs.length} open position${jobs.length === 1 ? "" : "s"}.`,
        columns: ["Role", "Department", "Location", "Applications"],
        rows: jobs.map((j) => ({ Role: j.title, Department: DEPARTMENT_LABEL[j.department], Location: j.location, Applications: j._count.applications }))
      };
    }
  },
  kpi_summary: {
    description: "Today's KPI summary",
    run: async () => {
      const s = await getAdminStats();
      const last7 = (await dailyLogins(7)).reduce((a, d) => a + d.count, 0);
      return {
        reply: `Today: ${s.loginsToday} logins, ${s.signupsToday} new sign-ups, ${s.openEnquiries} open enquiries, ${s.visitsThisWeek} visits this week.`,
        columns: ["Metric", "Value"],
        rows: [
          { Metric: "Users logged in today", Value: s.loginsToday },
          { Metric: "New sign-ups today", Value: s.signupsToday },
          { Metric: "Logins (last 7 days, daily unique sum)", Value: last7 },
          { Metric: "Total properties", Value: s.totalProperties },
          { Metric: "Published properties", Value: s.publishedProperties },
          { Metric: "Open enquiries", Value: s.openEnquiries },
          { Metric: "Site visits this week", Value: s.visitsThisWeek },
          { Metric: "Open jobs", Value: s.openJobs }
        ]
      };
    }
  }
};
var SUGGESTIONS = [
  "How many users logged in today?",
  "Top 5 most viewed properties",
  "Pending site visits",
  "Show the enquiry pipeline",
  "Who signed up yesterday?",
  "Open job positions"
];
function extractDate(m) {
  const iso = m.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];
  if (/\byesterday\b/.test(m)) return addDays(istDate(), -1);
  if (/\btoday\b/.test(m)) return istDate();
  return void 0;
}
var MockLlmProvider = class {
  async choose(message) {
    const m = message.toLowerCase();
    const date = extractDate(m);
    const n = m.match(/\btop\s+(\d{1,2})\b/);
    const limit = n ? Math.min(20, Math.max(1, Number(n[1]))) : void 0;
    if (/(visit|showing|site tour)/.test(m)) return { query: "pending_visits", params: {} };
    if (/(property|properties|listing|viewed|popular)/.test(m)) return { query: "top_properties", params: { limit } };
    if (/(sign[\s-]?up|signed up|register|new user|new patron)/.test(m)) return { query: "signups_by_date", params: { date } };
    if (/(log(ged)?[\s-]?in|login|active user|users)/.test(m)) return { query: "logins_by_date", params: { date } };
    if (/(enquir|inquir|lead|pipeline)/.test(m)) return { query: "enquiry_pipeline", params: {} };
    if (/(job|career|hiring|position|role|applica)/.test(m)) return { query: "open_jobs", params: {} };
    if (/(kpi|summary|overview|brief|dashboard|stats)/.test(m)) return { query: "kpi_summary", params: {} };
    return null;
  }
};
function getLlmProvider() {
  switch (env.LLM_PROVIDER) {
    case "mock":
      return new MockLlmProvider();
  }
}
async function answer(message, provider = getLlmProvider()) {
  const choice = await provider.choose(message);
  if (!choice || !AI_QUERY_NAMES.includes(choice.query)) {
    return {
      reply: "I can answer questions about logins, sign-ups, top properties, site visits, the enquiry pipeline, open jobs and KPIs. Try one of the suggestions below.",
      query: null,
      columns: [],
      rows: [],
      suggestions: SUGGESTIONS
    };
  }
  const params = {
    date: choice.params.date && /^\d{4}-\d{2}-\d{2}$/.test(choice.params.date) ? choice.params.date : void 0,
    limit: choice.params.limit ? Math.min(20, Math.max(1, Math.floor(choice.params.limit))) : void 0
  };
  const r = await SAFE_QUERIES[choice.query].run(params);
  return { ...r, query: choice.query, suggestions: SUGGESTIONS.slice(0, 4) };
}
var SAFE_QUERY_DESCRIPTIONS = Object.fromEntries(Object.entries(SAFE_QUERIES).map(([k, v]) => [k, v.description]));

// src/routes/admin.ts
var adminRouter = Router4();
adminRouter.use(requireAuth, requireAdmin);
var idParam = (v) => z3.string().min(1).max(64).parse(v);
adminRouter.get(
  "/stats",
  ah(async (_req, res) => {
    res.json(await getAdminStats());
  })
);
async function uniqueSlug(title, excludeId) {
  const base = slugify(title) || "property";
  let slug = base;
  for (let i = 2; ; i++) {
    const clash = await prisma.property.findFirst({ where: { slug, ...excludeId ? { NOT: { id: excludeId } } : {} }, select: { id: true } });
    if (!clash) return slug;
    slug = `${base}-${i}`;
  }
}
adminRouter.get(
  "/properties",
  ah(async (req, res) => {
    const f = parse(propertyFilterSchema.extend({ published: z3.enum(["true", "false"]).optional() }), req.query);
    const where = buildPropertyWhere(f, f.published ? { published: f.published === "true" } : {});
    const [items, total] = await Promise.all([
      prisma.property.findMany({ where, include: imagesInclude, orderBy: { updatedAt: "desc" }, skip: (f.page - 1) * f.pageSize, take: f.pageSize }),
      prisma.property.count({ where })
    ]);
    res.json({ items: items.map((p) => toProperty(p)), total, page: f.page, pageSize: f.pageSize });
  })
);
adminRouter.get(
  "/properties/:id",
  ah(async (req, res) => {
    const p = await prisma.property.findUnique({ where: { id: idParam(req.params.id) }, include: imagesInclude });
    if (!p) throw notFound("Property not found");
    res.json(toProperty(p));
  })
);
adminRouter.post(
  "/properties",
  ah(async (req, res) => {
    const { imageUrls, ...data } = parse(propertyInputSchema, req.body);
    const p = await prisma.property.create({
      data: { ...data, slug: await uniqueSlug(data.title), images: { create: imageUrls.map((url, i) => ({ url, sortOrder: i })) } },
      include: imagesInclude
    });
    res.status(201).json(toProperty(p));
  })
);
adminRouter.put(
  "/properties/:id",
  ah(async (req, res) => {
    const id = idParam(req.params.id);
    const { imageUrls, ...data } = parse(propertyInputSchema, req.body);
    const existing = await prisma.property.findUnique({ where: { id }, include: imagesInclude });
    if (!existing) throw notFound("Property not found");
    const p = await prisma.$transaction(async (tx) => {
      await tx.propertyImage.deleteMany({ where: { propertyId: id } });
      return tx.property.update({
        where: { id },
        data: {
          ...data,
          slug: existing.title === data.title ? existing.slug : await uniqueSlug(data.title, id),
          images: { create: imageUrls.map((url, i) => ({ url, sortOrder: i })) }
        },
        include: imagesInclude
      });
    });
    res.json(toProperty(p));
  })
);
adminRouter.patch(
  "/properties/:id/publish",
  ah(async (req, res) => {
    const id = idParam(req.params.id);
    const { published } = parse(publishToggleSchema, req.body);
    const exists = await prisma.property.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw notFound("Property not found");
    const p = await prisma.property.update({ where: { id }, data: { published }, include: imagesInclude });
    res.json(toProperty(p));
  })
);
adminRouter.delete(
  "/properties/:id",
  ah(async (req, res) => {
    const id = idParam(req.params.id);
    const r = await prisma.property.deleteMany({ where: { id } });
    if (!r.count) throw notFound("Property not found");
    res.json({ ok: true });
  })
);
adminRouter.post(
  "/properties/:id/images",
  imageUpload.array("images", 10),
  ah(async (req, res) => {
    const id = idParam(req.params.id);
    const files = req.files ?? [];
    const p = await prisma.property.findUnique({ where: { id }, include: imagesInclude });
    if (!p) {
      await Promise.all(files.map((f) => fs3.promises.unlink(f.path).catch(() => void 0)));
      throw notFound("Property not found");
    }
    if (!files.length) throw badRequest("No images uploaded (JPG, PNG or WEBP, max 5 MB each)");
    const start = p.images.length;
    await prisma.propertyImage.createMany({
      data: files.map((f, i) => ({ propertyId: id, url: `${env.PUBLIC_API_URL}/media/property-images/${f.filename}`, sortOrder: start + i }))
    });
    const updated = await prisma.property.findUniqueOrThrow({ where: { id }, include: imagesInclude });
    res.status(201).json(toProperty(updated));
  })
);
adminRouter.get(
  "/users",
  ah(async (req, res) => {
    const q = z3.string().trim().max(80).optional().parse(req.query.q);
    const users = await prisma.user.findMany({
      where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }, { city: { contains: q, mode: "insensitive" } }] } : {},
      include: { loginEvents: { orderBy: { createdAt: "desc" }, take: 1 }, _count: { select: { loginEvents: true } } },
      orderBy: { createdAt: "desc" },
      take: 500
    });
    res.json(users.map((u) => ({ ...toPublicUser(u), lastLoginAt: u.loginEvents[0]?.createdAt.toISOString() ?? null, loginCount: u._count.loginEvents })));
  })
);
adminRouter.get(
  "/users/logins",
  ah(async (req, res) => {
    const { date } = parse(usersByDateQuerySchema, req.query);
    res.json(await loginsByDate(date));
  })
);
adminRouter.get(
  "/users/logins/export.csv",
  ah(async (req, res) => {
    const { date } = parse(usersByDateQuerySchema, req.query);
    const csv = loginsCsv(await loginsByDate(date));
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="aurelia-logins-${date}.csv"`);
    res.send(csv);
  })
);
adminRouter.get(
  "/users/logins/export.pdf",
  ah(async (req, res) => {
    const { date } = parse(usersByDateQuerySchema, req.query);
    const pdf = await loginsPdf(date, await loginsByDate(date));
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="aurelia-logins-${date}.pdf"`);
    res.send(pdf);
  })
);
adminRouter.get(
  "/enquiries",
  ah(async (_req, res) => {
    const rows = await prisma.enquiry.findMany({
      include: { property: { select: { id: true, title: true, location: true } }, user: { select: { id: true, name: true, phone: true, email: true, city: true } } },
      orderBy: { createdAt: "desc" },
      take: 500
    });
    res.json(rows);
  })
);
adminRouter.patch(
  "/enquiries/:id",
  ah(async (req, res) => {
    const id = idParam(req.params.id);
    const body = parse(enquiryStageUpdateSchema, req.body);
    const exists = await prisma.enquiry.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw notFound("Enquiry not found");
    const row = await prisma.enquiry.update({
      where: { id },
      data: { stage: body.stage, ...body.assignedTo !== void 0 ? { assignedTo: body.assignedTo || null } : {} },
      include: { property: { select: { id: true, title: true, location: true } } }
    });
    res.json(row);
  })
);
adminRouter.get(
  "/site-visits",
  ah(async (_req, res) => {
    const rows = await prisma.siteVisit.findMany({
      include: { property: { select: { id: true, title: true, location: true } }, user: { select: { id: true, name: true, phone: true, email: true } } },
      orderBy: [{ date: "desc" }, { timeSlot: "asc" }],
      take: 500
    });
    res.json(rows.map((v) => ({ ...v, date: v.date.toISOString().slice(0, 10) })));
  })
);
adminRouter.patch(
  "/site-visits/:id",
  ah(async (req, res) => {
    const id = idParam(req.params.id);
    const { status } = parse(visitStatusUpdateSchema, req.body);
    const existing = await prisma.siteVisit.findUnique({ where: { id }, include: { user: true, property: true } });
    if (!existing) throw notFound("Site visit not found");
    const v = await prisma.siteVisit.update({ where: { id }, data: { status } });
    if (status === "CONFIRMED") {
      await notifyWhatsApp(existing.user, "site_visit_confirmed", {
        name: existing.user.name,
        property: existing.property.title,
        date: existing.date.toISOString().slice(0, 10),
        time: existing.timeSlot
      });
    }
    res.json({ ...v, date: v.date.toISOString().slice(0, 10) });
  })
);
adminRouter.get(
  "/jobs",
  ah(async (_req, res) => {
    const jobs = await prisma.job.findMany({ include: { _count: { select: { applications: true } } }, orderBy: { createdAt: "desc" } });
    res.json(jobs.map(({ _count, ...j }) => ({ ...j, applicationCount: _count.applications })));
  })
);
adminRouter.post(
  "/jobs",
  ah(async (req, res) => {
    const job2 = await prisma.job.create({ data: parse(jobInputSchema, req.body) });
    res.status(201).json(job2);
  })
);
adminRouter.put(
  "/jobs/:id",
  ah(async (req, res) => {
    const id = idParam(req.params.id);
    const data = parse(jobInputSchema, req.body);
    const exists = await prisma.job.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw notFound("Job not found");
    res.json(await prisma.job.update({ where: { id }, data }));
  })
);
adminRouter.patch(
  "/jobs/:id/status",
  ah(async (req, res) => {
    const id = idParam(req.params.id);
    const { open } = parse(jobStatusSchema, req.body);
    const exists = await prisma.job.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw notFound("Job not found");
    res.json(await prisma.job.update({ where: { id }, data: { open } }));
  })
);
adminRouter.get(
  "/applications",
  ah(async (req, res) => {
    const jobId = z3.string().max(64).optional().parse(req.query.jobId);
    const rows = await prisma.jobApplication.findMany({
      where: jobId ? { jobId } : {},
      include: { job: { select: { id: true, title: true, location: true } } },
      orderBy: { createdAt: "desc" }
    });
    res.json(rows.map(({ resumePath: _p, resumeMime: _m, ...r }) => (void _p, void _m, r)));
  })
);
adminRouter.patch(
  "/applications/:id",
  ah(async (req, res) => {
    const id = idParam(req.params.id);
    const { status } = parse(applicationStatusUpdateSchema, req.body);
    const exists = await prisma.jobApplication.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw notFound("Application not found");
    const { resumePath: _p, resumeMime: _m, ...r } = await prisma.jobApplication.update({ where: { id }, data: { status } });
    void _p;
    void _m;
    res.json(r);
  })
);
adminRouter.get(
  "/applications/:id/resume",
  ah(async (req, res) => {
    const a = await prisma.jobApplication.findUnique({ where: { id: idParam(req.params.id) } });
    if (!a) throw notFound("Application not found");
    const file = path2.join(resumeDir, path2.basename(a.resumePath));
    if (!fs3.existsSync(file)) throw notFound("Resume file missing on server");
    res.setHeader("Content-Type", a.resumeMime);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.download(file, a.resumeOriginalName.replace(/[^\w.\- ]/g, "_"));
  })
);
adminRouter.post(
  "/ai/chat",
  ah(async (req, res) => {
    const { message } = parse(aiChatSchema, req.body);
    res.json(await answer(message));
  })
);

// src/app.ts
function createApp() {
  const app2 = express();
  app2.disable("x-powered-by");
  app2.set("trust proxy", 1);
  app2.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app2.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || corsOrigins.includes(origin)),
      credentials: false
    })
  );
  app2.use(express.json({ limit: "200kb" }));
  const isTest = env.NODE_ENV === "test";
  app2.use("/api", rateLimit({ windowMs: 6e4, limit: 300, standardHeaders: "draft-7", legacyHeaders: false, skip: () => isTest }));
  app2.use("/api/auth/otp", rateLimit({ windowMs: 10 * 6e4, limit: 20, standardHeaders: "draft-7", legacyHeaders: false, skip: () => isTest }));
  app2.use("/media/property-images", express.static(imageDir, { fallthrough: false, index: false, maxAge: "7d" }));
  app2.get("/api/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: "ok", db: "ok", time: (/* @__PURE__ */ new Date()).toISOString() });
    } catch {
      res.status(503).json({ status: "degraded", db: "down" });
    }
  });
  app2.use("/api/auth", authRouter);
  app2.use("/api/jobs", jobsRouter);
  app2.use("/api/admin", adminRouter);
  app2.use("/api", publicRouter);
  app2.use((_req, _res, next) => next(notFound("Route not found")));
  app2.use(errorHandler);
  return app2;
}

// src/services/daily-report.ts
import fs4 from "fs";
import path3 from "path";
import cron from "node-cron";
async function runDailyReport(date = istDate()) {
  const rows = await loginsByDate(date);
  const pdfFile = path3.join(reportDir, `logins-${date}.pdf`);
  const csvFile = path3.join(reportDir, `logins-${date}.csv`);
  await fs4.promises.writeFile(pdfFile, await loginsPdf(date, rows));
  await fs4.promises.writeFile(csvFile, loginsCsv(rows));
  const admins = await prisma.user.findMany({ where: { role: "ADMIN" } });
  for (const a of admins) {
    if (a.phone && a.whatsappConsent) {
      await getWhatsAppProvider().send({ to: a.phone, template: "daily_login_report", params: { date, count: String(rows.length) } });
    }
  }
  console.log(`[daily-report] ${date}: ${rows.length} logins -> ${path3.basename(pdfFile)}, ${path3.basename(csvFile)}`);
  return { date, count: rows.length, pdfFile, csvFile };
}
function startDailyReportJob() {
  const task = cron.schedule(
    env.DAILY_REPORT_CRON,
    () => {
      runDailyReport().catch((e) => console.error("[daily-report] failed", e));
    },
    { timezone: env.DAILY_REPORT_TZ }
  );
  console.log(`[daily-report] scheduled "${env.DAILY_REPORT_CRON}" (${env.DAILY_REPORT_TZ})`);
  return task;
}

// src/server.ts
var app = createApp();
var server = app.listen(env.PORT, () => {
  console.log(`[api] listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  console.log(`[api] providers: OTP=${env.OTP_PROVIDER} WhatsApp=${env.WHATSAPP_PROVIDER} LLM=${env.LLM_PROVIDER}`);
});
var job = startDailyReportJob();
async function shutdown(signal) {
  console.log(`[api] ${signal} received, shutting down`);
  await job.stop();
  server.close(() => {
    prisma.$disconnect().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 1e4).unref();
}
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
//# sourceMappingURL=server.js.map