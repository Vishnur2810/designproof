import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { Prisma, Role } from '@prisma/client';
import { prisma } from './prisma';
import { AppError } from './errors';

export interface SignedIn { id: string; name: string; email: string; role: Role; clientId: string | null; company: string | null }

declare global {
  namespace Express {
    interface Request { user: SignedIn }
  }
}

function secret() {
  const value = process.env.JWT_SECRET;
  if (!value) throw new Error('JWT_SECRET is not set');
  return value;
}

export const signToken = (userId: string) => jwt.sign({ sub: userId }, secret(), { expiresIn: '7d' });

type Row = Prisma.UserGetPayload<{ include: { client: true } }>;
export const signedIn = (u: Row): SignedIn => ({ id: u.id, name: u.name, email: u.email, role: u.role, clientId: u.clientId, company: u.client?.companyName ?? null });
/** Archiving a client company also closes its accounts. */
export const canSignIn = (u: Row | null): u is Row => Boolean(u?.isActive && !u.client?.isArchived);

/** Checks the token, then reads the user again so a disabled account loses access at once. */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  let userId: unknown;
  try {
    userId = jwt.verify(token ?? '', secret(), { algorithms: ['HS256'] }).sub;
  } catch {
    throw new AppError(401, 'Please sign in to continue.');
  }
  const user = await prisma.user.findUnique({ where: { id: String(userId) }, include: { client: true } });
  if (!canSignIn(user)) throw new AppError(401, 'Please sign in to continue.');
  req.user = signedIn(user);
  next();
}

export const isClient = (user: SignedIn) => user.role === 'CLIENT';

export function adminOnly(req: Request, _res: Response, next: NextFunction) {
  if (req.user.role !== 'ADMIN') throw new AppError(403, 'Only an admin can do this.');
  next();
}

export function teamOnly(req: Request, _res: Response, next: NextFunction) {
  if (isClient(req.user)) throw new AppError(403, 'Only the design team can do this.');
  next();
}

/**
 * The one rule for what a person may see. Every query for projects, designs, versions, files, feedback and
 * activity goes through it. Clients get "not found" for anything else, so they cannot learn that it exists.
 */
export const projectScope = (user: SignedIn): Prisma.ProjectWhereInput =>
  isClient(user) ? { isArchived: false, clientId: user.clientId ?? '', access: { some: { userId: user.id } } } : {};
