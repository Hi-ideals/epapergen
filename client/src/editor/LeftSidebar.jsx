import { useState } from 'react';
import { Heading, FileText, Image as ImageIcon, Megaphone, Type, LayoutTemplate, Shapes, PaintBucket, PanelTop } from 'lucide-react';
import HeadlinesPanel from './panels/HeadlinesPanel';
import ArticlesPanel from './panels/ArticlesPanel';
import ImagesPanel from './panels/ImagesPanel';
import AdsPanel from './panels/AdsPanel';
import TextPanel from './panels/TextPanel';
import TemplatesPanel from './panels/TemplatesPanel';
import HeadersPanel from './panels/HeadersPanel';
import ShapesPanel from './panels/ShapesPanel';
import BackgroundsPanel from './panels/BackgroundsPanel';

const TABS = [
  { id: 'headlines', label: 'News Headlines', short: 'Headlines', icon: Heading, C: HeadlinesPanel },
  { id: 'articles', label: 'Article Content', short: 'Articles', icon: FileText, C: ArticlesPanel },
  { id: 'images', label: 'Images', short: 'Images', icon: ImageIcon, C: ImagesPanel },
  { id: 'ads', label: 'Advertisements', short: 'Ads', icon: Megaphone, C: AdsPanel },
  { id: 'headers', label: 'Header Templates', short: 'Headers', icon: PanelTop, C: HeadersPanel },
  { id: 'templates', label: 'Page Templates', short: 'Templates', icon: LayoutTemplate, C: TemplatesPanel },
  { id: 'text', label: 'Text Elements', short: 'Text', icon: Type, C: TextPanel },
  { id: 'shapes', label: 'Shapes', short: 'Shapes', icon: Shapes, C: ShapesPanel },
  { id: 'backgrounds', label: 'Page Backgrounds', short: 'Colours', icon: PaintBucket, C: BackgroundsPanel },
];

export default function LeftSidebar(props) {
  const [tab, setTab] = useState('articles');
  const active = TABS.find((t) => t.id === tab);
  const Panel = active.C;
  return (
    <div className="flex h-full shrink-0">
      <nav className="scroll-thin flex w-[76px] flex-col items-center gap-1 overflow-y-auto bg-gradient-to-b from-navy-950 via-indigo-950 to-violet-950 py-2">
        {TABS.map((t) => (
          <button
            key={t.id} title={t.label} onClick={() => setTab(t.id)}
            className={`flex w-[66px] flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-medium leading-tight transition ${tab === t.id
              ? 'bg-gradient-to-br from-blue-500 to-violet-600 text-white shadow-lg shadow-violet-900/50'
              : 'text-indigo-200/80 hover:bg-white/10 hover:text-white'}`}
          >
            <t.icon size={20} />
            <span>{t.short}</span>
          </button>
        ))}
      </nav>
      <div className="flex w-[310px] flex-col border-r border-indigo-100 bg-white">
        <div className="panel-head">{active.label}</div>
        <div className="scroll-thin flex-1 overflow-y-auto bg-gradient-to-b from-white to-indigo-50/40 p-3.5"><Panel {...props} /></div>
      </div>
    </div>
  );
}
