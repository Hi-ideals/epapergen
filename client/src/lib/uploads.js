import { api, errorMessage } from '../api/client';

const IMAGE_EXT = /\.(jpe?g|png|webp|gif|tiff?|avif)$/i;
const MAX_MB = 25;
const BATCH = 8;

/** Keep only image files (folders also contain other files). */
export function imageFiles(fileList) {
  return Array.from(fileList || []).filter((f) => (f.type ? f.type.startsWith('image/') : IMAGE_EXT.test(f.name)) && IMAGE_EXT.test(f.name));
}

/**
 * Upload many images in small batches with progress.
 * onProgress({ done, total, name }) is called after every batch.
 * Returns { uploaded: [media], failed: [{ name, reason }], skipped: [{ name, reason }] }.
 */
export async function uploadMany(fileList, { kind = 'photo', onProgress } = {}) {
  const all = Array.from(fileList || []);
  const files = imageFiles(all);
  const skipped = all.filter((f) => !files.includes(f)).map((f) => ({ name: f.name, reason: 'not an image' }));
  const ok = files.filter((f) => {
    if (f.size > MAX_MB * 1024 * 1024) { skipped.push({ name: f.name, reason: `larger than ${MAX_MB} MB` }); return false; }
    return true;
  });
  const uploaded = [];
  const failed = [];
  let done = 0;
  onProgress?.({ done, total: ok.length, name: '' });
  for (let i = 0; i < ok.length; i += BATCH) {
    const batch = ok.slice(i, i + BATCH);
    const send = async (list) => {
      const fd = new FormData();
      for (const f of list) fd.append('files', f, f.name);
      fd.append('kind', kind);
      const { data } = await api.post('/media', fd);
      return data;
    };
    try {
      uploaded.push(...(await send(batch)));
    } catch {
      // one bad file should not stop the others: retry this batch one by one
      for (const f of batch) {
        try { uploaded.push(...(await send([f]))); } catch (e) { failed.push({ name: f.name, reason: errorMessage(e) }); }
      }
    }
    done += batch.length;
    onProgress?.({ done, total: ok.length, name: batch[batch.length - 1]?.name || '' });
  }
  return { uploaded, failed, skipped };
}

export function uploadSummary({ uploaded, failed, skipped }) {
  const parts = [`${uploaded.length} image${uploaded.length === 1 ? '' : 's'} uploaded`];
  if (failed.length) parts.push(`${failed.length} failed (${failed.slice(0, 3).map((f) => f.name).join(', ')}${failed.length > 3 ? '…' : ''})`);
  if (skipped.length) parts.push(`${skipped.length} skipped (${[...new Set(skipped.map((s) => s.reason))].join(', ')})`);
  return parts.join(' · ');
}
