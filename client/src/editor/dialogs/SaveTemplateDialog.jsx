import { useState } from 'react';
import Modal from '../../components/Modal';
import Spinner from '../../components/Spinner';
import { useEditor } from '../../stores/editor';
import { api, errorMessage } from '../../api/client';
import { toast } from '../../stores/ui';
import { computeGeometry } from '@shared/pageSizes.js';

/**
 * Converts the current page into a reusable template: every article block becomes a slot
 * (in content-area fractions, ordered top-left first so priority 1 fills the first slot);
 * non-article, non-generated elements (rules, boxes, labels) become fixed decorations.
 */
export function pageToTemplateConfig(page, settings) {
  const g = computeGeometry(settings);
  const groups = new Map();
  for (const el of page.elements) {
    if (!el.groupId || !el.articleId) continue;
    const b = groups.get(el.groupId) || { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    b.x0 = Math.min(b.x0, el.x); b.y0 = Math.min(b.y0, el.y); b.x1 = Math.max(b.x1, el.x + el.width); b.y1 = Math.max(b.y1, el.y + el.height);
    groups.set(el.groupId, b);
  }
  const top = Math.min(g.contentY + g.contentH, ...[...groups.values()].map((b) => b.y0));
  const H = g.contentY + g.contentH - top;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const slots = [...groups.values()]
    .sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0)
    .map((b, i) => ({
      x0: clamp01((b.x0 - g.contentX) / g.contentW), x1: clamp01((b.x1 - g.contentX) / g.contentW),
      y0: clamp01((b.y0 - top) / H), y1: clamp01((b.y1 - top + 10) / H), role: i === 0 ? 'lead' : 'story',
    }));
  const decorations = page.elements.filter((e) => !e.chrome && !e.articleId && e.type !== 'ad');
  return {
    mode: 'news', front: !!page.is_front, columns: g.cols, slots, decorations,
    style: { background: page.background?.color || '#ffffff' },
  };
}

export default function SaveTemplateDialog({ onClose }) {
  const { pages, current, settings, refresh } = useEditor();
  const [name, setName] = useState(`${pages[current].name} template`);
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const config = pageToTemplateConfig(pages[current], settings);
  const save = async () => {
    setBusy(true);
    try {
      await api.post('/templates', { name, description: description || `${config.slots.length} story slots, ${config.columns} columns`, category: 'custom', config });
      await refresh('templates');
      toast.success('Template saved');
      onClose();
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <Modal title="Save page as template" onClose={onClose} width="max-w-md"
      footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={save} disabled={busy || !name}>{busy && <Spinner size={15} />}Save template</button></>}>
      <div className="space-y-3">
        <div><label className="label">Name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><label className="label">Description</label><input className="input" value={description} onChange={(e) => setDescription(e.target.value)} /></div>
        <p className="text-xs text-slate-500">
          Found <b>{config.slots.length}</b> article block(s) → story slots and <b>{config.decorations.length}</b> decoration element(s).
          When used, slots are filled by priority (first slot = highest priority) and remaining stories continue automatically on new pages.
        </p>
        {!config.slots.length && <p className="rounded bg-amber-50 p-2 text-xs text-amber-800">This page has no placed articles. Place or auto-generate articles first so their blocks become slots.</p>}
      </div>
    </Modal>
  );
}
