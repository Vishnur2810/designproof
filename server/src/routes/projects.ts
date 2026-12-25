import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { isClient, projectScope, teamOnly } from '../lib/auth';
import { AppError, notFound } from '../lib/errors';
import { accessInput, archiveInput, designInput, projectInput, versionInput } from '../lib/schemas';
import { record } from '../lib/events';
import { readDesign, upload } from '../lib/files';
import { designCards, findProject, versionFull } from '../lib/queries';

export const projectsRouter = Router();

projectsRouter.get('/projects', async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  const contains = { contains: q, mode: 'insensitive' as const };
  const clientId = req.query.clientId ? String(req.query.clientId) : undefined;
  const isArchived = req.query.archived === 'true';
  const [projects, cards] = await Promise.all([
    prisma.project.findMany({
      where: { AND: [projectScope(req.user), { isArchived, clientId }, q ? { OR: [{ title: contains }, { client: { companyName: contains } }] } : {}] },
      orderBy: { createdAt: 'desc' }, include: { client: { select: { id: true, companyName: true, isSample: true } }, _count: { select: { access: true, designs: true } } },
    }),
    designCards(req.user),
  ]);
  res.json(projects.map(({ _count, ...p }) => {
    const designs = cards.filter((c) => c.project.id === p.id);
    const count = (status: string) => designs.filter((d) => d.latest.status === status).length;
    return {
      ...p, designCount: _count.designs, reviewerCount: _count.access,
      pending: count('PENDING_REVIEW'), changes: count('CHANGES_REQUESTED'), approved: count('APPROVED'), rejected: count('REJECTED'),
      covers: designs.slice(0, 3).map((d) => ({ id: d.latest.id, mimeType: d.latest.mimeType })),
    };
  }));
});

projectsRouter.post('/projects', teamOnly, async (req, res) => {
  const input = projectInput.parse(req.body);
  res.status(201).json(await prisma.$transaction(async (tx) => {
    const project = await tx.project.create({ data: input });
    await record(tx, req.user, { type: 'PROJECT', projectId: project.id, summary: `created the project ${project.title}`, link: `/projects/${project.id}`, notify: false });
    return project;
  }));
});

projectsRouter.get('/projects/:id', async (req, res) => {
  const { client, ...project } = await findProject(req.user, String(req.params.id));
  const [designs, reviewers] = await Promise.all([
    project.isArchived ? [] : designCards(req.user, { projectId: project.id }),
    isClient(req.user) ? [] : prisma.user.findMany({
      where: { role: 'CLIENT', clientId: client.id }, orderBy: { name: 'asc' },
      select: { id: true, name: true, email: true, isActive: true, access: { where: { projectId: project.id }, select: { createdAt: true } } },
    }),
  ]);
  res.json({
    ...project, client: { id: client.id, companyName: client.companyName, isSample: client.isSample }, designs,
    reviewers: reviewers.map(({ access, ...r }) => ({ ...r, hasAccess: access.length > 0 })),
  });
});

projectsRouter.put('/projects/:id', teamOnly, async (req, res) => {
  // A project never moves to another client: people there would see designs that were not made for them.
  const { clientId: _clientId, ...data } = projectInput.parse(req.body);
  res.json(await prisma.project.update({ where: { id: String(req.params.id) }, data }));
});

projectsRouter.post('/projects/:id/archive', teamOnly, async (req, res) => {
  res.json(await prisma.project.update({ where: { id: String(req.params.id) }, data: archiveInput.parse(req.body) }));
});

projectsRouter.put('/projects/:id/access', teamOnly, async (req, res) => {
  const { userIds } = accessInput.parse(req.body);
  const project = await findProject(req.user, String(req.params.id));
  const people = await prisma.user.findMany({ where: { role: 'CLIENT', clientId: project.clientId }, include: { access: { where: { projectId: project.id } } } });
  if (userIds.some((id) => !people.some((p) => p.id === id))) throw new AppError(400, 'You can only share a project with people from its own client.');
  await prisma.$transaction(async (tx) => {
    for (const p of people) {
      const wanted = userIds.includes(p.id);
      if (wanted === p.access.length > 0) continue;
      if (wanted) await tx.projectAccess.create({ data: { projectId: project.id, userId: p.id } });
      else {
        await tx.projectAccess.delete({ where: { projectId_userId: { projectId: project.id, userId: p.id } } });
        // Old notifications quote feedback from a project this person can no longer open.
        const designs = await tx.design.findMany({ where: { projectId: project.id }, select: { id: true } });
        await tx.notification.deleteMany({ where: { userId: p.id, OR: [{ link: { startsWith: `/projects/${project.id}` } }, ...designs.map((d) => ({ link: { startsWith: `/designs/${d.id}` } }))] } });
      }
      await record(tx, req.user, { type: 'ACCESS', projectId: project.id, summary: wanted ? `gave ${p.name} access to ${project.title}` : `removed ${p.name}'s access to ${project.title}`, link: `/projects/${project.id}`, notify: false });
    }
  });
  res.json({ ok: true });
});

projectsRouter.post('/projects/:id/designs', teamOnly, upload, async (req, res) => {
  const project = await findProject(req.user, String(req.params.id));
  if (project.isArchived) throw new AppError(409, 'Restore this project before you add designs.');
  const input = designInput.parse(req.body);
  const { note } = versionInput.parse(req.body);
  const file = await readDesign(req.file);
  const design = await prisma.$transaction(async (tx) => {
    const created = await tx.design.create({ data: { ...input, projectId: project.id, versions: { create: { ...file, note, number: 1, uploadedById: req.user.id } } } });
    await record(tx, req.user, { type: 'UPLOAD', projectId: project.id, designId: created.id, summary: `submitted ${created.title} for review`, link: `/designs/${created.id}` });
    return created;
  });
  res.status(201).json(design);
});

projectsRouter.get('/designs/:id', async (req, res) => {
  const design = await prisma.design.findFirst({
    where: { id: String(req.params.id), project: projectScope(req.user) },
    include: {
      project: { select: { id: true, title: true, isArchived: true, client: { select: { id: true, companyName: true, isSample: true } } } },
      versions: { orderBy: { number: 'desc' }, select: versionFull },
      activities: { orderBy: { createdAt: 'desc' }, take: 100, include: { user: { select: { id: true, name: true, role: true } } } },
    },
  });
  if (!design) throw notFound('This design');
  res.json(design);
});

projectsRouter.put('/designs/:id', teamOnly, async (req, res) => {
  res.json(await prisma.design.update({ where: { id: String(req.params.id) }, data: designInput.parse(req.body) }));
});

projectsRouter.post('/designs/:id/versions', teamOnly, upload, async (req, res) => {
  const { note } = versionInput.parse(req.body);
  const design = await prisma.design.findUnique({ where: { id: String(req.params.id) }, include: { project: true, versions: { orderBy: { number: 'desc' }, take: 1, select: { number: true } } } });
  if (!design) throw notFound('This design');
  if (design.project.isArchived) throw new AppError(409, 'Restore this project before you add versions.');
  const file = await readDesign(req.file);
  const number = (design.versions[0]?.number ?? 0) + 1;
  // Two uploads at the same moment would get the same number. The unique rule in the database refuses the second one.
  const version = await prisma.$transaction(async (tx) => {
    const created = await tx.version.create({ data: { ...file, note, number, designId: design.id, uploadedById: req.user.id }, select: { id: true, number: true } });
    await record(tx, req.user, { type: 'VERSION', projectId: design.projectId, designId: design.id, summary: `uploaded version ${number} of ${design.title}`, link: `/designs/${design.id}?v=${number}` });
    return created;
  });
  res.status(201).json(version);
});
