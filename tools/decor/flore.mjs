// Atlas « flore » (1024 × 1024, transparent) dessiné en SVG : roseaux, quenouilles, nénuphars, lotus, palme, blé, brindilles, tournesol.
// Cases de 256 px : colonne, ligne → voir FLORE dans perso.py (mêmes noms).
import sharp from 'sharp';
let graine = 987654; const R = () => (graine = (graine * 16807) % 2147483647) / 2147483647, r = (a, b) => a + (b - a) * R();
const g = (id, a, b, c = b, v = 'x1="0" y1="1" x2="0" y2="0"') => `<linearGradient id="${id}" ${v}><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
let s = '';
const lame = (x, y, l, w, dx, fill, nerv) => `<path d="M${x - w} ${y} Q${x - w + dx * 0.3} ${y - l * 0.6} ${x + dx} ${y - l} Q${x + w + dx * 0.35} ${y - l * 0.55} ${x + w} ${y}Z" fill="${fill}"/>` + (nerv ? `<path d="M${x} ${y} Q${x + dx * 0.32} ${y - l * 0.6} ${x + dx} ${y - l}" stroke="${nerv}" stroke-width="${w * 0.28}" fill="none" opacity=".55"/>` : '');
// (0,0)-(0,1) touffe de roseaux 256 × 512
for (let i = 0; i < 15; i++) s += lame(34 + i * 13.4, 512, r(300, 490), r(7, 12), r(-46, 46), i % 3 ? 'url(#ros)' : 'url(#ros2)', '#d6dc8c');
// (1,0)-(1,1) quenouilles 256 × 512
for (const [x, h, d] of [[330, 400, -14], [385, 470, 6], [440, 360, 22]]) s += `<path d="M${x} 512 Q${x + d * 0.3} ${512 - h * 0.6} ${x + d} ${512 - h}" stroke="url(#tige)" stroke-width="9" fill="none"/><path d="M${x + d} ${512 - h - 22}v30" stroke="#b9a35e" stroke-width="5"/><rect x="${x + d - 13}" y="${512 - h + 6}" width="26" height="96" rx="13" fill="url(#quen)"/><rect x="${x + d - 8}" y="${512 - h + 14}" width="6" height="76" rx="3" fill="#a86f3f" opacity=".7"/>`;
for (let i = 0; i < 6; i++) s += lame(r(300, 470), 512, r(200, 330), r(6, 10), r(-50, 50), 'url(#ros)', '#d6dc8c');
// (2,0) nénuphar, (3,0) lotus
s += `<path d="M640 128 L700 22 A118 118 0 1 1 590 20 Z" fill="url(#nen)" stroke="#2f5a24" stroke-width="5"/>`;
for (let a = 0; a < 12; a++) { const t = -0.9 + a * 0.41 + Math.PI / 2 - 0.6; s += `<path d="M640 130 L${640 + 104 * Math.cos(t)} ${134 + 104 * Math.sin(t)}" stroke="#b6d47a" stroke-width="3.5" opacity=".6"/>`; }
for (const [n, l, c] of [[9, 116, '#e79bb4'], [8, 90, '#f3bfcf'], [6, 62, '#fbe3ea']]) for (let i = 0; i < n; i++) s += `<path transform="rotate(${i * 360 / n + n * 7} 896 128)" d="M896 128 C${896 - 34} ${128 - l * 0.45} ${896 - 16} ${128 - l * 0.9} 896 ${128 - l} C${896 + 16} ${128 - l * 0.9} ${896 + 34} ${128 - l * 0.45} 896 128Z" fill="${c}" stroke="#c9708f" stroke-width="2.5"/>`;
s += `<circle cx="896" cy="128" r="22" fill="#f2c14a"/><circle cx="896" cy="128" r="11" fill="#d99a2b"/>`;
// (2,1)-(3,1) palme couchée 512 × 256, base à gauche
for (let i = 0; i < 46; i++) { const u = i / 45, x = 530 + u * 440, l = 118 * Math.sin(Math.PI * (0.13 + 0.80 * u)) ** 0.7, a = 34 - 22 * u; for (const k of [-1, 1]) s += `<path transform="rotate(${k * (90 - a)} ${x} 384)" d="M${x} ${384 - 5} Q${x + l * 0.6} ${384 - 9} ${x + l} 384 Q${x + l * 0.6} ${384 + 7} ${x} ${384 + 5}Z" fill="${i % 3 ? 'url(#palm)' : '#6f9a3c'}"/>`; }
s += `<path d="M514 384 H980" stroke="#a9b35c" stroke-width="8" stroke-linecap="round"/>`;
// (0,2)-(0,3) blé 256 × 512
for (let i = 0; i < 13; i++) { const x = 34 + i * 15.6, h = r(320, 440), d = r(-14, 14), y = 1024 - h; s += `<path d="M${x} 1024 Q${x} ${1024 - h * 0.6} ${x + d} ${y}" stroke="${i % 2 ? '#c9a045' : '#b58a34'}" stroke-width="5" fill="none"/>`;
  for (let k = 0; k < 7; k++) for (const e of [-1, 1]) s += `<ellipse transform="rotate(${e * 26 + d * 0.5} ${x + d + e * 6} ${y - 40 + k * 12})" cx="${x + d + e * 6}" cy="${y - 40 + k * 12}" rx="5.5" ry="11" fill="${k % 2 ? '#e9c25c' : '#d9a73d'}"/>`;
  for (let k = 0; k < 5; k++) s += `<path d="M${x + d} ${y - 36 + k * 8} l${(k - 2) * 7} -42" stroke="#f0d689" stroke-width="1.8"/>`; }
for (let i = 0; i < 6; i++) s += lame(r(40, 216), 1024, r(150, 260), r(5, 8), r(-60, 60), '#b39a48');
// (1,2)-(1,3) brindilles sèches 256 × 512
const br = (x, y, a, l, w) => { if (l < 14) return; const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; s += `<path d="M${x} ${y}L${X} ${Y}" stroke="${w > 4 ? '#6d5236' : '#8d6f49'}" stroke-width="${w}" stroke-linecap="round"/>`; const n = l > 60 ? 3 : 2; for (let i = 0; i < n; i++) br(X, Y, a + r(-0.55, 0.55) + (384 - X) * 0.0035, l * r(0.6, 0.84), w * 0.66); };
for (let i = 0; i < 6; i++) br(384 + r(-14, 14), 1020, -Math.PI / 2 + (i - 2.5) * 0.17, r(88, 112), 9);
// (2,2) tournesol, (3,2) toile d'araignée, (2,3)-(3,3) fougère haute couchée
for (const [n, l, c] of [[20, 120, '#e0961f'], [18, 106, '#f7c531']]) for (let i = 0; i < n; i++) s += `<path transform="rotate(${i * 360 / n + n} 640 640)" d="M640 600 Q${640 - 20} ${640 - l * 0.7} 640 ${640 - l} Q660 ${640 - l * 0.7} 640 600Z" fill="${c}"/>`;
s += `<circle cx="640" cy="640" r="52" fill="#5b3617"/><circle cx="640" cy="640" r="36" fill="#7a4a20"/><circle cx="640" cy="640" r="18" fill="#4a2a10"/>`;
for (let i = 0; i < 9; i++) s += `<path transform="rotate(${i * 40} 896 640)" d="M896 640V520" stroke="#eef0ec" stroke-width="4"/>`;
for (let k = 1; k < 7; k++) { let d = ''; for (let i = 0; i <= 9; i++) { const a = (i * 40 - 90) * Math.PI / 180, b = a - 0.35, q = k * 19; d += i ? ` Q${896 + q * 0.82 * Math.cos(b)} ${640 + q * 0.82 * Math.sin(b)} ${896 + q * Math.cos(a)} ${640 + q * Math.sin(a)}` : `M${896 + q * Math.cos(a)} ${640 + q * Math.sin(a)}`; } s += `<path d="${d}" stroke="#eef0ec" stroke-width="3" fill="none"/>`; }
for (let i = 0; i < 30; i++) { const u = i / 29, x = 524 + u * 480, l = 112 * (1 - u) ** 0.8 + 8; for (const k of [-1, 1]) s += `<path transform="rotate(${k * 68} ${x} 896)" d="M${x} 889 Q${x + l * 0.7} 884 ${x + l} 896 Q${x + l * 0.6} 910 ${x} 903Z" fill="${i % 2 ? 'url(#fou)' : '#4f8a35'}"/>`; }
s += `<path d="M514 896H1014" stroke="#9fbf62" stroke-width="6"/>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><defs>${g('ros', '#3f5a24', '#7d9440', '#c5bd62')}${g('ros2', '#4c6628', '#93a34a', '#dccb78')}${g('tige', '#55702c', '#90a24a', '#b3a558')}${g('quen', '#4a2a14', '#7a4a26', '#8d5a30')}${g('nen', '#3c7230', '#5f9c40', '#86bd52', 'x1="0" y1="1" x2="1" y2="0"')}${g('palm', '#4f7d2e', '#6fa03c', '#a5bd58', 'x1="0" y1="0" x2="1" y2="0"')}${g('fou', '#3f7a2c', '#63a03f', '#8fc256', 'x1="0" y1="0" x2="1" y2="0"')}</defs>${s}</svg>`;
await sharp(Buffer.from(svg)).png().toFile(process.argv[2]);
