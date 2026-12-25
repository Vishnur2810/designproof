import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { isClient, projectScope, teamOnly } from '../lib/auth';
import { AppError, notFound } from '../lib/errors';
import { addressedInput, decisionInput, feedbackInput, replyInput } from '../lib/schemas';
import { record } from '../lib/events';
import { findVersion } from '../lib/queries';

export const reviewsRouter = Router();
const DECISION = { APPROVED: 'approved', CHANGES_REQUESTED: 'requested changes to', REJECTED: 'rejected' } as const;

/** The only way to read a file. findVersion refuses it unless this person can open the project. */
reviewsRouter.get('/versions/:id/:kind', async (req, res, next) => {
  if (!['file', 'thumb'].includes(req.params.kind)) return next();
  const info = await findVersion(req.user, req.params.id);
  const wantsThumb = req.params.kind === 'thumb';
  const file = await prisma.version.findUniqueOrThrow({ where: { id: info.id }, select: wantsThumb ? { thumb: true } : { data: true } }) as { thumb?: Uint8Array | null; data?: Uint8Array };
  const bytes = wantsThumb ? file.thumb : file.data;
  if (!bytes) throw notFound('This preview');
  res.set({ 'Cache-Control': 'private, max-age=3600', 'Content-Security-Policy': "default-src 'none'; sandbox" });
  res.attachment(info.fileName).type(wantsThumb ? 'image/webp' : info.mimeType).send(Buffer.from(bytes));
});

reviewsRouter.post('/versions/:id/feedback', async (req, res) => {
  const input = feedbackInput.parse(req.body);
  const version = await findVersion(req.user, String(req.params.id));
  if (!version.isLatest) throw new AppError(409, 'A newer version is available. Add your feedback there.');
  if (input.kind === 'REVISION' && !isClient(req.user)) throw new AppError(403, 'Only the client can request a change. Add a comment instead.');
  if (input.kind === 'REVISION' && ['APPROVED', 'REJECTED'].includes(version.status)) throw new AppError(409, 'This version already has a final decision, so changes cannot be requested.');
  const revision = input.kind === 'REVISION';
  const feedback = await prisma.$transaction(async (tx) => {
    const created = await tx.feedback.create({ data: { ...input, versionId: version.id, authorId: req.user.id } });
    await record(tx, req.user, {
      type: input.kind, projectId: version.design.projectId, designId: version.designId, link: version.link,
      summary: `${revision ? 'asked for a change to' : 'commented on'} ${version.design.title}, version ${version.number}`,
    });
    return created;
  });
  res.status(201).json(feedback);
});

const findFeedback = async (user: Express.Request['user'], id: string) => {
  const feedback = await prisma.feedback.findFirst({ where: { id, version: { design: { project: projectScope(user) } } }, include: { version: { include: { design: true }, omit: { data: true, thumb: true } } } });
  if (!feedback) throw notFound('This feedback');
  return { ...feedback, link: `/designs/${feedback.version.designId}?v=${feedback.version.number}` };
};

reviewsRouter.post('/feedback/:id/replies', async (req, res) => {
  const { body } = replyInput.parse(req.body);
  const feedback = await findFeedback(req.user, String(req.params.id));
  const { design } = feedback.version;
  const reply = await prisma.$transaction(async (tx) => {
    const created = await tx.reply.create({ data: { body, feedbackId: feedback.id, authorId: req.user.id } });
    await record(tx, req.user, { type: 'REPLY', projectId: design.projectId, designId: design.id, summary: `replied to feedback on ${design.title}, version ${feedback.version.number}`, link: feedback.link });
    return created;
  });
  res.status(201).json(reply);
});

reviewsRouter.patch('/feedback/:id', async (req, res) => {
  const { isAddressed } = addressedInput.parse(req.body);
  const feedback = await findFeedback(req.user, String(req.params.id));
  if (feedback.kind !== 'REVISION') throw new AppError(400, 'Only change requests can be marked as addressed.');
  // Clients may reopen a request that was not fixed, but only the team can say that the work is done.
  if (isAddressed && isClient(req.user)) throw new AppError(403, 'Only the design team can mark a request as addressed.');
  if (isAddressed === Boolean(feedback.addressedAt)) return void res.json({ ok: true });
  const { design } = feedback.version;
  await prisma.$transaction(async (tx) => {
    await tx.feedback.update({ where: { id: feedback.id }, data: isAddressed ? { addressedAt: new Date(), addressedById: req.user.id } : { addressedAt: null, addressedById: null } });
    await record(tx, req.user, { type: 'ADDRESSED', projectId: design.projectId, designId: design.id, summary: `${isAddressed ? 'addressed' : 'reopened'} a change request on ${design.title}`, link: feedback.link });
  });
  res.json({ ok: true });
});

reviewsRouter.post('/versions/:id/decision', async (req, res) => {
  const { status, note } = decisionInput.parse(req.body);
  if (!isClient(req.user)) throw new AppError(403, 'Only the client can approve or reject a design.');
  const version = await findVersion(req.user, String(req.params.id));
  if (!version.isLatest) throw new AppError(409, 'A newer version is available. Review that one instead.');
  if (status === 'REJECTED' && !note) throw new AppError(400, 'Say why you are rejecting this version.');
  if (status === 'CHANGES_REQUESTED' && !note && !(await prisma.feedback.count({ where: { versionId: version.id, kind: 'REVISION', addressedAt: null } }))) {
    throw new AppError(400, 'Say what should change, or add a change request to the design first.');
  }
  await prisma.$transaction(async (tx) => {
    // Only an undecided version can change, so two reviewers cannot overwrite each other. A request for changes may still become an approval.
    const { count } = await tx.version.updateMany({
      where: { id: version.id, status: { in: ['PENDING_REVIEW', 'CHANGES_REQUESTED'], not: status } },
      data: { status, decisionNote: note, decidedById: req.user.id, decidedAt: new Date() },
    });
    if (!count) throw new AppError(409, 'This version already has a decision. Refresh to see it.');
    await record(tx, req.user, { type: 'DECISION', projectId: version.design.projectId, designId: version.designId, summary: `${DECISION[status]} ${version.design.title}, version ${version.number}`, link: version.link });
  });
  res.json({ ok: true });
});

reviewsRouter.get('/activity', async (req, res) => {
  const projectId = req.query.projectId ? String(req.query.projectId) : undefined;
  res.json(await prisma.activity.findMany({
    where: { project: { AND: [projectScope(req.user), { id: projectId }] }, ...(isClient(req.user) && { type: { not: 'ACCESS' } }) },
    orderBy: { createdAt: 'desc' }, take: 150,
    include: { user: { select: { id: true, name: true, role: true } }, project: { select: { id: true, title: true, client: { select: { companyName: true } } } } },
  }));
});

reviewsRouter.get('/notifications', async (req, res) => {
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 40 }),
    prisma.notification.count({ where: { userId: req.user.id, readAt: null } }),
  ]);
  res.json({ items, unread });
});

reviewsRouter.post('/notifications/read', async (req, res) => {
  const id = typeof req.body?.id === 'string' ? req.body.id : undefined;
  await prisma.notification.updateMany({ where: { userId: req.user.id, readAt: null, id }, data: { readAt: new Date() } });
  res.json({ ok: true });
});

// Kept here so the whole design stays with its history: deleting is only possible before anyone has responded.
reviewsRouter.delete('/designs/:id', teamOnly, async (req, res) => {
  const design = await prisma.design.findUnique({ where: { id: String(req.params.id) }, include: { versions: { select: { status: true, _count: { select: { feedback: true } } } } } });
  if (!design) throw notFound('This design');
  if (design.versions.length > 1 || design.versions.some((v) => v.status !== 'PENDING_REVIEW' || v._count.feedback)) throw new AppError(409, 'This design has review history, so it cannot be deleted.');
  await prisma.$transaction([
    prisma.notification.deleteMany({ where: { link: { startsWith: `/designs/${design.id}` } } }),
    prisma.design.delete({ where: { id: design.id } }),
  ]);
  res.status(204).end();
});
