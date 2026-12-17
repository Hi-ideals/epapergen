import { useState } from 'react';
import Modal from '../../components/Modal';
import SettingsFields from './SettingsFields';
import { useEditor } from '../../stores/editor';
import { toast } from '../../stores/ui';
import { mergeSettings } from '@shared/pageSizes.js';

export default function PageSettingsDialog({ onClose }) {
  const { settings, updateSettings } = useEditor();
  const [draft, setDraft] = useState(settings);
  const apply = () => {
    updateSettings(mergeSettings(draft));
    toast.info('Page settings updated. Run Auto Generate to re-flow content into the new grid.');
    onClose();
  };
  return (
    <Modal title="Page settings" onClose={onClose} width="max-w-3xl"
      footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={apply}>Apply</button></>}>
      <SettingsFields value={draft} onChange={setDraft} />
    </Modal>
  );
}
