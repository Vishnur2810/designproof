import { FeedbackKind, ReviewStatus, Role } from '@prisma/client';
import { z } from 'zod';

const required = (label: string, max = 160) =>
  z.string({ error: `${label} is required.` }).trim().min(1, `${label} is required.`).max(max, `${label} must be ${max} characters or fewer.`);
/** Optional text: an empty box is saved as null, not as an empty string. */
const optional = (max = 2000) =>
  z.string().trim().max(max, `Use ${max} characters or fewer.`).nullish().transform((v) => (v === undefined ? undefined : v || null));
const loginEmail = z.string({ error: 'Email is required.' }).trim().toLowerCase().pipe(z.email('Enter a valid email address.'));
const password = z.string({ error: 'Password is required.' }).min(8, 'Use 8 characters or more for the password.').max(72, 'Use 72 characters or fewer for the password.');
const date = z.iso.date({ error: 'Choose a date.' }).transform((v) => new Date(`${v}T00:00:00.000Z`));
const uuid = z.uuid({ error: 'Choose a record from the list.' });
const blank = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v === '' ? undefined : v), schema.optional());

export const loginInput = z.object({ email: loginEmail, password: z.string({ error: 'Password is required.' }).min(1, 'Password is required.') });
export const passwordInput = z.object({ currentPassword: z.string().min(1, 'Enter your current password.'), newPassword: password });
export const userInput = z.object({ name: required('Name', 80), email: loginEmail, password, role: z.enum([Role.ADMIN, Role.TEAM]).default(Role.TEAM) });
export const userPatch = z.object({ role: z.enum([Role.ADMIN, Role.TEAM]), isActive: z.boolean(), password }).partial();

export const clientInput = z.object({
  companyName: required('Company name'),
  contactName: required('Contact name'),
  email: optional(200).refine((v) => !v || z.email().safeParse(v).success, 'Enter a valid email address.'),
  phone: optional(30).refine((v) => !v || /^\+?[\d\s()-]{6,}$/.test(v), 'Enter a valid phone number.'),
  notes: optional(),
});
export const accountInput = z.object({ name: required('Name', 80), email: loginEmail, password, projectIds: z.array(uuid).max(200).default([]) });
export const accountPatch = z.object({ isActive: z.boolean(), password }).partial();
export const archiveInput = z.object({ isArchived: z.boolean() });

export const projectInput = z.object({ title: required('Project title'), description: optional(), dueDate: z.preprocess((v) => v || null, date.nullable()), clientId: uuid });
export const accessInput = z.object({ userIds: z.array(uuid).max(200) });
export const designInput = z.object({ title: required('Design title'), description: optional() });
export const versionInput = z.object({ note: optional() });

const share = z.number().min(0).max(1);
export const feedbackInput = z.object({
  kind: z.enum(FeedbackKind), body: required('Your comment', 2000),
  x: share.nullish(), y: share.nullish(), page: z.number().int().min(1).max(5000).default(1),
}).refine((v) => (v.x == null) === (v.y == null), { error: 'Choose a spot on the design again.', path: ['x'] });
export const replyInput = z.object({ body: required('Your reply', 2000) });
export const addressedInput = z.object({ isAddressed: z.boolean() });
export const decisionInput = z.object({ status: z.enum(['CHANGES_REQUESTED', 'APPROVED', 'REJECTED'], { error: 'Choose a decision.' }), note: optional() });

export const reviewFilters = z.object({
  q: blank(z.string().trim().max(100)),
  status: blank(z.enum(ReviewStatus, { error: 'That status is not valid.' })),
  clientId: blank(uuid), projectId: blank(uuid), from: blank(date), to: blank(date),
  open: z.preprocess((v) => v === 'true', z.boolean()),
});
export type ReviewFilters = z.infer<typeof reviewFilters>;
