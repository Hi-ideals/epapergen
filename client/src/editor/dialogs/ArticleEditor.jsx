import { useState } from 'react';
import { ImagePlus, X, Trash2 } from 'lucide-react';
import Modal from '../../components/Modal';
import Spinner from '../../components/Spinner';
import RichTextEditor from '../../components/RichTextEditor';
import MediaPicker from './MediaPicker';
import { useEditor } from '../../stores/editor';
import { api, errorMessage, assetUrl } from '../../api/client';
import { toast } from '../../stores/ui';
import { PRIORITY_LABELS } from '../panels/HeadlinesPanel';
import { htmlToParagraphs, paragraphsWordCount } from '@shared/richText.js';

export default function ArticleEditor({ article, onClose }) {
  const { categories, media, projectId, refresh } = useEditor();
  const isNew = !article.id;
  const [f, setF] = useState({
    headline: article.headline || '', subheadline: article.subheadline || '', short_description: article.short_description || '',
    content_html: article.content_html || '', featured_image_id: article.featured_image_id || null,
    additional_images: (article.additional_images || []).map((i) => ({ media_id: i.media_id, caption: i.caption || '', credit: i.credit || '' })),
    image_caption: article.image_caption || '', image_credit: article.image_credit || '', author_name: article.author_name || '',
    category_id: article.category_id || '', priority: article.priority || 3, language: article.language || 'auto', sort_order: article.sort_order || 0,
  });
  const [picker, setPicker] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));
  const mediaById = (id) => media.find((m) => m.id === id);
  const featured = mediaById(f.featured_image_id) || (article.featured_image?.id === f.featured_image_id ? article.featured_image : null);
  const words = paragraphsWordCount(htmlToParagraphs(f.content_html));

  const save = async () => {
    if (!f.headline.trim()) return toast.warn('Headline is required');
    setBusy(true);
    const body = { ...f, project_id: projectId, category_id: f.category_id ? Number(f.category_id) : null, priority: Number(f.priority) };
    try {
      if (isNew) await api.post('/articles', body);
      else await api.put(`/articles/${article.id}`, body);
      await refresh('articles');
      toast.success(isNew ? 'Article created' : 'Article updated');
      onClose();
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };

  return (
    <Modal title={isNew ? 'New article' : 'Edit article'} onClose={onClose} width="max-w-5xl"
      footer={<><span className="mr-auto self-center text-xs text-slate-500">{words} words in body</span><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={save} disabled={busy}>{busy && <Spinner size={15} />}Save article</button></>}>
      <div className="grid grid-cols-3 gap-5">
        <div className="col-span-2 space-y-3">
          <div><label className="label">Main headline *</label><textarea className="input text-base font-semibold" rows={2} value={f.headline} onChange={set('headline')} /></div>
          <div><label className="label">Subheadline</label><input className="input" value={f.subheadline} onChange={set('subheadline')} /></div>
          <div><label className="label">Short description (used when there is no body text)</label><textarea className="input" rows={2} value={f.short_description} onChange={set('short_description')} /></div>
          <div><label className="label">Full article content</label><RichTextEditor value={f.content_html} onChange={set('content_html')} minHeight={260} /></div>
        </div>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div><label className="label">Category</label>
              <select className="input" value={f.category_id || ''} onChange={set('category_id')}><option value="">—</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div><label className="label">Priority</label>
              <select className="input" value={f.priority} onChange={set('priority')}>{Object.entries(PRIORITY_LABELS).map(([k, v]) => <option key={k} value={k}>{k} · {v}</option>)}</select></div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div><label className="label">Author name</label><input className="input" value={f.author_name} onChange={set('author_name')} /></div>
            <div><label className="label">Language</label>
              <select className="input" value={f.language} onChange={set('language')}><option value="auto">Auto-detect</option><option value="en">English</option><option value="kn">ಕನ್ನಡ Kannada</option><option value="hi">हिन्दी Hindi</option></select></div>
          </div>
          <div>
            <label className="label">Featured image</label>
            {featured ? (
              <div className="relative"><img src={assetUrl(featured.thumb_url || featured.url)} className="h-36 w-full rounded-md object-cover" alt="" />
                <button className="absolute right-1 top-1 rounded bg-white/90 p-1 text-red-600" onClick={() => setF((x) => ({ ...x, featured_image_id: null }))}><X size={14} /></button></div>
            ) : <button className="btn-secondary w-full" onClick={() => setPicker('featured')}><ImagePlus size={15} />Choose featured image</button>}
            {featured && <button className="mt-1 text-xs text-blue-600 hover:underline" onClick={() => setPicker('featured')}>Replace</button>}
          </div>
          <div><label className="label">Image caption</label><textarea className="input" rows={2} value={f.image_caption} onChange={set('image_caption')} /></div>
          <div><label className="label">Image credit</label><input className="input" value={f.image_credit} onChange={set('image_credit')} /></div>
          <div>
            <label className="label">Additional images ({f.additional_images.length})</label>
            <div className="space-y-2">
              {f.additional_images.map((ai, i) => {
                const m = mediaById(ai.media_id);
                return (
                  <div key={`${ai.media_id}-${i}`} className="flex gap-2 rounded border border-slate-200 p-1.5">
                    {m && <img src={assetUrl(m.thumb_url)} className="h-12 w-14 rounded object-cover" alt="" />}
                    <div className="flex-1 space-y-1">
                      <input className="input-sm" placeholder="Caption" value={ai.caption} onChange={(e) => setF((x) => ({ ...x, additional_images: x.additional_images.map((y, j) => (j === i ? { ...y, caption: e.target.value } : y)) }))} />
                      <input className="input-sm" placeholder="Credit" value={ai.credit} onChange={(e) => setF((x) => ({ ...x, additional_images: x.additional_images.map((y, j) => (j === i ? { ...y, credit: e.target.value } : y)) }))} />
                    </div>
                    <button className="text-red-600" onClick={() => setF((x) => ({ ...x, additional_images: x.additional_images.filter((_, j) => j !== i) }))}><Trash2 size={14} /></button>
                  </div>
                );
              })}
              <button className="btn-secondary w-full" onClick={() => setPicker('additional')}><ImagePlus size={15} />Add images</button>
            </div>
          </div>
        </div>
      </div>
      {picker === 'featured' && <MediaPicker onClose={() => setPicker(null)} onSelect={(m) => { setF((x) => ({ ...x, featured_image_id: m.id })); setPicker(null); }} />}
      {picker === 'additional' && <MediaPicker multiple onClose={() => setPicker(null)} onSelect={(ms) => { setF((x) => ({ ...x, additional_images: [...x.additional_images, ...ms.map((m) => ({ media_id: m.id, caption: '', credit: '' }))] })); setPicker(null); }} />}
    </Modal>
  );
}
