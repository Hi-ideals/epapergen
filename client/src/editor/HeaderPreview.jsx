import { memo, useMemo } from 'react';
import { Stage, Layer, Group } from 'react-konva';
import { useEditor } from '../stores/editor';
import { buildPageChrome } from '@shared/headers.js';
import { fillTeaserElements } from '@shared/mastheadBuilder.js';
import { computeGeometry } from '@shared/pageSizes.js';
import { pageVars, articlePageMap } from '@shared/elements.js';
import { measurer } from '../lib/measure';
import { ElementBody } from './nodes';

const PREVIEW_W = 252;

/** Live preview of a header. Teasers are filled from the edition's articles. */
const HeaderPreview = memo(function HeaderPreview({ settings, isFront, width = PREVIEW_W, pageNumber = 5, section = 'SPORTS' }) {
  const articles = useEditor((st) => st.articles);
  const pages = useEditor((st) => st.pages);
  const g = useMemo(() => computeGeometry(settings), [settings]);
  const artPages = useMemo(() => {
    const real = articlePageMap(pages);
    const out = {};
    articles.forEach((a, i) => { out[a.id] = real[a.id] ?? (2 + (i % 10)); });
    return out;
  }, [articles, pages]);
  const chrome = useMemo(() => {
    const ch = buildPageChrome({ measurer, settings, isFront, sectionTitle: section, accent: '#15803d', pageNumber });
    return { ...ch, elements: fillTeaserElements(ch.elements, articles, artPages) };
  }, [settings, isFront, articles, artPages, section, pageNumber]);
  const vars = useMemo(() => pageVars({ settings }, isFront ? 0 : pageNumber - 1, 12, artPages), [settings, isFront, artPages, pageNumber]);
  const PREVIEW_W2 = width;
  const scale = PREVIEW_W2 / g.pageW;
  const cropH = chrome.top + 6;
  const els = chrome.elements.filter((e) => e.y < cropH);
  return (
    <Stage width={PREVIEW_W2} height={cropH * scale} scaleX={scale} scaleY={scale} listening={false}>
      <Layer listening={false}>
        <Group>
          {els.map((el) => (
            <Group key={el.id} x={el.x} y={el.y}><ElementBody el={el} vars={vars} /></Group>
          ))}
        </Group>
      </Layer>
    </Stage>
  );
});

export default HeaderPreview;
