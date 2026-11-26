import type { AdminStats } from '@srinivasa/shared';
import { prisma } from '../db';
import { addDays, istDate, istDayRange } from '../lib/dates';

export async function countLoginsOn(date: string): Promise<number> {
  const { start, end } = istDayRange(date);
  const rows = await prisma.loginEvent.findMany({ where: { createdAt: { gte: start, lt: end } }, distinct: ['userId'], select: { userId: true } });
  return rows.length;
}

export async function dailyLogins(days: number): Promise<{ date: string; count: number }[]> {
  const today = istDate();
  const from = istDayRange(addDays(today, -(days - 1))).start;
  // Parameterised raw SQL (tagged template) — no user input is interpolated.
  const rows = await prisma.$queryRaw<{ d: string; c: bigint }[]>`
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

export async function topProperties(limit: number) {
  const props = await prisma.property.findMany({
    orderBy: { viewCount: 'desc' },
    take: limit,
    select: { id: true, title: true, location: true, viewCount: true, _count: { select: { enquiries: true } } },
  });
  return props.map((p) => ({ id: p.id, title: p.title, location: p.location, views: p.viewCount, enquiries: p._count.enquiries }));
}

export async function getAdminStats(): Promise<AdminStats> {
  const today = istDate();
  const { start, end } = istDayRange(today);
  const weekEnd = new Date(`${addDays(today, 7)}T00:00:00Z`);
  const weekStart = new Date(`${today}T00:00:00Z`);

  const [loginsToday, signupsToday, totalProperties, publishedProperties, openEnquiries, visitsThisWeek, openJobs, logins, top, sources, recentEnq, recentVisits, recentApps, recentUsers] =
    await Promise.all([
      countLoginsOn(today),
      prisma.user.count({ where: { createdAt: { gte: start, lt: end }, role: 'USER' } }),
      prisma.property.count(),
      prisma.property.count({ where: { published: true } }),
      prisma.enquiry.count({ where: { stage: { not: 'CLOSED' } } }),
      prisma.siteVisit.count({ where: { date: { gte: weekStart, lt: weekEnd }, status: { in: ['PENDING', 'CONFIRMED'] } } }),
      prisma.job.count({ where: { open: true } }),
      dailyLogins(30),
      topProperties(6),
      prisma.enquiry.groupBy({ by: ['source'], _count: { _all: true } }),
      prisma.enquiry.findMany({ take: 4, orderBy: { createdAt: 'desc' }, include: { property: { select: { title: true } } } }),
      prisma.siteVisit.findMany({ take: 4, orderBy: { createdAt: 'desc' }, include: { property: { select: { title: true } }, user: { select: { name: true } } } }),
      prisma.jobApplication.findMany({ take: 3, orderBy: { createdAt: 'desc' }, include: { job: { select: { title: true, location: true } } } }),
      prisma.user.findMany({ take: 3, orderBy: { createdAt: 'desc' }, where: { role: 'USER' } }),
    ]);

  const activity = [
    ...recentVisits.map((v) => ({
      id: `v-${v.id}`,
      kind: 'SITE VISIT',
      title: `Site visit requested for ${v.property.title} by ${v.user.name}`,
      detail: `${v.date.toISOString().slice(0, 10)} · ${v.timeSlot}${v.chauffeur ? ' · Chauffeur requested' : ''} · ${v.status}`,
      at: v.createdAt.toISOString(),
    })),
    ...recentEnq.map((e) => ({
      id: `e-${e.id}`,
      kind: 'ENQUIRY',
      title: `New enquiry from ${e.name}${e.property ? ` for ${e.property.title}` : ''}`,
      detail: `${e.source.replace(/_/g, ' ')} · Stage: ${e.stage.replace('_', ' ')}`,
      at: e.createdAt.toISOString(),
    })),
    ...recentApps.map((a) => ({
      id: `a-${a.id}`,
      kind: 'RECRUITMENT',
      title: `New application from ${a.fullName} for ${a.job.title}`,
      detail: `${a.job.location} · ${a.status}`,
      at: a.createdAt.toISOString(),
    })),
    ...recentUsers.map((u) => ({
      id: `u-${u.id}`,
      kind: 'NEW PATRON',
      title: `New patron registered: ${u.name}`,
      detail: `${u.city ?? 'City not set'} · WhatsApp ${u.whatsappConsent ? 'opted in' : 'not opted in'}`,
      at: u.createdAt.toISOString(),
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 8);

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
    recentActivity: activity,
  };
}
