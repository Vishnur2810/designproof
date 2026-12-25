import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import type { ActivityType, ReviewStatus, User } from '@prisma/client';
import { prisma } from '../src/lib/prisma';
import { readDesign } from '../src/lib/files';

// Sample people and work. Everything is invented; the .test addresses can never receive mail.
const HOUR = 3_600_000;
const ago = (days: number, hours = 0) => new Date(Date.now() - days * 24 * HOUR + hours * HOUR);
const sample = (name: string) => {
  const buffer = fs.readFileSync(path.join(__dirname, 'samples', name));
  return readDesign({ originalname: name, buffer, size: buffer.length } as Express.Multer.File);
};

interface Note { by: User; kind?: 'REVISION' | 'COMMENT'; body: string; at?: [number, number]; page?: number; after: number; replies?: [User, string][]; addressed?: User }
interface Step { file: string; name: string; day: number; by: User; note?: string; status?: Exclude<ReviewStatus, 'PENDING_REVIEW'>; decidedBy?: User; decidedAfter?: number; decision?: string; feedback?: Note[] }

async function main() {
  if (await prisma.user.count()) return console.log('Records already exist, so no samples were added.');
  const password = process.env.DEMO_PASSWORD;
  if (!password) throw new Error('Set DEMO_PASSWORD before adding sample accounts.');
  const passwordHash = await bcrypt.hash(password, 10);

  const user = (name: string, email: string, role: 'ADMIN' | 'TEAM' | 'CLIENT', clientId?: string) =>
    prisma.user.create({ data: { name, email: `${email}@designproof.test`, role, clientId, passwordHash } });
  const maya = await user('Maya Iyer', 'admin', 'ADMIN');
  const kiran = await user('Kiran Das', 'kiran', 'TEAM');

  const client = (companyName: string, contactName: string, phone: string, notes: string) => prisma.client.create({ data: { companyName, contactName, phone, notes, email: `hello@${companyName.toLowerCase().replace(/[^a-z]+/g, '')}.example`, isSample: true, createdAt: ago(170) } });
  const saffron = await client('Saffron & Salt', 'Priya Nair', '+91 98000 00001', 'Restaurant in Fort Kochi. Priya signs off everything on the website.');
  const northbank = await client('Northbank Cycles', 'Jonas Weber', '+91 98000 00002', 'Bike shop. Prefers short copy and big type.');
  const fern = await client('Fern Clinic', 'Dr Leela Menon', '+91 98000 00003', 'Family clinic. New name from January.');
  const priya = await user('Priya Nair', 'priya', 'CLIENT', saffron.id);
  const dev = await user('Dev Thomas', 'dev', 'CLIENT', saffron.id);
  const jonas = await user('Jonas Weber', 'jonas', 'CLIENT', northbank.id);
  const leela = await user('Leela Menon', 'leela', 'CLIENT', fern.id);

  const project = async (title: string, description: string, clientId: string, people: User[], started: number, due: number) => {
    const p = await prisma.project.create({ data: { title, description, clientId, dueDate: new Date(ago(-due).toISOString().slice(0, 10)), createdAt: ago(started), access: { create: people.map((u) => ({ userId: u.id })) } } });
    await prisma.activity.create({ data: { type: 'PROJECT', projectId: p.id, userId: maya.id, summary: `created the project ${title}`, createdAt: ago(started) } });
    return p;
  };

  const design = async (projectId: string, people: User[], title: string, description: string, steps: Step[]) => {
    const d = await prisma.design.create({ data: { title, description, projectId, createdAt: ago(steps[0].day) } });
    const event = async (type: ActivityType, by: User, createdAt: Date, summary: string, link: string) => {
      await prisma.activity.create({ data: { type, projectId, designId: d.id, userId: by.id, summary, createdAt } });
      const readAt = Date.now() - createdAt.getTime() > 60 * HOUR ? createdAt : null;
      await prisma.notification.createMany({ data: [maya, kiran, ...people].filter((u) => u.id !== by.id).map((u) => ({ userId: u.id, type, link, text: `${by.name} ${summary}`, createdAt, readAt })) });
    };
    for (const [i, s] of steps.entries()) {
      const number = i + 1;
      const link = `/designs/${d.id}?v=${number}`;
      const v = await prisma.version.create({
        data: {
          ...(await sample(s.file)), fileName: s.name, number, note: s.note, designId: d.id, uploadedById: s.by.id, createdAt: ago(s.day),
          ...(s.status && { status: s.status, decidedById: s.decidedBy!.id, decidedAt: ago(s.day, s.decidedAfter), decisionNote: s.decision }),
        }, select: { id: true },
      });
      await event(number === 1 ? 'UPLOAD' : 'VERSION', s.by, ago(s.day), number === 1 ? `submitted ${title} for review` : `uploaded version ${number} of ${title}`, link);
      for (const n of s.feedback ?? []) {
        const at = ago(s.day, n.after);
        const kind = n.kind ?? 'REVISION';
        await prisma.feedback.create({
          data: {
            kind, body: n.body, x: n.at?.[0], y: n.at?.[1], page: n.page, versionId: v.id, authorId: n.by.id, createdAt: at,
            ...(n.addressed && { addressedById: n.addressed.id, addressedAt: ago(s.day, n.after + 20) }),
            replies: { create: n.replies?.map(([by, body], j) => ({ body, authorId: by.id, createdAt: ago(s.day, n.after + 2 + j) })) },
          },
        });
        await event(kind, n.by, at, `${kind === 'REVISION' ? 'asked for a change to' : 'commented on'} ${title}, version ${number}`, link);
        for (const [j, [by]] of (n.replies ?? []).entries()) await event('REPLY', by, ago(s.day, n.after + 2 + j), `replied to feedback on ${title}, version ${number}`, link);
        if (n.addressed) await event('ADDRESSED', n.addressed, ago(s.day, n.after + 20), `addressed a change request on ${title}`, link);
      }
      if (s.status) await event('DECISION', s.decidedBy!, ago(s.day, s.decidedAfter), `${{ APPROVED: 'approved', CHANGES_REQUESTED: 'requested changes to', REJECTED: 'rejected' }[s.status]} ${title}, version ${number}`, link);
    }
  };

  const site = await project('Restaurant website', 'A new site that fills tables on weeknights.', saffron.id, [priya], 24, 21);
  await design(site.id, [priya], 'Home page', 'Desktop layout, first screen and the three stories below it.', [
    { file: 'home-v1.jpg', name: 'saffron-home-v1.jpg', day: 20, by: kiran, note: 'First direction. Warm and quiet.', status: 'CHANGES_REQUESTED', decidedBy: priya, decidedAfter: 27, decision: 'Good start. It needs to feel hotter, and people must see how to book.', feedback: [
      { by: priya, body: 'The headline is hard to read on this peach. Can it be much stronger?', at: [0.27, 0.24], after: 25, addressed: kiran, replies: [[kiran, 'Yes. Version 2 moves to a deep chilli red with cream type.']] },
      { by: priya, body: 'The booking button is tiny. This is the one thing we want people to press.', at: [0.11, 0.57], after: 26, addressed: kiran },
      { by: priya, body: 'Please show the opening hours. We get calls about it every day.', at: [0.7, 0.88], after: 26, addressed: maya },
    ] },
    { file: 'home-v2.jpg', name: 'saffron-home-v2.jpg', day: 9, by: kiran, note: 'New colour, bigger booking button, opening hours added.', status: 'CHANGES_REQUESTED', decidedBy: priya, decidedAfter: 30, decision: 'So much better. Two last things.', feedback: [
      { by: priya, body: '“Food from the coast” could be any restaurant here. Can we say something about the fire?', at: [0.25, 0.24], after: 28, addressed: kiran, replies: [[maya, 'We will try a line about fire and sharing.'], [priya, 'Perfect.']] },
      { by: priya, body: 'Can the plate be bigger? It should feel like it is coming off the page.', at: [0.72, 0.5], after: 29, addressed: kiran },
    ] },
    { file: 'home-v3.jpg', name: 'saffron-home-v3.jpg', day: 1.2, by: kiran, note: 'New headline. The plate now breaks out of the frame.', feedback: [
      { by: maya, kind: 'COMMENT', body: 'The plate covers the edge of the red panel on purpose, so it feels closer.', at: [0.88, 0.62], after: 1 },
    ] },
  ]);
  await design(site.id, [priya], 'Dinner menu', 'Two pages, for print and as a download on the site.', [
    { file: 'menu.pdf', name: 'saffron-menu.pdf', day: 2.5, by: maya, note: 'Prices are from the list you sent on Monday.', feedback: [
      { by: priya, body: 'Meter coffee is ₹80 now, not ₹90.', at: [0.86, 0.62], page: 2, after: 20 },
      { by: priya, kind: 'COMMENT', body: 'I love how the dish names read. Checking the prices with the kitchen tonight.', after: 21 },
    ] },
  ]);
  // Priya has no access to this project, which shows that access is given project by project.
  const boxes = await project('Onam gift boxes', 'Packaging for the festival takeaway box.', saffron.id, [dev], 140, -110);
  await design(boxes.id, [dev], 'Feast box lid', 'Printed in one colour on the inside.', [
    { file: 'box.jpg', name: 'onam-lid.jpg', day: 132, by: maya, status: 'APPROVED', decidedBy: dev, decidedAfter: 22, decision: 'Approved for print.' },
  ]);

  const ride = await project('Gravel range launch', 'Outdoor posters and social posts for the gravel range.', northbank.id, [jonas], 100, 8);
  await design(ride.id, [jonas], 'Billboard', 'Main road, seen for about four seconds.', [
    { file: 'bill-v1.jpg', name: 'billboard-a.jpg', day: 92, by: maya, status: 'CHANGES_REQUESTED', decidedBy: jonas, decidedAfter: 45, decision: 'Too many words for a road.', feedback: [
      { by: jonas, body: 'Nobody can read this line from a car. Cut it to one price.', at: [0.3, 0.92], after: 44, addressed: maya },
      { by: jonas, body: 'Make the bike huge.', at: [0.78, 0.65], after: 44, addressed: maya },
    ] },
    { file: 'bill-v2.jpg', name: 'billboard-b.jpg', day: 78, by: maya, note: 'Two words, one price, one big bike.', status: 'APPROVED', decidedBy: jonas, decidedAfter: 5, decision: 'That is the one.' },
  ]);
  await design(ride.id, [jonas], 'Launch post', 'Square post for the first week.', [
    { file: 'post.jpg', name: 'mud-is-fun.jpg', day: 6, by: kiran, status: 'CHANGES_REQUESTED', decidedBy: jonas, decidedAfter: 26, decision: 'Great line. Fix the two notes and we post it.', feedback: [
      { by: jonas, body: 'The saddle runs into the “N”. Can they be clearly apart?', at: [0.5, 0.49], after: 24, replies: [[kiran, 'On it. I will move the bike down.']] },
      { by: jonas, body: 'It is every Saturday, not Sunday.', at: [0.28, 0.88], after: 25 },
    ] },
  ]);

  const brand = await project('New identity', 'Logo, cards and the patient app under the new name.', fern.id, [leela], 64, 30);
  await design(brand.id, [leela], 'Logo', 'Symbol and wordmark on the three brand colours.', [
    { file: 'logo-v1.jpg', name: 'fern-logo-thin.jpg', day: 58, by: kiran, status: 'CHANGES_REQUESTED', decidedBy: leela, decidedAfter: 50, decision: 'Right idea, too delicate.', feedback: [
      { by: leela, body: 'The lines will disappear on a small sign. Please make it sturdier.', at: [0.23, 0.5], after: 49, addressed: kiran },
    ] },
    { file: 'logo-v2.jpg', name: 'fern-logo-bold.jpg', day: 47, by: kiran, note: 'Heavier strokes, rounder ends.', status: 'APPROVED', decidedBy: leela, decidedAfter: 20 },
  ]);
  await design(brand.id, [leela], 'Business card', 'Two sides, matt stock.', [
    { file: 'card.jpg', name: 'fern-card.jpg', day: 33, by: maya, status: 'REJECTED', decidedBy: leela, decidedAfter: 18, decision: 'We have decided not to print cards this year.' },
  ]);
  await design(brand.id, [leela], 'Patient app', 'Home screen and booking.', [
    { file: 'app.jpg', name: 'fern-app.jpg', day: 3.4, by: kiran, note: 'Only the two screens patients use most.' },
  ]);
  console.log('Added 3 sample clients, 4 projects and 8 designs.');
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
