import { env } from './env';
import { createApp } from './app';
import { prisma } from './db';
import { startDailyReportJob } from './services/daily-report';

const app = createApp();
const server = app.listen(env.PORT, () => {
  console.log(`[api] listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  console.log(`[api] providers: OTP=${env.OTP_PROVIDER} WhatsApp=${env.WHATSAPP_PROVIDER} LLM=${env.LLM_PROVIDER}`);
});

const job = startDailyReportJob();

async function shutdown(signal: string) {
  console.log(`[api] ${signal} received, shutting down`);
  await job.stop();
  server.close(() => {
    prisma.$disconnect().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
