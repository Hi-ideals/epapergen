import { insertShape, dragPayload } from '../dropActions';

const SHAPES = [
  ['rect', 'Rectangle', <rect x="4" y="8" width="40" height="28" fill="#e5e7eb" stroke="#111" />],
  ['roundRect', 'Rounded box', <rect x="4" y="8" width="40" height="28" rx="6" fill="#dbeafe" stroke="#1e3a8a" />],
  ['ellipse', 'Ellipse', <ellipse cx="24" cy="22" rx="20" ry="14" fill="#fee2e2" stroke="#b91c1c" />],
  ['box', 'Frame / box', <rect x="4" y="8" width="40" height="28" fill="none" stroke="#111" strokeWidth="1.5" />],
  ['hline', 'Hairline rule', <line x1="2" y1="22" x2="46" y2="22" stroke="#111" />],
  ['thickRule', 'Thick rule', <line x1="2" y1="22" x2="46" y2="22" stroke="#111" strokeWidth="4" />],
  ['doubleRule', 'Double rule', <><line x1="2" y1="19" x2="46" y2="19" stroke="#111" /><line x1="2" y1="25" x2="46" y2="25" stroke="#111" /></>],
  ['vline', 'Column rule', <line x1="24" y1="4" x2="24" y2="40" stroke="#111" />],
];

export default function ShapesPanel() {
  return (
    <div className="grid grid-cols-2 gap-2">
      {SHAPES.map(([id, label, svg]) => (
        <button key={id} draggable onDragStart={dragPayload('shape', id)} onClick={() => insertShape(id)}
          className="flex cursor-grab flex-col items-center gap-1 rounded-md border border-slate-200 p-2 text-[12.5px] text-slate-600 hover:border-blue-400 hover:bg-blue-50">
          <svg width="48" height="44" viewBox="0 0 48 44">{svg}</svg>{label}
        </button>
      ))}
    </div>
  );
}
