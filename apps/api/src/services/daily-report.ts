import fs from 'node:fs';
import path from 'node:path';
import cron from 'node-cron';
import { prisma } from '../db';
import { env } from '../env';
import { istDate } from '../lib/dates';
import { reportDir } from '../lib/uploads';
import { getWhatsAppProvider } from '../providers';
import { loginsByDate, loginsCsv, loginsPdf } from './reports';

/** Builds today's PDF + CSV, saves them under storage/reports and dispatches a notice to admins. */
export async function runDailyReport(date = istDate()) {
  const rows = await loginsByDate(date);
  const pdfFile = path.join(reportDir, `logins-${date}.pdf`);
  const csvFile = path.join(reportDir, `logins-${date}.csv`);
  await fs.promises.writeFile(pdfFile, await loginsPdf(date, rows));
  await fs.promises.writeFile(csvFile, loginsCsv(rows));

  const admins = await prisma.user.findMany({ where: { role: 'ADMIN' } });
  for (const a of admins) {
    if (a.phone && a.whatsappConsent) {
      await getWhatsAppProvider().send({ to: a.phone, template: 'daily_login_report', params: { date, count: String(rows.length) } });
    }
  }
  console.log(`[daily-report] ${date}: ${rows.length} logins -> ${path.basename(pdfFile)}, ${path.basename(csvFile)}`);
  return { date, count: rows.length, pdfFile, csvFile };
}

export function startDailyReportJob() {
  const task = cron.schedule(
    env.DAILY_REPORT_CRON,
    () => {
      runDailyReport().catch((e) => console.error('[daily-report] failed', e));
    },
    { timezone: env.DAILY_REPORT_TZ },
  );
  console.log(`[daily-report] scheduled "${env.DAILY_REPORT_CRON}" (${env.DAILY_REPORT_TZ})`);
  return task;
}
