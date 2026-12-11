// Recalcula o pedido no servidor (mesmas regras do carrinho do site). O valor enviado pelo navegador NUNCA é usado.
import { catalogo } from './catalogo.mjs';

const round2 = (v) => Math.round(v * 100) / 100;
const REGIAO = { SP: 'SE', RJ: 'SE', ES: 'SE', MG: 'SE', PR: 'S', SC: 'S', RS: 'S', DF: 'CO', GO: 'CO', MT: 'CO', MS: 'CO', BA: 'NE', SE: 'NE', PE: 'NE', AL: 'NE', PB: 'NE', RN: 'NE', CE: 'NE', PI: 'NE', MA: 'NE', PA: 'N', AP: 'N', AM: 'N', RR: 'N', AC: 'N', RO: 'N', TO: 'N' };

export class ErroPedido extends Error {}

export function calcular(entrada) {
  const { CFG, porId } = catalogo();
  const itensIn = Array.isArray(entrada.itens) ? entrada.itens : [];
  if (!itensIn.length || itensIn.length > 30) throw new ErroPedido('Carrinho vazio ou inválido.');

  // promoção "leve mais, pague menos"
  const c = CFG.promocao || {};
  const pacotes = (Array.isArray(c.pacotes) ? c.pacotes : [])
    .map((x) => ({ pares: Math.floor(Number(x.pares)), total: Number(x.total) }))
    .filter((x) => x.pares > 0 && x.total > 0)
    .sort((a, b) => a.pares - b.pares);
  const promoAtiva = c.ativa !== false && pacotes.length > 0;
  const brindes = (Array.isArray(c.brindes) && c.brindes.length ? c.brindes : (c.brinde ? [{ pares: c.brindeMinimoPares || 1, brinde: c.brinde }] : []))
    .map((b) => ({ pares: Math.max(1, Math.floor(Number(b.pares)) || 1), brinde: String(b.brinde || '').trim() }))
    .filter((b) => b.brinde).sort((a, b) => a.pares - b.pares);

  // linhas do carrinho (somando repetidas)
  const mapa = new Map();
  for (const i of itensIn) {
    const qtd = Math.floor(Number(i && i.qtd));
    const tam = Number(i && i.tam);
    const p = porId.get(String(i && i.id));
    if (!p || !(qtd > 0) || qtd > 20 || !Number.isFinite(tam)) throw new ErroPedido('Produto inválido no carrinho.');
    const v = p.tamanhos.find((x) => Number(x.tamanho) === tam);
    const max = v ? Number(v.estoque) || 0 : 0;
    const k = `${p.id}|${tam}`;
    const q = (mapa.get(k) || { p, tam, qtd: 0, max, sku: v && v.sku }).qtd + qtd;
    mapa.set(k, { p, tam, qtd: q, max, sku: v && v.sku });
  }
  const linhas = [...mapa.values()];
  for (const l of linhas) {
    if (!l.max) throw new ErroPedido(`O tamanho ${l.tam} de "${l.p.nome}" está esgotado.`);
    if (l.qtd > l.max) throw new ErroPedido(`Só temos ${l.max} unidade(s) do tamanho ${l.tam} de "${l.p.nome}".`);
    l.unit = l.p.precoPromocional != null && l.p.precoPromocional < l.p.preco ? l.p.precoPromocional : l.p.preco;
    l.total = round2(l.unit * l.qtd);
  }

  const bruto = round2(linhas.reduce((s, l) => s + l.unit * l.qtd, 0));
  const unid = [];
  linhas.forEach((l) => { if (promoAtiva && l.p.promocao !== false) for (let i = 0; i < l.qtd; i++) unid.push(l.unit); });
  unid.sort((a, b) => b - a);
  const melhor = [0];
  for (let i = 1; i <= unid.length; i++) {
    let v = melhor[i - 1] + unid[i - 1];
    pacotes.forEach((k) => { if (k.pares <= i) v = Math.min(v, melhor[i - k.pares] + k.total); });
    melhor[i] = v;
  }
  const brutoPromo = round2(unid.reduce((s, v) => s + v, 0));
  const desconto = Math.max(0, round2(brutoPromo - melhor[unid.length]));
  const subtotal = round2(bruto - desconto);
  const pares = linhas.reduce((s, l) => s + l.qtd, 0);
  const brinde = promoAtiva ? (brindes.filter((b) => unid.length >= b.pares).pop() || {}).brinde || '' : '';

  // frete
  const fr = CFG.frete || {};
  const uf = String((entrada.entrega && entrada.entrega.uf) || '').toUpperCase();
  if (!REGIAO[uf]) throw new ErroPedido('Estado de entrega inválido.');
  const tab = (fr.tabela || {})[REGIAO[uf]] || (fr.tabela || {}).BR;
  if (!tab) throw new ErroPedido('Frete indisponível para este endereço.');
  const gratis = fr.gratisAcima != null && subtotal >= fr.gratisAcima;
  const ops = {
    economico: { id: 'economico', nome: 'Frete grátis', preco: gratis ? 0 : Number(tab.economico[0]), prazo: tab.economico[1] },
    expresso: { id: 'expresso', nome: 'Frete expresso', preco: Number(tab.expresso[0]), prazo: tab.expresso[1] }
  };
  const frete = ops[entrada.frete] || ops.economico;

  // personalização (order bump)
  const bc = CFG.orderBump || {};
  const bumpOn = !!bc.ativo && Number(bc.preco) > 0;
  const lim = Number(bc.maxCaracteres) || 15;
  const personalizacao = [];
  if (bumpOn && Array.isArray(entrada.personalizacao)) {
    const un = [];
    linhas.forEach((l) => { for (let i = 0; i < l.qtd; i++) un.push(l); });
    entrada.personalizacao.slice(0, un.length).forEach((x, i) => {
      if (!x || x.on === false) return;
      const esq = String(x.esq || '').trim().slice(0, lim);
      const dir = String(x.dir || '').trim().slice(0, lim);
      if (!esq && !dir) return;
      personalizacao.push({ par: i + 1, produto: un[i].p.nome, tam: un[i].tam, esq, dir });
    });
  }
  const bumpValor = round2(personalizacao.length * (bumpOn ? Number(bc.preco) : 0));

  const pg = CFG.pagamento || {};
  const descPix = Number(pg.descontoPix) > 0 ? round2(subtotal - round2(subtotal * (1 - Number(pg.descontoPix)))) : 0;
  const total = round2(subtotal - descPix + frete.preco + bumpValor);
  if (!(total > 0)) throw new ErroPedido('Valor do pedido inválido.');

  return {
    total, subtotal, bruto, desconto, descontoPix: descPix, pares, brinde, bumpValor, personalizacao,
    frete: { id: frete.id, nome: frete.nome, preco: frete.preco, prazo: frete.prazo },
    itens: linhas.map((l) => ({ id: l.p.id, nome: l.p.nome, tam: l.tam, sku: l.sku || l.p.id, qtd: l.qtd, unit: l.unit, total: l.total }))
  };
}
