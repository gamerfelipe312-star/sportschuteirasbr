// Cliente da API VenoPag (https://venopagments.com/docs/). Credenciais SOMENTE em variáveis de ambiente do servidor.
import crypto from 'node:crypto';

const BASE = (process.env.VENOPAG_BASE_URL || 'https://venopagments.com').replace(/\/$/, '');

export function credenciais() {
  const id = process.env.VENOPAG_CLIENT_ID;
  const secret = process.env.VENOPAG_CLIENT_SECRET;
  if (!id || !secret) return null;
  return { 'X-Client-Id': id, 'X-Client-Secret': secret };
}

async function chamar(caminho, opts) {
  const h = credenciais();
  if (!h) throw Object.assign(new Error('Gateway não configurado (VENOPAG_CLIENT_ID / VENOPAG_CLIENT_SECRET).'), { codigo: 'sem_credenciais' });
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch(`${BASE}${caminho}`, { ...opts, headers: { ...h, Accept: 'application/json', ...(opts.headers || {}) }, signal: ctl.signal });
    if (r.status === 429) throw Object.assign(new Error('Gateway com limite de requisições. Tente novamente.'), { codigo: 'rate_limit' });
    const j = await r.json().catch(() => null);
    // a API responde 200 mesmo em erro de negócio: vale o campo "ok" (código em X-App-Error-Code)
    if (!j || j.ok === false) {
      throw Object.assign(new Error((j && (j.error || j.message)) || 'Resposta inválida do gateway.'), { codigo: r.headers.get('X-App-Error-Code') || 'gateway' });
    }
    return j;
  } finally { clearTimeout(t); }
}

export const criarCobranca = (corpo) => chamar('/api/cashin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
export const consultar = (requestNumber) => chamar(`/api/consult-transaction?request_number=${encodeURIComponent(requestNumber)}`, { method: 'GET' });

// assinatura do webhook: "t=<timestamp>,v1=<hex>", HMAC-SHA256 de "<t>.<corpo bruto>" com o segredo whsec_...
export function assinaturaValida(corpoBruto, cabecalho, segredo, agora = Date.now()) {
  if (!cabecalho || !segredo) return false;
  const partes = Object.fromEntries(String(cabecalho).split(',').map((s) => s.trim().split('=')).filter((p) => p.length === 2));
  const t = Number(partes.t);
  if (!t || !partes.v1) return false;
  const seg = t > 1e12 ? t / 1000 : t;
  if (Math.abs(agora / 1000 - seg) > 300) return false;
  const esperado = crypto.createHmac('sha256', segredo).update(`${partes.t}.${corpoBruto}`).digest('hex');
  const a = Buffer.from(esperado), b = Buffer.from(String(partes.v1));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
