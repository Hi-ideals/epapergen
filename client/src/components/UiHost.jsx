import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import { useUI } from '../stores/ui';
import Modal from './Modal';

const ICONS = { success: CheckCircle2, error: XCircle, warning: AlertTriangle, info: Info };
const COLORS = { success: 'border-green-500', error: 'border-red-500', warning: 'border-amber-500', info: 'border-blue-500' };
const ICOLORS = { success: 'text-green-600', error: 'text-red-600', warning: 'text-amber-600', info: 'text-blue-600' };

export default function UiHost() {
  const { toasts, dismiss, confirmState, closeConfirm } = useUI();
  return (
    <>
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-96 flex-col gap-2">
        {toasts.map((t) => {
          const I = ICONS[t.type] || Info;
          return (
            <div key={t.id} className={`pointer-events-auto flex items-start gap-2 rounded-lg border-l-4 bg-white p-3 text-sm shadow-lg ${COLORS[t.type]}`}>
              <I size={18} className={`mt-0.5 shrink-0 ${ICOLORS[t.type]}`} />
              <div className="flex-1 whitespace-pre-line">{t.message}</div>
              <button onClick={() => dismiss(t.id)} className="text-slate-400 hover:text-slate-700"><X size={16} /></button>
            </div>
          );
        })}
      </div>
      {confirmState && (
        <Modal title={confirmState.title} onClose={() => closeConfirm(false)} width="max-w-md"
          footer={<>
            <button className="btn-secondary" onClick={() => closeConfirm(false)}>Cancel</button>
            <button autoFocus className={confirmState.danger ? 'btn-danger' : 'btn-primary'} onClick={() => closeConfirm(true)}>{confirmState.confirmText}</button>
          </>}>
          <p className="text-sm text-slate-600 whitespace-pre-line">{confirmState.message}</p>
        </Modal>
      )}
    </>
  );
}
