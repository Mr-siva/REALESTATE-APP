import fs from 'node:fs';
import { Router } from 'express';
import { jobApplicationSchema } from '@srinivasa/shared';
import { prisma } from '../db';
import { ah, badRequest, notFound, parse } from '../lib/http';
import { resumeUpload } from '../lib/uploads';

export const jobsRouter = Router();

jobsRouter.get(
  '/',
  ah(async (_req, res) => {
    const jobs = await prisma.job.findMany({ where: { open: true }, orderBy: { createdAt: 'desc' } });
    res.json(jobs);
  }),
);

jobsRouter.get(
  '/:id',
  ah(async (req, res) => {
    const job = await prisma.job.findFirst({ where: { id: String(req.params.id), open: true } });
    if (!job) throw notFound('Job not found or closed');
    res.json(job);
  }),
);

jobsRouter.post(
  '/:id/apply',
  resumeUpload.single('resume'),
  ah(async (req, res) => {
    const cleanup = () => req.file && fs.promises.unlink(req.file.path).catch(() => undefined);
    try {
      const job = await prisma.job.findFirst({ where: { id: String(req.params.id), open: true } });
      if (!job) throw notFound('Job not found or closed');
      if (!req.file) throw badRequest('Resume file is required (PDF, DOC or DOCX, max 5 MB)');
      const body = parse(jobApplicationSchema, req.body);
      const app = await prisma.jobApplication.create({
        data: {
          jobId: job.id,
          fullName: body.fullName,
          email: body.email,
          phone: body.phone,
          portfolioUrl: body.portfolioUrl || null,
          coverNote: body.coverNote || null,
          resumePath: req.file.filename,
          resumeOriginalName: req.file.originalname.slice(0, 200),
          resumeMime: req.file.mimetype,
        },
      });
      res.status(201).json({ id: app.id });
    } catch (e) {
      await cleanup();
      throw e;
    }
  }),
);
