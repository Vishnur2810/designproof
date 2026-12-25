import multer from 'multer';
import sharp from 'sharp';
import { prisma } from './prisma';
import { AppError } from './errors';

export const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } }).single('file');

const IMAGES: Record<string, string> = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };

/** Reads the type from the file's contents. The name and the type sent by the browser can be wrong or faked. */
export async function readDesign(file: Express.Multer.File | undefined) {
  if (!file) throw new AppError(400, 'Choose a file to upload.');
  // Multer reads file names as latin1, which breaks names written in other scripts.
  const fileName = Buffer.from(file.originalname, 'latin1').toString('utf8').replace(/[\\/\r\n\0]/g, '_').slice(0, 200);
  const base = { fileName, size: file.size, data: new Uint8Array(file.buffer) };
  const limit = Number(process.env.STORAGE_LIMIT_MB) || 300;
  const used = (await prisma.version.aggregate({ _sum: { size: true } }))._sum.size ?? 0;
  if (used + file.size > limit * 1024 * 1024) throw new AppError(507, 'Storage is full. Ask an admin to make space.');

  if (file.buffer.subarray(0, 1024).includes('%PDF-')) return { ...base, mimeType: 'application/pdf' };
  try {
    const image = sharp(file.buffer);
    const { format, width, height, orientation } = await image.metadata();
    const mimeType = IMAGES[format ?? ''];
    if (!mimeType || !width || !height) throw new Error('type');
    const thumb = await image.rotate().resize({ width: 720, height: 720, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
    const turned = (orientation ?? 1) > 4;
    return { ...base, mimeType, width: turned ? height : width, height: turned ? width : height, thumb: new Uint8Array(thumb) };
  } catch {
    throw new AppError(415, 'Upload a PNG, JPG, WebP, GIF or PDF file.');
  }
}
