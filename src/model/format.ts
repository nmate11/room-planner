export const f1 = (n: number) => (Math.round(n * 10) / 10).toString();

export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const m = (v: number) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
  return '#' + [m(r), m(g), m(b)].map(v => v.toString(16).padStart(2, '0')).join('');
}

export const fileName = (n: unknown) => String(n ?? '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'layout';

export const polyD = (S: [number, number][]) => 'M' + S.map(p => p.map(v => +v.toFixed(2)).join(' ')).join('L') + 'Z';
