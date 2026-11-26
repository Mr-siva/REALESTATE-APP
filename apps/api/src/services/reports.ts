import PDFDocument from 'pdfkit';
import type { LoginRow } from '@srinivasa/shared';
import { prisma } from '../db';
import { formatIstTime, istDayRange } from '../lib/dates';

/** Every user who logged in on the given IST date, with their first login time that day. */
export async function loginsByDate(date: string): Promise<LoginRow[]> {
  const { start, end } = istDayRange(date);
  const events = await prisma.loginEvent.findMany({
    where: { createdAt: { gte: start, lt: end } },
    include: { user: true },
    orderBy: { createdAt: 'asc' },
  });
  const seen = new Map<string, LoginRow>();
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
      whatsappConsent: e.user.whatsappConsent,
    });
  }
  return [...seen.values()];
}

function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? '' : String(v);
  // Neutralise spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function loginsCsv(rows: LoginRow[]): string {
  const header = ['Name', 'Phone', 'Email', 'City', 'Login time (IST)', 'Method', 'WhatsApp consent'];
  const lines = rows.map((r) =>
    [r.name, r.phone, r.email, r.city, formatIstTime(new Date(r.loginAt)), r.method, r.whatsappConsent ? 'Yes' : 'No'].map(csvCell).join(','),
  );
  return '﻿' + [header.join(','), ...lines].join('\r\n') + '\r\n';
}

export function loginsPdf(date: string, rows: LoginRow[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const navy = '#0F2A44';
    const gold = '#C9A24D';
    doc.rect(0, 0, doc.page.width, 70).fill(navy);
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(18).text('SRINIVASA PROPERTIES', 36, 22);
    doc.fillColor(gold).font('Helvetica').fontSize(10).text(`Daily Patron Login Report  ·  ${date} (IST)`, 36, 46);
    doc.fillColor(navy).fontSize(11).text(`Total patrons logged in: ${rows.length}`, 36, 86);

    const cols = [
      { h: 'Name', w: 150 },
      { h: 'Phone', w: 100 },
      { h: 'Email', w: 190 },
      { h: 'City', w: 90 },
      { h: 'Login (IST)', w: 80 },
      { h: 'Method', w: 80 },
      { h: 'WhatsApp', w: 60 },
    ];
    let y = 110;
    const drawHeader = () => {
      let x = 36;
      doc.rect(36, y - 4, cols.reduce((a, c) => a + c.w, 0), 20).fill('#EDF4FF');
      doc.fillColor(navy).font('Helvetica-Bold').fontSize(9);
      for (const c of cols) {
        doc.text(c.h, x + 4, y + 1, { width: c.w - 8 });
        x += c.w;
      }
      y += 22;
      doc.font('Helvetica').fontSize(9).fillColor('#22252A');
    };
    drawHeader();
    for (const r of rows) {
      if (y > doc.page.height - 50) {
        doc.addPage();
        y = 40;
        drawHeader();
      }
      const vals = [r.name, r.phone ?? '—', r.email ?? '—', r.city ?? '—', formatIstTime(new Date(r.loginAt)), r.method.replace('_', ' '), r.whatsappConsent ? 'Yes' : 'No'];
      let x = 36;
      vals.forEach((v, i) => {
        doc.text(String(v), x + 4, y, { width: cols[i].w - 8, ellipsis: true, lineBreak: false });
        x += cols[i].w;
      });
      y += 18;
    }
    if (rows.length === 0) doc.text('No logins recorded for this date.', 40, y);
    doc.fontSize(8).fillColor('#6C7A89').text(`Generated ${new Date().toISOString()} · Confidential`, 36, doc.page.height - 30);
    doc.end();
  });
}
