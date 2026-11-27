// POST /api/pix — valida o pedido, recalcula o valor no servidor, cria a cobrança Pix real no VenoPag e grava o pedido.
import crypto from 'node:crypto';
import { calcular, ErroPedido } from '../lib/preco.mjs';
import { criarCobranca, credenciais } from '../lib/gateway.mjs';
import { salvar } from '../lib/pedidos.mjs';
import { json, digits, cpfValido, siteUrl } from '../lib/http.mjs';

const txt = (v, n = 120) => String(v == null ? '' : v).trim().slice(0, n);

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'Método não permitido.' }, 405);
  if (!credenciais()) {
    console.error('[pix] VENOPAG_CLIENT_ID / VENOPAG_CLIENT_SECRET não configurados');
    return json({ ok: false, error: 'Pagamento Pix temporariamente indisponível.' }, 503);
  }
  let b;
  try { b = await req.json(); } catch { return json({ ok: false, error: 'Requisição inválida.' }, 400); }

  const cliente = {
    nome: txt(b.cliente && b.cliente.nome), cpf: digits(b.cliente && b.cliente.cpf),
    email: txt(b.cliente && b.cliente.email, 160).toLowerCase(), whats: digits(b.cliente && b.cliente.whats)
  };
  const e = b.entrega || {};
  const entrega = {
    cep: digits(e.cep), rua: txt(e.rua), numero: txt(e.numero, 20), compl: txt(e.compl, 60), bairro: txt(e.bairro, 80),
    cidade: txt(e.cidade, 80), uf: txt(e.uf, 2).toUpperCase(), obs: txt(e.obs, 400)
  };
  if (cliente.nome.length < 3) return json({ ok: false, error: 'Informe seu nome completo.' }, 400);
  if (!cpfValido(cliente.cpf)) return json({ ok: false, error: 'CPF inválido.' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cliente.email)) return json({ ok: false, error: 'E-mail inválido.' }, 400);
  if (![10, 11].includes(cliente.whats.length)) return json({ ok: false, error: 'WhatsApp inválido.' }, 400);
  if (entrega.cep.length !== 8 || !entrega.rua || !entrega.numero || !entrega.bairro || !entrega.cidade) return json({ ok: false, error: 'Endereço de entrega incompleto.' }, 400);

  let calc;
  try { calc = calcular({ itens: b.itens, frete: b.frete, entrega, personalizacao: b.personalizacao }); }
  catch (er) {
    if (er instanceof ErroPedido) return json({ ok: false, error: er.message }, 422);
    console.error('[pix] erro no cálculo', er);
    return json({ ok: false, error: 'Não foi possível calcular o pedido.' }, 500);
  }

  const id = `SPC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  let g;
  try {
    g = await criarCobranca({
      amount: calc.total, document: cliente.cpf, name: cliente.nome, email: cliente.email, phone: cliente.whats,
      payment_method: 'pix', currency: 'BRL', description: `Pedido ${id}`, webhook_url: `${siteUrl(req)}/api/webhook`
    });
  } catch (er) {
    console.error('[pix] gateway recusou/indisponível:', er.codigo, er.message);
    return json({ ok: false, error: 'Não foi possível gerar o Pix agora. Tente novamente em instantes.' }, 502);
  }
  const copia = g.copyPaste || g.copy_paste || g.pix_code || g.code || '';
  const rn = String(g.request_number || '');
  if (!rn || !copia) {
    console.error('[pix] resposta do gateway sem request_number/copyPaste');
    return json({ ok: false, error: 'O gateway não retornou o código Pix. Tente novamente.' }, 502);
  }
  const min = Number(g.expire_minutes) > 0 ? Number(g.expire_minutes) : 30;
  const agora = Date.now();
  const pedido = {
    id, criadoEm: new Date(agora).toISOString(), atualizadoEm: new Date(agora).toISOString(),
    status: 'AGUARDANDO PAGAMENTO', statusGateway: 'pending',
    request_number: rn, transaction_id: g.transaction_id || '', expire_minutes: min, expiraEm: new Date(agora + min * 60000).toISOString(),
    total: calc.total, subtotal: calc.subtotal, desconto: calc.desconto, descontoPix: calc.descontoPix, brinde: calc.brinde,
    frete: calc.frete, itens: calc.itens, personalizacao: calc.personalizacao, bumpValor: calc.bumpValor,
    cliente, entrega, pagamento: 'pix'
  };
  try { await salvar(pedido); }
  catch (er) { console.error('[pix] falha ao gravar o pedido', er); /* a cobrança já existe: o webhook/consulta ainda confirmam */ }

  return json({ ok: true, order_id: id, request_number: rn, total: calc.total, copyPaste: copia, qr_img: g.qr_img || g.pix_qr_base64 || '', qr_url: g.qr_url || '', expire_minutes: min, expires_at: pedido.expiraEm });
};

export const config = { path: '/api/pix' };
