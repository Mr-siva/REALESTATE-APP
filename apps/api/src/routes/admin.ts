import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import {
  aiChatSchema,
  applicationStatusUpdateSchema,
  enquiryStageUpdateSchema,
  jobInputSchema,
  jobStatusSchema,
  propertyFilterSchema,
  propertyInputSchema,
  publishToggleSchema,
  slugify,
  usersByDateQuerySchema,
  visitStatusUpdateSchema,
} from '@srinivasa/shared';
import { prisma } from '../db';
import { env } from '../env';
import { ah, badRequest, notFound, parse } from '../lib/http';
import { requireAdmin, requireAuth, toPublicUser } from '../lib/auth';
import { imageUpload, resumeDir } from '../lib/uploads';
import { buildPropertyWhere, imagesInclude, toProperty } from '../services/properties';
import { loginsByDate, loginsCsv, loginsPdf } from '../services/reports';
import { getAdminStats } from '../services/stats';
import { answer } from '../services/ai';
import { notifyWhatsApp } from '../providers';

export const adminRouter = Router();
// Every admin route: valid token AND role=ADMIN (checked against the database).
adminRouter.use(requireAuth, requireAdmin);

const idParam = (v: unknown) => z.string().min(1).max(64).parse(v);

adminRouter.get(
  '/stats',
  ah(async (_req, res) => {
    res.json(await getAdminStats());
  }),
);

// ---------------- Properties ----------------
async function uniqueSlug(title: string, excludeId?: string): Promise<string> {
  const base = slugify(title) || 'property';
  let slug = base;
  for (let i = 2; ; i++) {
    const clash = await prisma.property.findFirst({ where: { slug, ...(excludeId ? { NOT: { id: excludeId } } : {}) }, select: { id: true } });
    if (!clash) return slug;
    slug = `${base}-${i}`;
  }
}

adminRouter.get(
  '/properties',
  ah(async (req, res) => {
    const f = parse(propertyFilterSchema.extend({ published: z.enum(['true', 'false']).optional() }), req.query);
    const where = buildPropertyWhere(f, f.published ? { published: f.published === 'true' } : {});
    const [items, total] = await Promise.all([
      prisma.property.findMany({ where, include: imagesInclude, orderBy: { updatedAt: 'desc' }, skip: (f.page - 1) * f.pageSize, take: f.pageSize }),
      prisma.property.count({ where }),
    ]);
    res.json({ items: items.map((p) => toProperty(p)), total, page: f.page, pageSize: f.pageSize });
  }),
);

adminRouter.get(
  '/properties/:id',
  ah(async (req, res) => {
    const p = await prisma.property.findUnique({ where: { id: idParam(req.params.id) }, include: imagesInclude });
    if (!p) throw notFound('Property not found');
    res.json(toProperty(p));
  }),
);

adminRouter.post(
  '/properties',
  ah(async (req, res) => {
    const { imageUrls, ...data } = parse(propertyInputSchema, req.body);
    const p = await prisma.property.create({
      data: { ...data, slug: await uniqueSlug(data.title), images: { create: imageUrls.map((url, i) => ({ url, sortOrder: i })) } },
      include: imagesInclude,
    });
    res.status(201).json(toProperty(p));
  }),
);

adminRouter.put(
  '/properties/:id',
  ah(async (req, res) => {
    const id = idParam(req.params.id);
    const { imageUrls, ...data } = parse(propertyInputSchema, req.body);
    const existing = await prisma.property.findUnique({ where: { id }, include: imagesInclude });
    if (!existing) throw notFound('Property not found');
    const p = await prisma.$transaction(async (tx) => {
      await tx.propertyImage.deleteMany({ where: { propertyId: id } });
      return tx.property.update({
        where: { id },
        data: {
          ...data,
          slug: existing.title === data.title ? existing.slug : await uniqueSlug(data.title, id),
          images: { create: imageUrls.map((url, i) => ({ url, sortOrder: i })) },
        },
        include: imagesInclude,
      });
    });
    res.json(toProperty(p));
  }),
);

adminRouter.patch(
  '/properties/:id/publish',
  ah(async (req, res) => {
    const id = idParam(req.params.id);
    const { published } = parse(publishToggleSchema, req.body);
    const exists = await prisma.property.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw notFound('Property not found');
    const p = await prisma.property.update({ where: { id }, data: { published }, include: imagesInclude });
    res.json(toProperty(p));
  }),
);

adminRouter.delete(
  '/properties/:id',
  ah(async (req, res) => {
    const id = idParam(req.params.id);
    const r = await prisma.property.deleteMany({ where: { id } });
    if (!r.count) throw notFound('Property not found');
    res.json({ ok: true });
  }),
);

adminRouter.post(
  '/properties/:id/images',
  imageUpload.array('images', 10),
  ah(async (req, res) => {
    const id = idParam(req.params.id);
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    const p = await prisma.property.findUnique({ where: { id }, include: imagesInclude });
    if (!p) {
      await Promise.all(files.map((f) => fs.promises.unlink(f.path).catch(() => undefined)));
      throw notFound('Property not found');
    }
    if (!files.length) throw badRequest('No images uploaded (JPG, PNG or WEBP, max 5 MB each)');
    const start = p.images.length;
    await prisma.propertyImage.createMany({
      data: files.map((f, i) => ({ propertyId: id, url: `${env.PUBLIC_API_URL}/media/property-images/${f.filename}`, sortOrder: start + i })),
    });
    const updated = await prisma.property.findUniqueOrThrow({ where: { id }, include: imagesInclude });
    res.status(201).json(toProperty(updated));
  }),
);

// ---------------- Users ----------------
adminRouter.get(
  '/users',
  ah(async (req, res) => {
    const q = z.string().trim().max(80).optional().parse(req.query.q);
    const users = await prisma.user.findMany({
      where: q
        ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }, { phone: { contains: q } }, { city: { contains: q, mode: 'insensitive' } }] }
        : {},
      include: { loginEvents: { orderBy: { createdAt: 'desc' }, take: 1 }, _count: { select: { loginEvents: true } } },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    res.json(users.map((u) => ({ ...toPublicUser(u), lastLoginAt: u.loginEvents[0]?.createdAt.toISOString() ?? null, loginCount: u._count.loginEvents })));
  }),
);

adminRouter.get(
  '/users/logins',
  ah(async (req, res) => {
    const { date } = parse(usersByDateQuerySchema, req.query);
    res.json(await loginsByDate(date));
  }),
);

adminRouter.get(
  '/users/logins/export.csv',
  ah(async (req, res) => {
    const { date } = parse(usersByDateQuerySchema, req.query);
    const csv = loginsCsv(await loginsByDate(date));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="srinivasa-logins-${date}.csv"`);
    res.send(csv);
  }),
);

adminRouter.get(
  '/users/logins/export.pdf',
  ah(async (req, res) => {
    const { date } = parse(usersByDateQuerySchema, req.query);
    const pdf = await loginsPdf(date, await loginsByDate(date));
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="srinivasa-logins-${date}.pdf"`);
    res.send(pdf);
  }),
);

// ---------------- Enquiries & site visits ----------------
adminRouter.get(
  '/enquiries',
  ah(async (_req, res) => {
    const rows = await prisma.enquiry.findMany({
      include: { property: { select: { id: true, title: true, location: true } }, user: { select: { id: true, name: true, phone: true, email: true, city: true } } },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    res.json(rows);
  }),
);

adminRouter.patch(
  '/enquiries/:id',
  ah(async (req, res) => {
    const id = idParam(req.params.id);
    const body = parse(enquiryStageUpdateSchema, req.body);
    const exists = await prisma.enquiry.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw notFound('Enquiry not found');
    const row = await prisma.enquiry.update({
      where: { id },
      data: { stage: body.stage, ...(body.assignedTo !== undefined ? { assignedTo: body.assignedTo || null } : {}) },
      include: { property: { select: { id: true, title: true, location: true } } },
    });
    res.json(row);
  }),
);

adminRouter.get(
  '/site-visits',
  ah(async (_req, res) => {
    const rows = await prisma.siteVisit.findMany({
      include: { property: { select: { id: true, title: true, location: true } }, user: { select: { id: true, name: true, phone: true, email: true } } },
      orderBy: [{ date: 'desc' }, { timeSlot: 'asc' }],
      take: 500,
    });
    res.json(rows.map((v) => ({ ...v, date: v.date.toISOString().slice(0, 10) })));
  }),
);

adminRouter.patch(
  '/site-visits/:id',
  ah(async (req, res) => {
    const id = idParam(req.params.id);
    const { status } = parse(visitStatusUpdateSchema, req.body);
    const existing = await prisma.siteVisit.findUnique({ where: { id }, include: { user: true, property: true } });
    if (!existing) throw notFound('Site visit not found');
    const v = await prisma.siteVisit.update({ where: { id }, data: { status } });
    if (status === 'CONFIRMED') {
      await notifyWhatsApp(existing.user, 'site_visit_confirmed', {
        name: existing.user.name,
        property: existing.property.title,
        date: existing.date.toISOString().slice(0, 10),
        time: existing.timeSlot,
      });
    }
    res.json({ ...v, date: v.date.toISOString().slice(0, 10) });
  }),
);

// ---------------- Careers ----------------
adminRouter.get(
  '/jobs',
  ah(async (_req, res) => {
    const jobs = await prisma.job.findMany({ include: { _count: { select: { applications: true } } }, orderBy: { createdAt: 'desc' } });
    res.json(jobs.map(({ _count, ...j }) => ({ ...j, applicationCount: _count.applications })));
  }),
);

adminRouter.post(
  '/jobs',
  ah(async (req, res) => {
    const job = await prisma.job.create({ data: parse(jobInputSchema, req.body) });
    res.status(201).json(job);
  }),
);

adminRouter.put(
  '/jobs/:id',
  ah(async (req, res) => {
    const id = idParam(req.params.id);
    const data = parse(jobInputSchema, req.body);
    const exists = await prisma.job.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw notFound('Job not found');
    res.json(await prisma.job.update({ where: { id }, data }));
  }),
);

adminRouter.patch(
  '/jobs/:id/status',
  ah(async (req, res) => {
    const id = idParam(req.params.id);
    const { open } = parse(jobStatusSchema, req.body);
    const exists = await prisma.job.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw notFound('Job not found');
    res.json(await prisma.job.update({ where: { id }, data: { open } }));
  }),
);

adminRouter.get(
  '/applications',
  ah(async (req, res) => {
    const jobId = z.string().max(64).optional().parse(req.query.jobId);
    const rows = await prisma.jobApplication.findMany({
      where: jobId ? { jobId } : {},
      include: { job: { select: { id: true, title: true, location: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(rows.map(({ resumePath: _p, resumeMime: _m, ...r }) => (void _p, void _m, r)));
  }),
);

adminRouter.patch(
  '/applications/:id',
  ah(async (req, res) => {
    const id = idParam(req.params.id);
    const { status } = parse(applicationStatusUpdateSchema, req.body);
    const exists = await prisma.jobApplication.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw notFound('Application not found');
    const { resumePath: _p, resumeMime: _m, ...r } = await prisma.jobApplication.update({ where: { id }, data: { status } });
    void _p;
    void _m;
    res.json(r);
  }),
);

adminRouter.get(
  '/applications/:id/resume',
  ah(async (req, res) => {
    const a = await prisma.jobApplication.findUnique({ where: { id: idParam(req.params.id) } });
    if (!a) throw notFound('Application not found');
    // Stored names are server-generated; still guard against path traversal.
    const file = path.join(resumeDir, path.basename(a.resumePath));
    if (!fs.existsSync(file)) throw notFound('Resume file missing on server');
    res.setHeader('Content-Type', a.resumeMime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.download(file, a.resumeOriginalName.replace(/[^\w.\- ]/g, '_'));
  }),
);

// ---------------- AI assistant ----------------
adminRouter.post(
  '/ai/chat',
  ah(async (req, res) => {
    const { message } = parse(aiChatSchema, req.body);
    res.json(await answer(message));
  }),
);
