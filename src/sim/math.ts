import type { Vec3 } from './types';
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** ramène un angle dans ]-π, π] */
export const wrap = (a: number) => { a %= TAU; return a > Math.PI ? a - TAU : a <= -Math.PI ? a + TAU : a; };
/** avance de from vers to d'au plus step */
export const approach = (from: number, to: number, step: number) => (from < to ? Math.min(to, from + step) : Math.max(to, from - step));
export const turn = (yaw: number, to: number, step: number) => { const d = wrap(to - yaw); return Math.abs(d) <= step ? wrap(to) : wrap(yaw + Math.sign(d) * step); };
export const yawTo = (a: Vec3, b: Vec3) => Math.atan2(b.x - a.x, b.z - a.z);
export const dist2 = (a: Vec3, b: Vec3) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
export const flat = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
export const copy = (o: Vec3, p: Vec3) => { o.x = p.x; o.y = p.y; o.z = p.z; return o; };
export const vec = (p: Vec3): Vec3 => ({ x: p.x, y: p.y, z: p.z });
