// GET /api/status?rn=<request_number> — devolve o status do pedido, consultando o gateway enquanto não estiver aprovado.
import { consultar } from '../lib/gateway.mjs';
import { ler, salvar, aplicarStatus } from '../lib/pedidos.mjs';
import { json } from '../lib/http.mjs';

export default async (req) => {
  const rn = new URL(req.url).searchParams.get('rn') || '';
  if (!/^[A-Za-z0-9_\-]{4,80}$/.test(rn)) return json({ ok: false, error: 'Pedido inválido.' }, 400);
  const p = await ler(rn);
  if (!p) return json({ ok: false, error: 'Pedido não encontrado.' }, 404);
  if (p.statusGateway !== 'confirmed') {
    try {
      const g = await consultar(rn);
      if (g.status && g.status !== p.statusGateway) { aplicarStatus(p, g); await salvar(p); }
    } catch (er) { console.error('[status] consulta ao gateway falhou:', er.codigo, er.message); }
  }
  return json({ ok: true, status: p.statusGateway, pedido_status: p.status, order_id: p.id, total: p.total, expires_at: p.expiraEm, paid_at: p.pagoEm || null });
};

export const config = { path: '/api/status' };
