import { insertText, dragPayload } from '../dropActions';
import { TEXT_PRESETS } from '@shared/elements.js';
import { fontStack } from '@shared/fonts.js';

const ITEMS = [
  ['headline', 'Headline', 22], ['subheadline', 'Subheadline', 14], ['kicker', 'KICKER / SECTION', 11], ['body', 'Body text paragraph', 12],
  ['byline', 'Byline', 11], ['caption', 'Photo caption', 11], ['quote', '“Pull quote”', 16], ['label', 'Text label', 12],
  ['jump', 'Continued on Page…', 11], ['pageNumber', 'Page number {page}', 11], ['date', 'Issue date {date}', 11], ['masthead', 'Masthead {paper}', 22],
];

export default function TextPanel() {
  return (
    <div>
      <p className="mb-3 text-[12.5px] text-slate-500">Click to add or drag onto the page. Double-click a text frame to edit. Tokens like <code>{'{page}'}</code>, <code>{'{pages}'}</code>, <code>{'{date}'}</code>, <code>{'{paper}'}</code> update automatically.</p>
      <div className="space-y-1.5">
        {ITEMS.map(([role, label, size]) => {
          const p = TEXT_PRESETS[role] || TEXT_PRESETS.label;
          return (
            <button key={role} draggable onDragStart={dragPayload('text', role)} onClick={() => insertText(role)}
              className="block w-full cursor-grab rounded-md border border-slate-200 px-3 py-2 text-left hover:border-blue-400 hover:bg-blue-50"
              style={{ fontFamily: fontStack(p.fontFamily), fontWeight: p.fontWeight, fontStyle: p.italic ? 'italic' : 'normal', fontSize: size, color: p.color, letterSpacing: p.letterSpacing }}>
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
