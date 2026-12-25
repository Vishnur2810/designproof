import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { projectScope, type SignedIn } from '../lib/auth';
import { displayDate, isoDate, today } from '../lib/dates';
import { toCsv, toPdf, type Report } from '../lib/export';
import { designCards, type DesignCard } from '../lib/queries';
import { reviewFilters } from '../lib/schemas';

export const reportsRouter = Router();
const LABEL = { PENDING_REVIEW: 'Pending review', CHANGES_REQUESTED: 'Changes requested', APPROVED: 'Approved', REJECTED: 'Rejected' } as const;
const countBy = (cards: DesignCard[], status: string) => cards.filter((c) => c.latest.status === status).length;

reportsRouter.get('/reviews', async (req, res) => { res.json(await designCards(req.user, reviewFilters.parse(req.query))); });

reportsRouter.get('/dashboard', async (req, res) => {
  const scope = { design: { project: { AND: [projectScope(req.user), { isArchived: false }] } } };
  const [cards, decided, requests] = await Promise.all([
    designCards(req.user),
    prisma.version.findMany({ where: { ...scope, decidedAt: { not: null } }, select: { createdAt: true, decidedAt: true, status: true } }),
    prisma.feedback.findMany({
      where: { kind: 'REVISION', addressedAt: null, version: scope }, orderBy: { createdAt: 'asc' }, take: 8,
      select: { id: true, body: true, createdAt: true, author: { select: { name: true } }, version: { select: { number: true, design: { select: { id: true, title: true } } } } },
    }),
  ]);
  const hours = decided.map((v) => (v.decidedAt!.getTime() - v.createdAt.getTime()) / 3_600_000);
  // The last six calendar months: how many versions were sent and how many were approved.
  const zone = process.env.APP_TIMEZONE || 'Asia/Kolkata';
  const month = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit' }).format(d);
  const sent = await prisma.version.findMany({ where: scope, select: { createdAt: true } });
  const now = today();
  const months = Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 15))).map((d) => ({
    month: month(d), sent: sent.filter((v) => month(v.createdAt) === month(d)).length,
    approved: decided.filter((v) => v.status === 'APPROVED' && month(v.decidedAt!) === month(d)).length,
  }));
  res.json({
    pending: countBy(cards, 'PENDING_REVIEW'), changes: countBy(cards, 'CHANGES_REQUESTED'), approved: countBy(cards, 'APPROVED'), rejected: countBy(cards, 'REJECTED'),
    openRequests: cards.reduce((n, c) => n + c.openRequests, 0),
    averageDecisionHours: hours.length ? Math.round(hours.reduce((a, b) => a + b, 0) / hours.length) : null,
    months, requests, waiting: cards.filter((c) => c.latest.status === 'PENDING_REVIEW').reverse(), recent: cards.slice(0, 8), hasSample: cards.some((c) => c.project.client.isSample),
  });
});

async function build(user: SignedIn, query: unknown): Promise<Report> {
  const cards = await designCards(user, reviewFilters.parse(query));
  return {
    type: 'reviews', title: 'Design review report',
    columns: ['Design', 'Project', 'Client', 'Version', 'Status', 'Submitted', 'Decided', 'Decided by', 'Open requests'],
    summary: [['Designs', cards.length], ['Pending', countBy(cards, 'PENDING_REVIEW')], ['Approved', countBy(cards, 'APPROVED')], ['Open requests', cards.reduce((n, c) => n + c.openRequests, 0)]],
    rows: cards.map((c) => ({
      id: c.id, sample: c.project.client.isSample,
      cells: [c.title, c.project.title, c.project.client.companyName, `Version ${c.latest.number}`, LABEL[c.latest.status], displayDate(c.latest.createdAt), c.latest.decidedAt ? displayDate(c.latest.decidedAt) : '', c.latest.decidedBy?.name ?? '', String(c.openRequests)],
    })),
  };
}

reportsRouter.get('/reports/export', async (req, res) => {
  const format = z.enum(['csv', 'pdf']).parse(req.query.format);
  const report = await build(req.user, req.query);
  res.attachment(`designproof-${report.type}-${isoDate(today())}.${format}`);
  if (format === 'csv') res.type('text/csv').send(toCsv(report));
  else toPdf(report, res.type('application/pdf'));
});
