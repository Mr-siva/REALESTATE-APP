import { AI_QUERY_NAMES, type AiChatResponse, type AiQueryName, ENQUIRY_STAGE_LABEL, DEPARTMENT_LABEL } from '@srinivasa/shared';
import { prisma } from '../db';
import { env } from '../env';
import { addDays, formatIstTime, istDate, istDayRange } from '../lib/dates';
import { loginsByDate } from './reports';
import { dailyLogins, getAdminStats, topProperties } from './stats';

/**
 * The AI assistant can ONLY pick one of these pre-written, read-only queries and fill
 * in validated parameters. It never writes SQL and never mutates data.
 */
export interface QueryParams {
  date?: string;
  limit?: number;
}

type Row = Record<string, string | number | boolean | null>;
interface QueryResult {
  reply: string;
  columns: string[];
  rows: Row[];
}

const SAFE_QUERIES: Record<AiQueryName, { description: string; run: (p: QueryParams) => Promise<QueryResult> }> = {
  logins_by_date: {
    description: 'Users who logged in on a date',
    run: async ({ date = istDate() }) => {
      const rows = await loginsByDate(date);
      return {
        reply: `${rows.length} patron${rows.length === 1 ? '' : 's'} logged in on ${date}.`,
        columns: ['Name', 'Phone', 'City', 'Login (IST)', 'Method'],
        rows: rows.map((r) => ({ Name: r.name, Phone: r.phone, City: r.city, 'Login (IST)': formatIstTime(new Date(r.loginAt)), Method: r.method })),
      };
    },
  },
  signups_by_date: {
    description: 'New sign-ups on a date',
    run: async ({ date = istDate() }) => {
      const { start, end } = istDayRange(date);
      const users = await prisma.user.findMany({
        where: { role: 'USER', createdAt: { gte: start, lt: end } },
        orderBy: { createdAt: 'asc' },
      });
      return {
        reply: `${users.length} new sign-up${users.length === 1 ? '' : 's'} on ${date}.`,
        columns: ['Name', 'City', 'Phone', 'Email', 'WhatsApp'],
        rows: users.map((u) => ({ Name: u.name, City: u.city, Phone: u.phone, Email: u.email, WhatsApp: u.whatsappConsent })),
      };
    },
  },
  top_properties: {
    description: 'Most viewed properties',
    run: async ({ limit = 5 }) => {
      const rows = await topProperties(limit);
      return {
        reply: rows.length ? `Top ${rows.length} properties by views. ${rows[0].title} leads with ${rows[0].views} views.` : 'No properties yet.',
        columns: ['Property', 'Location', 'Views', 'Enquiries'],
        rows: rows.map((r) => ({ Property: r.title, Location: r.location, Views: r.views, Enquiries: r.enquiries })),
      };
    },
  },
  pending_visits: {
    description: 'Upcoming site visits awaiting confirmation',
    run: async () => {
      const visits = await prisma.siteVisit.findMany({
        where: { status: 'PENDING', date: { gte: new Date(`${istDate()}T00:00:00Z`) } },
        include: { user: { select: { name: true, phone: true } }, property: { select: { title: true } } },
        orderBy: [{ date: 'asc' }, { timeSlot: 'asc' }],
        take: 50,
      });
      return {
        reply: `${visits.length} site visit${visits.length === 1 ? ' is' : 's are'} pending confirmation.`,
        columns: ['Date', 'Time', 'Patron', 'Property', 'Chauffeur'],
        rows: visits.map((v) => ({ Date: v.date.toISOString().slice(0, 10), Time: v.timeSlot, Patron: v.user.name, Property: v.property.title, Chauffeur: v.chauffeur })),
      };
    },
  },
  enquiry_pipeline: {
    description: 'Enquiries per pipeline stage',
    run: async () => {
      const g = await prisma.enquiry.groupBy({ by: ['stage'], _count: { _all: true } });
      const counts = new Map(g.map((x) => [x.stage, x._count._all]));
      const rows = Object.keys(ENQUIRY_STAGE_LABEL).map((s) => ({ Stage: ENQUIRY_STAGE_LABEL[s], Count: counts.get(s as never) ?? 0 }));
      const open = rows.filter((r) => r.Stage !== ENQUIRY_STAGE_LABEL.CLOSED).reduce((a, r) => a + r.Count, 0);
      return { reply: `${open} enquiries are open across the pipeline.`, columns: ['Stage', 'Count'], rows };
    },
  },
  open_jobs: {
    description: 'Open job positions with application counts',
    run: async () => {
      const jobs = await prisma.job.findMany({ where: { open: true }, include: { _count: { select: { applications: true } } }, orderBy: { createdAt: 'desc' } });
      return {
        reply: `${jobs.length} open position${jobs.length === 1 ? '' : 's'}.`,
        columns: ['Role', 'Department', 'Location', 'Applications'],
        rows: jobs.map((j) => ({ Role: j.title, Department: DEPARTMENT_LABEL[j.department], Location: j.location, Applications: j._count.applications })),
      };
    },
  },
  kpi_summary: {
    description: "Today's KPI summary",
    run: async () => {
      const s = await getAdminStats();
      const last7 = (await dailyLogins(7)).reduce((a, d) => a + d.count, 0);
      return {
        reply: `Today: ${s.loginsToday} logins, ${s.signupsToday} new sign-ups, ${s.openEnquiries} open enquiries, ${s.visitsThisWeek} visits this week.`,
        columns: ['Metric', 'Value'],
        rows: [
          { Metric: 'Users logged in today', Value: s.loginsToday },
          { Metric: 'New sign-ups today', Value: s.signupsToday },
          { Metric: 'Logins (last 7 days, daily unique sum)', Value: last7 },
          { Metric: 'Total properties', Value: s.totalProperties },
          { Metric: 'Published properties', Value: s.publishedProperties },
          { Metric: 'Open enquiries', Value: s.openEnquiries },
          { Metric: 'Site visits this week', Value: s.visitsThisWeek },
          { Metric: 'Open jobs', Value: s.openJobs },
        ],
      };
    },
  },
};

export const SUGGESTIONS = [
  'How many users logged in today?',
  'Top 5 most viewed properties',
  'Pending site visits',
  'Show the enquiry pipeline',
  'Who signed up yesterday?',
  'Open job positions',
];

// ---------------- LLM provider (chooses a query; never writes SQL) ----------------
export interface QueryChoice {
  query: AiQueryName;
  params: QueryParams;
}

export interface LlmProvider {
  choose(message: string): Promise<QueryChoice | null>;
}

function extractDate(m: string): string | undefined {
  const iso = m.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];
  if (/\byesterday\b/.test(m)) return addDays(istDate(), -1);
  if (/\btoday\b/.test(m)) return istDate();
  return undefined;
}

/** Keyword-based intent matcher. Swap for a real LLM (tool-calling over SAFE_QUERIES) later. */
export class MockLlmProvider implements LlmProvider {
  async choose(message: string): Promise<QueryChoice | null> {
    const m = message.toLowerCase();
    const date = extractDate(m);
    const n = m.match(/\btop\s+(\d{1,2})\b/);
    const limit = n ? Math.min(20, Math.max(1, Number(n[1]))) : undefined;

    if (/(visit|showing|site tour)/.test(m)) return { query: 'pending_visits', params: {} };
    if (/(property|properties|listing|viewed|popular)/.test(m)) return { query: 'top_properties', params: { limit } };
    if (/(sign[\s-]?up|signed up|register|new user|new patron)/.test(m)) return { query: 'signups_by_date', params: { date } };
    if (/(log(ged)?[\s-]?in|login|active user|users)/.test(m)) return { query: 'logins_by_date', params: { date } };
    if (/(enquir|inquir|lead|pipeline)/.test(m)) return { query: 'enquiry_pipeline', params: {} };
    if (/(job|career|hiring|position|role|applica)/.test(m)) return { query: 'open_jobs', params: {} };
    if (/(kpi|summary|overview|brief|dashboard|stats)/.test(m)) return { query: 'kpi_summary', params: {} };
    return null;
  }
}

export function getLlmProvider(): LlmProvider {
  switch (env.LLM_PROVIDER) {
    case 'mock':
      return new MockLlmProvider();
  }
}

export async function answer(message: string, provider: LlmProvider = getLlmProvider()): Promise<AiChatResponse> {
  const choice = await provider.choose(message);
  // Defence in depth: only names from the fixed allow-list can ever run.
  if (!choice || !(AI_QUERY_NAMES as readonly string[]).includes(choice.query)) {
    return {
      reply: 'I can answer questions about logins, sign-ups, top properties, site visits, the enquiry pipeline, open jobs and KPIs. Try one of the suggestions below.',
      query: null,
      columns: [],
      rows: [],
      suggestions: SUGGESTIONS,
    };
  }
  const params: QueryParams = {
    date: choice.params.date && /^\d{4}-\d{2}-\d{2}$/.test(choice.params.date) ? choice.params.date : undefined,
    limit: choice.params.limit ? Math.min(20, Math.max(1, Math.floor(choice.params.limit))) : undefined,
  };
  const r = await SAFE_QUERIES[choice.query].run(params);
  return { ...r, query: choice.query, suggestions: SUGGESTIONS.slice(0, 4) };
}

export const SAFE_QUERY_DESCRIPTIONS = Object.fromEntries(Object.entries(SAFE_QUERIES).map(([k, v]) => [k, v.description]));
