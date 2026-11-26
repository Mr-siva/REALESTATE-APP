import { Router } from 'express';
import { contactSchema, enquirySchema, propertyFilterSchema, siteVisitSchema } from '@srinivasa/shared';
import { prisma } from '../db';
import { ah, badRequest, notFound, parse } from '../lib/http';
import { requireAuth } from '../lib/auth';
import { istDate } from '../lib/dates';
import { buildPropertyWhere, imagesInclude, toProperty, toPublicProperty } from '../services/properties';
import { notifyWhatsApp } from '../providers';

export const publicRouter = Router();

// ---------- Properties ----------
publicRouter.get(
  '/properties/public',
  ah(async (req, res) => {
    const f = parse(propertyFilterSchema, req.query);
    const where = buildPropertyWhere(f, { published: true });
    const [items, total] = await Promise.all([
      prisma.property.findMany({
        where,
        include: imagesInclude,
        orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
      }),
      prisma.property.count({ where }),
    ]);
    res.json({ items: items.map(toPublicProperty), total, page: f.page, pageSize: f.pageSize });
  }),
);

publicRouter.get(
  '/properties/locations',
  ah(async (_req, res) => {
    const rows = await prisma.property.findMany({ where: { published: true }, select: { location: true }, distinct: ['location'], orderBy: { location: 'asc' } });
    res.json(rows.map((r) => r.location));
  }),
);

publicRouter.get(
  '/properties',
  requireAuth,
  ah(async (req, res) => {
    const f = parse(propertyFilterSchema, req.query);
    const where = buildPropertyWhere(f, { published: true });
    const [items, total, shortlist] = await Promise.all([
      prisma.property.findMany({
        where,
        include: imagesInclude,
        orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
      }),
      prisma.property.count({ where }),
      prisma.shortlist.findMany({ where: { userId: req.user!.id }, select: { propertyId: true } }),
    ]);
    const saved = new Set(shortlist.map((s) => s.propertyId));
    res.json({ items: items.map((p) => toProperty(p, saved.has(p.id))), total, page: f.page, pageSize: f.pageSize });
  }),
);

publicRouter.get(
  '/properties/:id',
  requireAuth,
  ah(async (req, res) => {
    const id = String(req.params.id);
    const p = await prisma.property.findFirst({ where: { OR: [{ id }, { slug: id }], published: true }, include: imagesInclude });
    if (!p) throw notFound('Property not found');
    await prisma.property.update({ where: { id: p.id }, data: { viewCount: { increment: 1 } } });
    const saved = await prisma.shortlist.findUnique({ where: { userId_propertyId: { userId: req.user!.id, propertyId: p.id } } });
    res.json(toProperty({ ...p, viewCount: p.viewCount + 1 }, !!saved));
  }),
);

// ---------- Shortlist ----------
publicRouter.get(
  '/shortlist',
  requireAuth,
  ah(async (req, res) => {
    const rows = await prisma.shortlist.findMany({
      where: { userId: req.user!.id, property: { published: true } },
      include: { property: { include: imagesInclude } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(rows.map((r) => toProperty(r.property, true)));
  }),
);

publicRouter.post(
  '/shortlist/:propertyId',
  requireAuth,
  ah(async (req, res) => {
    const propertyId = String(req.params.propertyId);
    const p = await prisma.property.findFirst({ where: { id: propertyId, published: true }, select: { id: true } });
    if (!p) throw notFound('Property not found');
    await prisma.shortlist.upsert({
      where: { userId_propertyId: { userId: req.user!.id, propertyId } },
      create: { userId: req.user!.id, propertyId },
      update: {},
    });
    res.status(201).json({ ok: true });
  }),
);

publicRouter.delete(
  '/shortlist/:propertyId',
  requireAuth,
  ah(async (req, res) => {
    await prisma.shortlist.deleteMany({ where: { userId: req.user!.id, propertyId: String(req.params.propertyId) } });
    res.json({ ok: true });
  }),
);

// ---------- Enquiries ----------
publicRouter.post(
  '/enquiries',
  requireAuth,
  ah(async (req, res) => {
    const body = parse(enquirySchema, req.body);
    const [user, property] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } }),
      prisma.property.findFirst({ where: { id: body.propertyId, published: true } }),
    ]);
    if (!property) throw notFound('Property not found');
    const enquiry = await prisma.enquiry.create({
      data: {
        userId: user.id,
        propertyId: property.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        message: body.message,
        source: 'PROPERTY_PAGE',
        intentScore: 70,
      },
      include: { property: { select: { id: true, title: true, location: true } } },
    });
    await notifyWhatsApp(user, 'enquiry_received', { name: user.name, property: property.title });
    res.status(201).json(enquiry);
  }),
);

publicRouter.get(
  '/enquiries/mine',
  requireAuth,
  ah(async (req, res) => {
    const rows = await prisma.enquiry.findMany({
      where: { userId: req.user!.id },
      include: { property: { select: { id: true, title: true, location: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(rows);
  }),
);

/** Public contact form on the home page (no login). */
publicRouter.post(
  '/contact',
  ah(async (req, res) => {
    const body = parse(contactSchema, req.body);
    await prisma.enquiry.create({
      data: { name: body.name, phone: body.phone, email: body.email || null, message: body.message, source: 'CONTACT_FORM', intentScore: 40 },
    });
    res.status(201).json({ ok: true });
  }),
);

// ---------- Site visits ----------
publicRouter.post(
  '/site-visits',
  requireAuth,
  ah(async (req, res) => {
    const body = parse(siteVisitSchema, req.body);
    if (body.date < istDate()) throw badRequest('Visit date cannot be in the past');
    const [user, property] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } }),
      prisma.property.findFirst({ where: { id: body.propertyId, published: true } }),
    ]);
    if (!property) throw notFound('Property not found');
    const visit = await prisma.siteVisit.create({
      data: {
        userId: user.id,
        propertyId: property.id,
        date: new Date(`${body.date}T00:00:00Z`),
        timeSlot: body.timeSlot,
        chauffeur: body.chauffeur,
        notes: body.notes || null,
      },
      include: { property: { select: { id: true, title: true, location: true } } },
    });
    // Keep the sales pipeline in sync: a booked visit is a lead at the SITE_VISIT stage.
    await prisma.enquiry.create({
      data: {
        userId: user.id,
        propertyId: property.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        message: `Site visit requested for ${body.date} at ${body.timeSlot}${body.chauffeur ? ' (chauffeur requested)' : ''}`,
        source: 'SITE_VISIT',
        stage: 'SITE_VISIT',
        intentScore: 85,
      },
    });
    await notifyWhatsApp(user, 'site_visit_requested', { name: user.name, property: property.title, date: body.date, time: body.timeSlot });
    res.status(201).json({ ...visit, date: body.date });
  }),
);

publicRouter.get(
  '/site-visits/mine',
  requireAuth,
  ah(async (req, res) => {
    const rows = await prisma.siteVisit.findMany({
      where: { userId: req.user!.id },
      include: { property: { select: { id: true, title: true, location: true } } },
      orderBy: { date: 'desc' },
    });
    res.json(rows.map((v) => ({ ...v, date: v.date.toISOString().slice(0, 10) })));
  }),
);
