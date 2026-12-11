// POST /api/webhook — notificação do VenoPag. Confere a assinatura, confirma o status oficial e atualiza o pedido.
import { assinaturaValida, consultar } from '../lib/gateway.mjs';
import { ler, salvar, aplicarStatus } from '../lib/pedidos.mjs';
import { json } from '../lib/http.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false }, 405);
  const bruto = await req.text();                       // corpo exatamente como recebido
  const segredo = process.env.VENOPAG_WEBHOOK_SECRET;
  if (!segredo) { console.error('[webhook] VENOPAG_WEBHOOK_SECRET não configurado'); return json({ ok: false }, 500); }
  if (!assinaturaValida(bruto, req.headers.get('X-Veno-Signature'), segredo)) return json({ ok: false, error: 'assinatura inválida' }, 401);

  let ev;
  try { ev = JSON.parse(bruto); } catch { return json({ ok: true, ignorado: true }); }
  if (ev.type !== 'cashin' || !ev.request_number) return json({ ok: true, ignorado: true });

  const p = await ler(String(ev.request_number));
  if (!p) return json({ ok: true, ignorado: true });
  const idEvento = `${req.headers.get('X-Veno-Event-Id') || ''}|${ev.status}`;
  if (p.ultimoEvento === idEvento) return json({ ok: true, repetido: true });      // idempotência

  try {
    const oficial = await consultar(p.request_number);                              // confirma na API antes de alterar o pedido
    aplicarStatus(p, oficial);
  } catch (er) {
    // sem conseguir confirmar, só aceita "confirmed" se o evento assinado trouxer o valor correto
    console.error('[webhook] consulta de confirmação falhou:', er.codigo, er.message);
    if (ev.status === 'confirmed' && Number(ev.amount) === Number(p.total)) aplicarStatus(p, ev);
    else return json({ ok: false, error: 'não foi possível confirmar' }, 500);       // 5xx => o gateway tenta de novo
  }
  p.ultimoEvento = idEvento;
  await salvar(p);
  return json({ ok: true });
};

export const config = { path: '/api/webhook' };
