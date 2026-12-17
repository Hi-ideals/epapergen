import { PX_PER_MM } from '@shared/pageSizes.js';
export const toMm = (px) => Math.round((px / PX_PER_MM) * 10) / 10;
export const fromMm = (mm) => Number(mm) * PX_PER_MM;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
