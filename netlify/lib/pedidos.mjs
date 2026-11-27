// Armazenamento dos pedidos (Netlify Blobs). O pedido é gravado ao gerar a cobrança e atualizado pelo status/webhook.
import { getStore } from '@netlify/blobs';

const memoria = new Map(); // só para testes locais (SC_STORE=memory); nunca usado em produção
const modoMemoria = () => process.env.SC_STORE === 'memory';
const loja = () => getStore({ name: 'pedidos', consistency: 'strong' });

export const ROTULO = {
  pending: 'AGUARDANDO PAGAMENTO', confirmed: 'PAGAMENTO APROVADO', expired: 'PIX EXPIRADO', canceled: 'CANCELADO',
  contested: 'PAGAMENTO CONTESTADO', chargedback: 'ESTORNADO (CHARGEBACK)', refunded: 'REEMBOLSADO'
};

export async function salvar(p) {
  if (modoMemoria()) { memoria.set(p.request_number, JSON.parse(JSON.stringify(p))); return; }
  await loja().setJSON(p.request_number, p);
}
export async function ler(rn) {
  if (modoMemoria()) { const v = memoria.get(rn); return v ? JSON.parse(JSON.stringify(v)) : null; }
  return loja().get(rn, { type: 'json' });
}
export async function listar(limite = 100) {
  if (modoMemoria()) return [...memoria.values()].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)).slice(0, limite);
  const s = loja();
  const { blobs } = await s.list();
  const todos = await Promise.all(blobs.slice(0, 500).map((b) => s.get(b.key, { type: 'json' }).catch(() => null)));
  return todos.filter(Boolean).sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm))).slice(0, limite);
}

// aplica o status oficial do gateway ao pedido (idempotente)
export function aplicarStatus(p, g) {
  const status = String(g.status || p.statusGateway || 'pending');
  p.statusGateway = status;
  p.status = ROTULO[status] || ROTULO.pending;
  p.atualizadoEm = new Date().toISOString();
  if (g.e2e) p.e2e = g.e2e;
  if (g.transaction_id && !p.transaction_id) p.transaction_id = g.transaction_id;
  if (status === 'confirmed' && !p.pagoEm) p.pagoEm = p.atualizadoEm;
  return p;
}
