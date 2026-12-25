import { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { notFound } from './errors';
import { projectScope, type SignedIn } from './auth';
import type { ReviewFilters } from './schemas';

const person = { select: { id: true, name: true, role: true } } as const;
/** Everything about a version except its file, which is sent only by the file route. */
export const versionInfo = {
  id: true, number: true, fileName: true, mimeType: true, size: true, width: true, height: true, note: true, status: true, createdAt: true,
  decidedAt: true, decisionNote: true, uploadedBy: person, decidedBy: person,
} satisfies Prisma.VersionSelect;

export const versionFull = {
  ...versionInfo,
  feedback: { orderBy: { createdAt: 'asc' }, include: { author: person, addressedBy: person, replies: { orderBy: { createdAt: 'asc' }, include: { author: person } } } },
} satisfies Prisma.VersionSelect;

const openRequest = { kind: 'REVISION', addressedAt: null } as const;
const cardSelect = {
  id: true, title: true, description: true, createdAt: true,
  project: { select: { id: true, title: true, dueDate: true, client: { select: { id: true, companyName: true, isSample: true } } } },
  versions: { orderBy: { number: 'desc' }, select: { ...versionInfo, _count: { select: { feedback: { where: openRequest } } } } },
} satisfies Prisma.DesignSelect;

function card({ versions, ...design }: Prisma.DesignGetPayload<{ select: typeof cardSelect }>) {
  const { _count, ...latest } = versions[0];
  return { ...design, latest, versionCount: versions.length, openRequests: versions.reduce((n, v) => n + v._count.feedback, 0) };
}
export type DesignCard = ReturnType<typeof card>;

/** Each design with its newest version. A design's status is always the status of that version. */
export async function designCards(user: SignedIn, f: Partial<ReviewFilters> = {}, where: Prisma.DesignWhereInput = {}) {
  const contains = f.q ? { contains: f.q, mode: 'insensitive' as const } : undefined;
  const designs = await prisma.design.findMany({
    where: {
      AND: [
        { project: { AND: [projectScope(user), { isArchived: false, clientId: f.clientId, id: f.projectId }] } }, where,
        contains ? { OR: [{ title: contains }, { project: { title: contains } }, { project: { client: { companyName: contains } } }] } : {},
      ],
    },
    select: cardSelect,
  });
  const until = f.to && new Date(f.to.getTime() + 86_400_000);
  return designs.filter((d) => d.versions.length).map(card)
    .filter((d) => (!f.status || d.latest.status === f.status) && (!f.open || d.openRequests > 0) && (!f.from || d.latest.createdAt >= f.from) && (!until || d.latest.createdAt < until))
    .sort((a, b) => b.latest.createdAt.getTime() - a.latest.createdAt.getTime());
}

export async function findProject(user: SignedIn, id: string) {
  const project = await prisma.project.findFirst({ where: { AND: [{ id }, projectScope(user)] }, include: { client: true } });
  if (!project) throw notFound('This project');
  return project;
}

export async function findVersion(user: SignedIn, id: string) {
  const version = await prisma.version.findFirst({
    where: { id, design: { project: projectScope(user) } },
    select: { ...versionInfo, designId: true, design: { select: { title: true, projectId: true, versions: { orderBy: { number: 'desc' }, take: 1, select: { id: true } } } } },
  });
  if (!version) throw notFound('This version');
  return { ...version, isLatest: version.design.versions[0].id === version.id, link: `/designs/${version.designId}?v=${version.number}` };
}
