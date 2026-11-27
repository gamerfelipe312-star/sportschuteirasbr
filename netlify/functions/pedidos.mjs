// GET /api/pedidos — lista os pedidos gravados. Protegido por ADMIN_TOKEN (Authorization: Bearer <token>).
import crypto from 'node:crypto';
import { listar } from '../lib/pedidos.mjs';
import { json } from '../lib/http.mjs';

export default async (req) => {
  const tok = process.env.ADMIN_TOKEN || '';
  const dado = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const a = Buffer.from(tok), b = Buffer.from(dado);
  if (!tok || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return json({ ok: false, error: 'não autorizado' }, 401);
  const lista = await listar(200);
  return json({ ok: true, total: lista.length, pedidos: lista });
};

export const config = { path: '/api/pedidos' };
