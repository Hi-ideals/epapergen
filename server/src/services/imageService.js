import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { config } from '../config.js';
import { query, one } from '../db.js';

const MAX_ORIGINAL = 8000; // px, longest side kept for print quality
const WEB_SIZE = 1800;
const THUMB_SIZE = 360;

export const mediaUrl = (name) => (name ? `/uploads/${name}` : '');

export function mediaDto(row) {
  if (!row) return null;
  return {
    id: row.id,
    original_name: row.original_name,
    kind: row.kind,
    width: row.width,
    height: row.height,
    size_bytes: row.size_bytes,
    mime_type: row.mime_type,
    url: mediaUrl(row.web_name),
    original_url: mediaUrl(row.file_name),
    thumb_url: mediaUrl(row.thumb_name),
    created_at: row.created_at,
  };
}

/** Process an uploaded image: auto-orient, keep a high-res master, create web + thumb versions. */
export async function storeImage(buffer, originalName, userId, kind = 'photo') {
  await fs.mkdir(config.uploadsDir, { recursive: true });
  const id = crypto.randomUUID();
  const input = sharp(buffer, { failOn: 'error', limitInputPixels: 268402689 }).rotate();
  const meta = await input.metadata();
  if (!meta.width || !meta.height) throw Object.assign(new Error('Could not read image dimensions'), { status: 422 });
  const hasAlpha = !!meta.hasAlpha;
  const ext = hasAlpha ? 'png' : 'jpg';
  const masterName = `${id}.${ext}`;
  const webName = `${id}_web.${ext}`;
  const thumbName = `${id}_thumb.jpg`;
  const master = input.clone().resize({ width: MAX_ORIGINAL, height: MAX_ORIGINAL, fit: 'inside', withoutEnlargement: true });
  const fmt = (s) => (hasAlpha ? s.png({ compressionLevel: 8 }) : s.jpeg({ quality: 92, chromaSubsampling: '4:4:4', mozjpeg: true }));
  const masterInfo = await fmt(master).toFile(path.join(config.uploadsDir, masterName));
  await fmt(input.clone().resize({ width: WEB_SIZE, height: WEB_SIZE, fit: 'inside', withoutEnlargement: true }))
    .toFile(path.join(config.uploadsDir, webName));
  await input.clone().resize({ width: THUMB_SIZE, height: THUMB_SIZE, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' }).jpeg({ quality: 80 }).toFile(path.join(config.uploadsDir, thumbName));
  const r = await query(
    `INSERT INTO media_library (user_id, original_name, file_name, web_name, thumb_name, mime_type, width, height, size_bytes, kind)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [userId, originalName.slice(0, 250), masterName, webName, thumbName, hasAlpha ? 'image/png' : 'image/jpeg', masterInfo.width, masterInfo.height, masterInfo.size, kind],
  );
  return mediaDto(await one('SELECT * FROM media_library WHERE id = ?', [r.insertId]));
}

export async function deleteImageFiles(row) {
  for (const n of [row.file_name, row.web_name, row.thumb_name]) {
    if (n) await fs.rm(path.join(config.uploadsDir, n), { force: true });
  }
}

const SAFE_NAME = /^[a-f0-9-]{36}(_web)?\.(jpg|png)$/;

/** Resize a master image to the pixel width needed for print (e.g. 300 DPI), cached on disk. */
export async function printVersion(fileName, width) {
  if (!SAFE_NAME.test(fileName)) return null;
  const src = path.join(config.uploadsDir, fileName);
  try { await fs.access(src); } catch { return null; }
  const w = Math.max(16, Math.min(MAX_ORIGINAL, Math.round(Number(width) || 0)));
  const meta = await sharp(src).metadata();
  if (!w || w >= meta.width) return { path: src, type: fileName.endsWith('.png') ? 'image/png' : 'image/jpeg' };
  const cacheDir = path.join(config.uploadsDir, 'cache');
  await fs.mkdir(cacheDir, { recursive: true });
  const out = path.join(cacheDir, `${path.parse(fileName).name}_${w}${path.extname(fileName)}`);
  try { await fs.access(out); } catch {
    const s = sharp(src).resize({ width: w });
    await (fileName.endsWith('.png') ? s.png() : s.jpeg({ quality: 92, chromaSubsampling: '4:4:4' })).toFile(out);
  }
  return { path: out, type: fileName.endsWith('.png') ? 'image/png' : 'image/jpeg' };
}
