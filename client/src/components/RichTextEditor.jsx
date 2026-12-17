import { useEffect, useRef } from 'react';
import { Bold, Italic, Underline, Eraser, Pilcrow } from 'lucide-react';
import { sanitizeHtml } from '@shared/richText.js';

/**
 * Small, dependency-free rich text editor (contenteditable) limited to the formats the
 * layout engine supports: paragraphs, bold, italic, underline. Pasted content is cleaned.
 */
export default function RichTextEditor({ value, onChange, placeholder = 'Write the article…', minHeight = 220, style, autoFocus, onKeyDown, compact }) {
  const ref = useRef(null);
  const last = useRef(null);
  useEffect(() => {
    if (ref.current && value !== last.current) {
      ref.current.innerHTML = value || '';
      last.current = value;
    }
  }, [value]);
  useEffect(() => {
    if (autoFocus && ref.current) {
      ref.current.focus();
      const r = document.createRange();
      r.selectNodeContents(ref.current);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
    }
  }, [autoFocus]);
  const emit = () => {
    const html = ref.current.innerHTML;
    last.current = html;
    onChange?.(html);
  };
  const cmd = (c) => (e) => {
    e.preventDefault();
    document.execCommand(c, false, null);
    emit();
  };
  const onPaste = (e) => {
    e.preventDefault();
    const html = e.clipboardData.getData('text/html');
    const text = e.clipboardData.getData('text/plain');
    const clean = html ? sanitizeHtml(html) : text.split(/\r?\n/).map((l) => `<p>${l.replace(/&/g, '&amp;').replace(/</g, '&lt;') || '<br>'}</p>`).join('');
    document.execCommand('insertHTML', false, clean);
    emit();
  };
  const B = ({ onMouseDown, title, children }) => (
    <button type="button" title={title} onMouseDown={onMouseDown} className="rounded p-1.5 text-slate-600 hover:bg-slate-200">{children}</button>
  );
  return (
    <div className="rte overflow-hidden rounded-md border border-slate-300 bg-white focus-within:border-blue-500">
      <div className="flex items-center gap-0.5 border-b border-slate-200 bg-slate-50 px-1 py-0.5">
        <B title="Bold (Ctrl+B)" onMouseDown={cmd('bold')}><Bold size={15} /></B>
        <B title="Italic (Ctrl+I)" onMouseDown={cmd('italic')}><Italic size={15} /></B>
        <B title="Underline (Ctrl+U)" onMouseDown={cmd('underline')}><Underline size={15} /></B>
        <B title="New paragraph" onMouseDown={(e) => { e.preventDefault(); document.execCommand('insertParagraph'); emit(); }}><Pilcrow size={15} /></B>
        <B title="Clear formatting" onMouseDown={cmd('removeFormat')}><Eraser size={15} /></B>
        {!compact && <span className="ml-auto pr-2 text-[11.5px] text-slate-400">Kannada / Hindi / English Unicode supported</span>}
      </div>
      <div
        ref={ref} contentEditable suppressContentEditableWarning data-placeholder={placeholder}
        className="scroll-thin overflow-y-auto px-3 py-2 text-sm leading-relaxed outline-none"
        style={{ minHeight, maxHeight: compact ? undefined : 420, fontFamily: "'Noto Serif', 'Noto Serif Kannada', 'Noto Serif Devanagari', serif", ...style }}
        onInput={emit} onBlur={emit} onPaste={onPaste} onKeyDown={onKeyDown}
      />
    </div>
  );
}
