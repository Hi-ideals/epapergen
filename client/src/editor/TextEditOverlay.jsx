import { useMemo, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { useEditor } from '../stores/editor';
import RichTextEditor from '../components/RichTextEditor';
import { htmlToParagraphs, paragraphsToHtml } from '@shared/richText.js';
import { fontStack } from '@shared/fonts.js';

/** In-place editor shown over a text element on double-click. */
export default function TextEditOverlay({ zoom, pad }) {
  const { pages, current, editingTextId, updateElements, setEditingText } = useEditor();
  const el = pages[current]?.elements.find((e) => e.id === editingTextId);
  const story = el?.threadId && Array.isArray(el.threadParagraphs);
  const initial = useMemo(() => (el ? paragraphsToHtml(story ? el.threadParagraphs : el.paragraphs) : ''), [editingTextId]); // eslint-disable-line react-hooks/exhaustive-deps
  const [html, setHtml] = useState(initial);
  const htmlRef = useRef(initial);
  if (!el) return null;
  const commit = () => {
    const paras = htmlToParagraphs(htmlRef.current);
    if (story) {
      // the story flows through all its columns: update the text of every frame of the thread
      const ids = pages[current].elements.filter((e) => e.threadId === el.threadId).map((e) => e.id);
      updateElements(ids, { threadParagraphs: paras });
      setTimeout(() => useEditor.getState().autoFitStories(), 0);
    } else updateElements([el.id], { paragraphs: paras });
    setEditingText(null);
  };
  const fs = Math.max(11, el.fontSize * zoom);
  return (
    <div
      className="absolute z-20 rounded-md shadow-2xl ring-2 ring-blue-500"
      style={{ left: (el.x + pad) * zoom, top: (el.y + pad) * zoom, width: Math.max(260, el.width * zoom) }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <RichTextEditor
        compact autoFocus value={html}
        onChange={(v) => { htmlRef.current = v; setHtml(v); }}
        minHeight={Math.max(40, el.height * zoom)}
        style={{ fontFamily: fontStack(el.fontFamily), fontSize: fs, lineHeight: el.lineHeight, color: el.color, textAlign: (el.align || '').startsWith('justify') ? 'left' : el.align, fontWeight: el.fontWeight, fontStyle: el.italic ? 'italic' : 'normal', maxHeight: 480 }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') { e.preventDefault(); setEditingText(null); }
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); commit(); }
          e.stopPropagation();
        }}
      />
      <div className="flex items-center justify-end gap-1 rounded-b-md bg-white px-2 py-1 text-[12.5px] text-slate-500">
        <span className="mr-auto">{story ? 'Whole story (flows through all its columns) · ' : ''}Ctrl+Enter to apply · Esc to cancel</span>
        <button className="btn-secondary !px-2 !py-0.5 text-xs" onClick={() => setEditingText(null)}><X size={13} /> Cancel</button>
        <button className="btn-primary !px-2 !py-0.5 text-xs" onClick={commit}><Check size={13} /> Apply</button>
      </div>
    </div>
  );
}
