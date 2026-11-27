export const json = (corpo, status = 200, extra = {}) => new Response(JSON.stringify(corpo), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra }
});
export const digits = (s) => String(s || '').replace(/\D+/g, '');
export function cpfValido(v) {
  const c = digits(v);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  for (const n of [9, 10]) {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(c[i]) * (n + 1 - i);
    if (((s * 10) % 11) % 10 !== Number(c[n])) return false;
  }
  return true;
}
export const siteUrl = (req) => (process.env.SITE_URL || process.env.URL || new URL(req.url).origin).replace(/\/$/, '');
