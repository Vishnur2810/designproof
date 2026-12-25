import type { ActivityType, Prisma } from '@prisma/client';
import type { SignedIn } from './auth';

interface Event { type: ActivityType; projectId: string; designId?: string; summary: string; link: string; notify?: boolean }

/** Saves one timeline entry and tells everyone else who can see the project. Runs inside the caller's transaction. */
export async function record(tx: Prisma.TransactionClient, user: SignedIn, event: Event) {
  const { type, projectId, designId, summary, link, notify = true } = event;
  await tx.activity.create({ data: { type, projectId, designId, summary, userId: user.id } });
  if (!notify) return;
  const people = await tx.user.findMany({
    where: { isActive: true, id: { not: user.id }, OR: [{ role: { not: 'CLIENT' } }, { access: { some: { projectId } } }] }, select: { id: true },
  });
  await tx.notification.createMany({ data: people.map((p) => ({ userId: p.id, type, link, text: `${user.name} ${summary}` })) });
}
