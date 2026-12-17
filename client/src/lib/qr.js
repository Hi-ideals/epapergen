import QRCode from 'qrcode';

/** QR matrix as an array of '0101…' strings (stored in settings, drawn by editor + PDF). */
export function qrModules(text) {
  if (!text) return null;
  try {
    const { modules } = QRCode.create(String(text), { errorCorrectionLevel: 'M' });
    const rows = [];
    for (let r = 0; r < modules.size; r++) {
      let row = '';
      for (let c = 0; c < modules.size; c++) row += modules.get(r, c) ? '1' : '0';
      rows.push(row);
    }
    return rows;
  } catch {
    return null;
  }
}

/** Make sure a masthead config using a QR zone has a generated code. */
export function ensureQr(masthead) {
  const L = masthead.layout || {};
  const q = masthead.data?.qr || {};
  if ((L.left === 'qr' || L.right === 'qr') && !q.modules?.length && q.text) {
    return { ...masthead, data: { ...masthead.data, qr: { ...q, modules: qrModules(q.text) } } };
  }
  return masthead;
}
