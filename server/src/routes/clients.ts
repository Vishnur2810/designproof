import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { teamOnly } from '../lib/auth';
import { AppError, notFound } from '../lib/errors';
import { accountInput, accountPatch, archiveInput, clientInput } from '../lib/schemas';
import { record } from '../lib/events';
import { hash, protectSample, publicUser } from './auth';

export const clientsRouter = Router();
clientsRouter.use(['/clients', '/accounts'], teamOnly);

clientsRouter.get('/clients', async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  const contains = { contains: q, mode: 'insensitive' as const };
  res.json(await prisma.client.findMany({
    where: { isArchived: req.query.archived === 'true', ...(q && { OR: [{ companyName: contains }, { contactName: contains }, { email: contains }] }) },
    orderBy: { companyName: 'asc' }, include: { _count: { select: { projects: { where: { isArchived: false } }, users: { where: { isActive: true } } } } },
  }));
});

clientsRouter.get('/clients/:id', async (req, res) => {
  const client = await prisma.client.findUnique({
    where: { id: String(req.params.id) },
    include: {
      projects: { orderBy: { createdAt: 'desc' }, select: { id: true, title: true, isArchived: true, dueDate: true, _count: { select: { designs: true } } } },
      users: { orderBy: { name: 'asc' }, select: { ...publicUser, access: { select: { projectId: true } } } },
    },
  });
  if (!client) throw notFound('This client');
  res.json(client);
});

clientsRouter.post('/clients', async (req, res) => { res.status(201).json(await prisma.client.create({ data: clientInput.parse(req.body) })); });
clientsRouter.put('/clients/:id', async (req, res) => { res.json(await prisma.client.update({ where: { id: String(req.params.id) }, data: clientInput.parse(req.body) })); });
clientsRouter.post('/clients/:id/archive', async (req, res) => { res.json(await prisma.client.update({ where: { id: String(req.params.id) }, data: archiveInput.parse(req.body) })); });

clientsRouter.post('/clients/:id/accounts', async (req, res) => {
  const clientId = String(req.params.id);
  const { password, projectIds, ...input } = accountInput.parse(req.body);
  if (!(await prisma.client.findUnique({ where: { id: clientId } }))) throw notFound('This client');
  if (await prisma.user.findUnique({ where: { email: input.email } })) throw new AppError(409, 'Someone already uses this email address.');
  // Projects of other clients are left out, whatever the request says.
  const projects = await prisma.project.findMany({ where: { id: { in: projectIds }, clientId } });
  const passwordHash = await hash(password);
  const account = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({ data: { ...input, role: 'CLIENT', clientId, passwordHash, access: { create: projects.map((p) => ({ projectId: p.id })) } }, select: publicUser });
    for (const p of projects) await record(tx, req.user, { type: 'ACCESS', projectId: p.id, summary: `gave ${user.name} access to ${p.title}`, link: `/projects/${p.id}`, notify: false });
    return user;
  });
  res.status(201).json(account);
});

clientsRouter.patch('/accounts/:id', async (req, res) => {
  const id = String(req.params.id);
  const { password, ...input } = accountPatch.parse(req.body);
  const target = await prisma.user.findFirst({ where: { id, role: 'CLIENT' } });
  if (!target) throw notFound('This account');
  protectSample(target.email);
  res.json(await prisma.user.update({ where: { id }, data: { ...input, ...(password && { passwordHash: await hash(password) }) }, select: publicUser }));
});
