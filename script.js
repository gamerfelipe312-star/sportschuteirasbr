/*
 * SPORTS CHUTEIRAS — script da loja
 * ---------------------------------------------------------------
 * Sem dependências. Lê window.SC_CONFIG (assets/data/config.js) e
 * window.SC_PRODUTOS (assets/data/produtos.js).
 *
 * Seções: utilitários · preços · catálogo · rastreamento (pixels) ·
 * carrinho · frete · camadas (gavetas/modais) · componentes ·
 * busca · páginas · rotas · cabeçalho · inicialização
 */
(() => {
  'use strict';

  const CFG = window.SC_CONFIG || {};
  const PRODUTOS = Array.isArray(window.SC_PRODUTOS) ? window.SC_PRODUTOS : [];
  // Fotos extras (assets/data/fotos.js): trocam o desenho provisório ou entram depois das fotos que o produto já tem; fotos enviadas pelo painel têm prioridade.
  (function () {
    const F = window.SC_FOTOS || {};
    PRODUTOS.forEach((p) => {
      const f = F[p.id];
      if (!f) return;
      const provisorio = !p.imagens || !p.imagens.length || /\.svg(\?|$)/i.test(p.imagens[0]);
      if (Array.isArray(f.imagens) && f.imagens.length) {
        if (provisorio) p.imagens = f.imagens.slice();
        else {
          // produto já tem foto real: as fotos listadas em fotos.js entram DEPOIS das atuais (sem repetir)
          const extras = f.imagens.filter((src) => !p.imagens.includes(src));
          if (extras.length) { p.imagens = p.imagens.concat(extras); if (Array.isArray(p.vistas) && Array.isArray(f.vistas)) p.vistas = p.vistas.concat(f.vistas.slice(f.imagens.length - extras.length)); }
        }
      }
      if (f.recorte && (!p.recorte || /\.svg(\?|$)/i.test(p.recorte))) p.recorte = f.recorte;
    });
  })();
  const LOJA = Object.assign({ nome: 'SPORTS CHUTEIRAS' }, CFG.loja);
  const PAG = Object.assign({ descontoPix: 0.1, parcelasMax: 10, parcelaMinima: 30, somentePix: false }, CFG.pagamento);
  if (PAG.somentePix) PAG.parcelasMax = 1; // somente Pix: sem parcelamento no cartão
  const FRETE_CFG = Object.assign({ gratisAcima: null, tabela: {} }, CFG.frete);
  const BUMP_CFG = Object.assign({ ativo: false, preco: 0, maxCaracteres: 15, titulo: 'Personalize sua chuteira', texto: '', prazoExtra: '' }, CFG.orderBump);
  const TROCAS = Object.assign({ prazoArrependimento: 7, prazoTroca: 30, primeiraTrocaGratis: false }, CFG.trocas);
  const porPagina = () => { const v = Number(local.get('sc:porpagina', CFG.produtosPorPagina || 12)); return [12, 24, 48].includes(v) ? v : 12; };

  /* =========================================================
     Utilitários
     ========================================================= */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const money = (v) => BRL.format(v || 0);
  const round2 = (v) => Math.round(v * 100) / 100;
  const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const slugify = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const icon = (id, cls = '') => `<svg class="ico ${cls}" aria-hidden="true" focusable="false"><use href="#i-${id}"/></svg>`;
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const digits = (s) => String(s || '').replace(/\D+/g, '');
  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isDesktop = () => window.matchMedia('(min-width: 1280px)').matches;
  const canHover = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const makeStore = (area) => ({
    get(k, d) { try { const v = window[area].getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { window[area].setItem(k, JSON.stringify(v)); } catch (e) { /* armazenamento indisponível */ } },
    del(k) { try { window[area].removeItem(k); } catch (e) { /* ignore */ } }
  });
  const local = makeStore('localStorage');
  const session = makeStore('sessionStorage');

  const fmtCEP = (v) => { const d = digits(v).slice(0, 8); return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d; };
  const fmtPhone = (v) => {
    const d = digits(v).slice(0, 11);
    if (d.length <= 2) return d.length ? `(${d}` : '';
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  };
  const freteData = (prazo) => {
    const n = Number((String(prazo).match(/\d+/g) || []).pop());
    if (!n) return '';
    return new Date(Date.now() + n * 864e5).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'America/Sao_Paulo' }).replace(/\./g, '');
  };
  const BOLT = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z"/></svg>';
  const freteOptHTML = (nome, o, checked) => {
    const dt = freteData(o.prazo);
    const exp = o.id === 'expresso';
    return `<label class="radio fopt${exp ? ' fopt--exp' : ''}"><input type="radio" name="${nome}" value="${o.id}"${checked ? ' checked' : ''}><span class="fopt__ico">${exp ? BOLT : icon('truck')}</span><span class="radio__txt">${o.nome}<small>${esc(o.prazo)}${dt ? ` · chega até ${esc(dt)}` : ''}</small></span><span class="radio__price">${o.preco ? money(o.preco) : '<span class="free">Grátis</span>'}</span></label>`;
  };

  const IMG_PIXLOGO = 'data:image/png;base64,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';
  const IMG_PERS = 'data:image/webp;base64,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';
  const waLink = (msg) => `https://wa.me/${digits(LOJA.whatsapp)}${msg ? `?text=${encodeURIComponent(msg)}` : ''}`;

  /* =========================================================
     Preços
     ========================================================= */
  const temPromo = (p) => p.precoPromocional != null && p.precoPromocional < p.preco;
  const precoDe = (p) => (temPromo(p) ? p.precoPromocional : p.preco);
  const pix = (v) => round2(v * (1 - PAG.descontoPix));
  const parcelas = (v) => {
    const n = Math.max(1, Math.min(PAG.parcelasMax, Math.floor(v / PAG.parcelaMinima)));
    return { n, valor: round2(v / n) };
  };
  const descontoPct = (p) => (temPromo(p) ? Math.round((1 - p.precoPromocional / p.preco) * 100) : 0);
  const PIX_PCT = Math.round(PAG.descontoPix * 100);
  const TEM_PIX = PAG.descontoPix > 0;

  /* Promoção "leve mais, pague menos" (config.js → promocao) */
  const PROMO = (() => {
    const c = CFG.promocao || {};
    const pacotes = (Array.isArray(c.pacotes) ? c.pacotes : [])
      .map((x) => ({ pares: Math.floor(Number(x.pares)), total: Number(x.total) }))
      .filter((x) => x.pares > 0 && x.total > 0)
      .sort((a, b) => a.pares - b.pares);
    return {
      ativa: c.ativa !== false && pacotes.length > 0,
      titulo: c.titulo || 'Leve mais, pague menos',
      pacotes,
      maior: pacotes[pacotes.length - 1] || null,
      // brindes por faixa: [{ pares: 1, brinde: '...' }, { pares: 2, brinde: '...' }]
      brindes: (Array.isArray(c.brindes) && c.brindes.length ? c.brindes : (c.brinde ? [{ pares: c.brindeMinimoPares || 1, brinde: c.brinde }] : []))
        .map((b) => ({ pares: Math.max(1, Math.floor(Number(b.pares)) || 1), brinde: String(b.brinde || '').trim() })).filter((b) => b.brinde).sort((a, b) => a.pares - b.pares),
      get brinde() { return this.brindes.length ? this.brindes[0].brinde : ''; },
      get brindeMin() { return this.brindes.length ? this.brindes[0].pares : 1; }
    };
  })();
  const naPromo = (p) => PROMO.ativa && !!p && p.promocao !== false;
  const cada = (k) => Math.floor((k.total / k.pares) * 100 + 1e-6) / 100;
  const brindesTxt = () => PROMO.brindes.map((b) => `${b.pares === 1 ? 'na compra de 1 chuteira' : `a partir de ${b.pares} chuteiras`}, ${b.brinde.toLowerCase()} de brinde`).join('; ').replace(/^./, (c) => c.toUpperCase());
  const paresTxt = (n) => `${n} ${n === 1 ? 'par' : 'pares'}`;
  const Promo = {
    // Cobra a combinação mais barata de pacotes. Cada par avulso vale o próprio preço.
    calc(linhas) {
      const unid = [];
      linhas.forEach((l) => {
        if (l.semEstoque || !naPromo(l.p)) return;
        for (let i = 0; i < Math.min(l.qtd, l.max); i++) unid.push(l.unit);
      });
      unid.sort((a, b) => b - a);
      const n = unid.length;
      const melhor = [0];
      for (let i = 1; i <= n; i++) {
        let v = melhor[i - 1] + unid[i - 1];
        PROMO.pacotes.forEach((k) => { if (k.pares <= i) v = Math.min(v, melhor[i - k.pares] + k.total); });
        melhor[i] = v;
      }
      const bruto = round2(unid.reduce((s, v) => s + v, 0));
      const desconto = Math.max(0, round2(bruto - melhor[n]));
      return {
        pares: n, bruto, desconto, total: round2(bruto - desconto),
        brinde: PROMO.ativa ? (PROMO.brindes.filter((b) => n >= b.pares).pop() || {}).brinde || '' : ''
      };
    },
    // Mensagem da barra do carrinho
    meta(r) {
      if (!PROMO.ativa || !r.pares) return '';
      const prox = PROMO.pacotes.find((k) => k.pares > r.pares);
      const pct = Math.min(100, Math.round((r.pares / PROMO.maior.pares) * 100));
      const brinde = r.brinde ? ` <span class="kitmeter__gift">+ ${esc(r.brinde)} de brinde</span>` : '';
      if (prox) {
        const falta = prox.pares - r.pares;
        return `<p>Adicione mais <b>${paresTxt(falta)}</b> e leve <b>${prox.pares} por ${money(prox.total)}</b> (${money(cada(prox))} cada).${brinde}</p><div class="meter" aria-hidden="true"><span style="width:${pct}%"></span></div>`;
      }
      return `<p><b>Melhor preço garantido:</b> ${paresTxt(r.pares)} por ${money(r.total)}.${brinde}</p><div class="meter is-full" aria-hidden="true"><span style="width:100%"></span></div>`;
    },
    // Linhas de desconto e brinde para os resumos
    linhasHTML(r) {
      if (!r.pares) return '';
      return (r.desconto ? `<div class="totals__row"><span>Produtos (${paresTxt(r.pares)})</span><span>${money(r.bruto)}</span></div><div class="totals__row"><span>${esc(PROMO.titulo)}</span><span class="free">-${money(r.desconto)}</span></div>` : '')
        + (r.brinde ? `<div class="totals__row"><span>Brinde</span><span class="free">${esc(r.brinde)}</span></div>` : '');
    },
    // Quadro com os pacotes (página de produto e início)
    tabelaHTML({ titulo = true } = {}) {
      if (!PROMO.ativa) return '';
      return `<div class="kit">
        ${titulo ? `<p class="kit__t">${icon('tag')}${esc(PROMO.titulo)}</p>` : ''}
        <ul class="kit__list">${PROMO.pacotes.map((k) => `<li data-kit="${k.pares}" role="button" tabindex="0" aria-pressed="${k.pares === 1}"${k.pares === 1 ? ' class="is-on"' : ''}><span>${paresTxt(k.pares)}</span><b>${money(k.total)}</b>${k.pares > 1 ? `<small>${money(cada(k))} cada</small>` : '<small>&nbsp;</small>'}</li>`).join('')}</ul>
        ${PROMO.brindes.map((b) => `<p class="kit__gift">${icon('box')}<span>${b.pares === 1 ? 'Na compra de 1 chuteira' : `A partir de ${b.pares} chuteiras`}, ganhe <b>${esc(b.brinde.toLowerCase())}</b></span></p>`).join('')}
        <p class="kit__note">Vale para qualquer combinação de modelos, cores e tamanhos. O desconto aparece no carrinho.</p>
      </div>`;
    }
  };

  /* =========================================================
     Catálogo
     ========================================================= */
  const porId = new Map(PRODUTOS.map((p) => [p.id, p]));
  const porSlug = new Map(PRODUTOS.map((p) => [p.slug, p]));
  const estoque = (p, t) => { const v = p && p.tamanhos.find((x) => Number(x.tamanho) === Number(t)); return v ? Number(v.estoque) || 0 : 0; };
  const disponivel = (p) => p.tamanhos.some((t) => t.estoque > 0);
  const tamanhosDisp = (p) => p.tamanhos.filter((t) => t.estoque > 0).map((t) => t.tamanho);
  const totalEstoque = (p) => p.tamanhos.reduce((s, t) => s + (Number(t.estoque) || 0), 0);
  const MARCAS = [...new Set(PRODUTOS.map((p) => p.marca))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

  const CAT = {
    campo: {
      nome: 'Campo', resumo: 'Travas altas para grama natural', sigla: 'FG',
      piso: 'Grama natural', solado: 'FG: travas fixas altas',
      guia: 'Travas altas e fixas que cravam na grama natural e seguram a arrancada. Evite usar em grama sintética curta, onde elas prendem demais o pé.'
    },
    society: {
      nome: 'Society', resumo: 'Travas baixas de borracha para grama sintética', sigla: 'TF',
      piso: 'Grama sintética', solado: 'TF: travas baixas de borracha',
      guia: 'Dezenas de travas baixas de borracha que distribuem o apoio e dão tração na grama sintética sem travar o pé no giro.'
    },
    sg: {
      nome: 'Trava Mista SG', curto: 'Trava Mista', resumo: 'Travas mistas para gramado úmido ou pesado', sigla: 'SG',
      piso: 'Grama natural úmida, alta ou pesada', solado: 'SG: travas mistas (pinos de alumínio + nylon)',
      guia: 'Combina pinos de alumínio nas zonas de apoio com travas de nylon. Penetra mais fundo no gramado molhado ou pesado e evita escorregões. Não use em grama sintética nem em piso duro.'
    },
    futsal: {
      nome: 'Futsal', resumo: 'Solado liso de borracha para quadra', sigla: 'IC',
      piso: 'Quadra (madeira, cimento liso ou emborrachado)', solado: 'IC: solado liso de borracha',
      guia: 'Solado liso de borracha com ponto de giro, que segura em quadra de madeira, cimento liso ou piso emborrachado e não marca o chão.'
    }
  };

  const CATS = Object.keys(CAT); // ordem de exibição: campo, society, sg, futsal
  const COLECOES = {
    campo: { h1: 'Chuteiras de campo', sub: 'Travas altas para grama natural: firmeza na arrancada e na mudança de direção.', filtro: (p) => p.categoria === 'campo', trava: 'campo' },
    society: { h1: 'Chuteiras society', sub: 'Encontre o modelo ideal para dominar o jogo.', filtro: (p) => p.categoria === 'society', trava: 'society' },
    sg: { h1: 'Chuteiras trava mista SG', sub: 'Pinos de alumínio e travas de nylon para gramado úmido, alto ou pesado: tração onde a trava comum escorrega.', filtro: (p) => p.categoria === 'sg', trava: 'sg' },
    futsal: { h1: 'Chuteiras futsal', sub: 'Solado liso de borracha para quadra: aderência no giro e controle no toque.', filtro: (p) => p.categoria === 'futsal', trava: 'futsal' },
    lancamentos: { h1: 'Lançamentos', sub: 'Os modelos que acabaram de chegar à loja.', filtro: (p) => p.lancamento, recorte: 'sc-025', ordem: 'lancamentos', esconde: 'novo' },
    promocoes: { h1: 'Promoções', sub: PROMO.ativa ? `${PROMO.pacotes.map((k) => `${paresTxt(k.pares)} por ${money(k.total)}`).join(' · ')}${PROMO.brindes.length ? ` · ${brindesTxt()}` : ''}. Combine modelos e cores à vontade.` : `Chuteiras com preço reduzido.${TEM_PIX ? ` Pagando no Pix, você ainda tem ${PIX_PCT}% de desconto.` : ''}`, filtro: (p) => temPromo(p) || naPromo(p), recorte: 'sc-028', ordem: 'desconto', esconde: 'promo' },
    'mais-vendidos': { h1: 'Mais vendidos', sub: 'Os modelos que os nossos clientes mais levam.', filtro: (p) => p.maisVendido, recorte: 'sc-174', ordem: 'mais-vendidos', esconde: 'top' }
  };

  // Uma página para cada linha da loja (usada em "Nossas coleções")
  const LINHAS_HOME = ((CFG.home || {}).colecoes || {}).itens || [];
  [...new Set(PRODUTOS.map((p) => p.linha).filter(Boolean))].forEach((l) => {
    const cfgL = LINHAS_HOME.find((x) => x.linha === l) || {};
    const cats = cfgL.categorias; const okCat = (p) => !cats || cats.includes(p.categoria);
    COLECOES[`linha-${slugify(l)}`] = { h1: `Linha ${l}`, sub: cats ? `${cfgL.texto ? cfgL.texto + '. ' : ''}Chuteiras de campo da linha ${l}.` : cfgL.texto ? `${cfgL.texto}. Todos os modelos da linha ${l}, em todas as modalidades.` : `Todos os modelos da linha ${l}.`, filtro: (p) => p.linha === l && okCat(p), ordem: 'mais-vendidos' };
  });

  /* =========================================================
     Rastreamento para tráfego pago (Meta, GA4, TikTok)
     ========================================================= */
  const Track = {
    consentKey: 'sc:consentimento',
    init() {
      // guarda a origem da visita (UTM, fbclid, gclid, ttclid)
      try {
        const qs = new URLSearchParams(window.location.search);
        const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'ttclid'];
        const found = {};
        keys.forEach((k) => { if (qs.get(k)) found[k] = qs.get(k).slice(0, 200); });
        if (Object.keys(found).length) local.set('sc:origem', Object.assign(found, { data: new Date().toISOString() }));
      } catch (e) { /* sem query string */ }
      const px = CFG.pixels || {};
      const temPixel = px.metaPixelId || px.ga4Id || px.tiktokPixelId;
      if (!temPixel) return;
      this.load();
      if (local.get(this.consentKey, null) === null) this.banner();
    },
    banner() {
      const el = document.createElement('div');
      el.className = 'consent';
      el.setAttribute('role', 'region');
      el.setAttribute('aria-label', 'Cookies');
      el.innerHTML = `<p>Usamos cookies para medir nossas campanhas e melhorar sua experiência. Veja a <a class="link" href="#privacidade">política de privacidade</a>.</p>
        <div class="consent__btns"><button class="btn btn--primary btn--sm" type="button" data-c="aceito">Entendi</button></div>`;
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-c]');
        if (!b) return;
        local.set(this.consentKey, b.dataset.c);
        el.remove();
      });
      document.body.appendChild(el);
    },
    load() {
      const px = CFG.pixels || {};
      const addScript = (src) => { const s = document.createElement('script'); s.async = true; s.src = src; document.head.appendChild(s); };
      if (px.metaPixelId && !window.fbq) {
        const n = window.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
        if (!window._fbq) window._fbq = n;
        n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
        addScript('https://connect.facebook.net/en_US/fbevents.js');
        window.fbq('init', px.metaPixelId);
      }
      if (px.ga4Id && !window.gtag) {
        addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(px.ga4Id)}`);
        window.dataLayer = window.dataLayer || [];
        window.gtag = function () { window.dataLayer.push(arguments); };
        window.gtag('js', new Date());
        window.gtag('config', px.ga4Id, { send_page_view: false });
      }
      if (px.tiktokPixelId && !window.ttq) {
        const ttq = window.ttq = [];
        ttq.methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie'];
        ttq.setAndDefer = (t, e) => { t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))); }; };
        ttq.methods.forEach((m) => ttq.setAndDefer(ttq, m));
        ttq.load = (id) => { addScript(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${encodeURIComponent(id)}&lib=ttq`); };
        ttq.load(px.tiktokPixelId);
      }
    },
    item(p, qtd = 1, tam) {
      return { item_id: p.id, item_name: p.nome, item_brand: p.marca, item_category: p.categoria, item_variant: tam ? String(tam) : undefined, price: precoDe(p), quantity: qtd };
    },
    ev(nome, dados = {}) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push(Object.assign({ event: nome }, dados));
      const meta = { page_view: 'PageView', view_item: 'ViewContent', add_to_cart: 'AddToCart', begin_checkout: 'InitiateCheckout', search: 'Search', generate_lead: 'Lead', purchase: 'Purchase' }[nome];
      const valor = dados.value;
      try {
        if (window.fbq && meta) {
          window.fbq('track', meta, dados.items ? { content_ids: dados.items.map((i) => i.item_id), content_type: 'product', value: valor, currency: 'BRL' } : (dados.search_term ? { search_string: dados.search_term } : {}));
        }
        if (window.gtag && CFG.pixels && CFG.pixels.ga4Id) {
          window.gtag('event', nome, nome === 'page_view' ? { page_title: document.title, page_location: window.location.href } : Object.assign({ currency: 'BRL' }, dados));
        }
        if (window.ttq && window.ttq.track) {
          if (nome === 'page_view') window.ttq.page();
          else if (meta) window.ttq.track({ view_item: 'ViewContent', add_to_cart: 'AddToCart', begin_checkout: 'InitiateCheckout', search: 'Search', generate_lead: 'SubmitForm' }[nome], { value: valor, currency: 'BRL' });
        }
      } catch (e) { /* pixel indisponível */ }
    }
  };

  /* =========================================================
     Carrinho (persistido no localStorage)
     ========================================================= */
  const Carrinho = {
    KEY: 'sc:carrinho:v1',
    itens: [],
    ouvintes: [],
    load() {
      const raw = local.get(this.KEY, []);
      this.itens = (Array.isArray(raw) ? raw : [])
        .filter((i) => i && porId.has(i.id) && Number(i.qtd) > 0)
        .map((i) => ({ id: i.id, tam: Number(i.tam), qtd: Math.floor(Number(i.qtd)) }));
    },
    save() { local.set(this.KEY, this.itens); this.emit(); },
    on(fn) { this.ouvintes.push(fn); },
    emit() { this.ouvintes.forEach((fn) => fn()); },
    find(id, tam) { return this.itens.find((i) => i.id === id && i.tam === Number(tam)); },
    add(id, tam, qtd = 1) {
      const p = porId.get(id);
      const max = estoque(p, tam);
      if (!p || !max) return { ok: false, msg: 'Este tamanho está esgotado.' };
      const linha = this.find(id, tam);
      const atual = linha ? linha.qtd : 0;
      const nova = Math.min(max, atual + qtd);
      if (nova === atual) return { ok: false, msg: `Você já tem as ${max} unidades disponíveis do tamanho ${tam} no carrinho.` };
      if (linha) linha.qtd = nova; else this.itens.push({ id, tam: Number(tam), qtd: nova });
      this.save();
      Track.ev('add_to_cart', { value: round2(precoDe(p) * (nova - atual)), items: [Track.item(p, nova - atual, tam)] });
      return { ok: true, limitado: nova < atual + qtd, max };
    },
    setQtd(id, tam, qtd) {
      const linha = this.find(id, tam);
      if (!linha) return;
      const max = estoque(porId.get(id), tam);
      linha.qtd = Math.max(1, Math.min(max || 1, Math.floor(qtd) || 1));
      this.save();
    },
    trocaTam(id, tam, novoTam) {
      const linha = this.find(id, tam);
      if (!linha || Number(novoTam) === linha.tam) return;
      const p = porId.get(id);
      const max = estoque(p, novoTam);
      if (!max) return;
      const outra = this.find(id, novoTam);
      if (outra) { outra.qtd = Math.min(max, outra.qtd + linha.qtd); this.itens = this.itens.filter((i) => i !== linha); }
      else { linha.tam = Number(novoTam); linha.qtd = Math.min(max, linha.qtd); }
      this.save();
    },
    remove(id, tam) { this.itens = this.itens.filter((i) => !(i.id === id && i.tam === Number(tam))); this.save(); },
    clear() { this.itens = []; this.save(); },
    count() { return this.itens.reduce((s, i) => s + i.qtd, 0); },
    linhas() {
      return this.itens.map((i) => {
        const p = porId.get(i.id);
        const max = estoque(p, i.tam);
        return { ...i, p, max, unit: precoDe(p), total: round2(precoDe(p) * i.qtd), semEstoque: max === 0, acima: max > 0 && i.qtd > max };
      });
    },
    bruto() { return round2(this.linhas().reduce((s, l) => s + (l.semEstoque ? 0 : l.unit * Math.min(l.qtd, l.max)), 0)); },
    promo() { return Promo.calc(this.linhas()); },
    // valor dos produtos já com o desconto da promoção
    subtotal() { return round2(this.bruto() - this.promo().desconto); }
  };

  /* =========================================================
     Order Bump: personalização por par (oferta no checkout)
     ========================================================= */
  const Bump = {
    KEY: 'sc:bump:v1',
    estado: { on: false, pares: [] },
    load() {
      const r = local.get(this.KEY, null);
      if (r && typeof r === 'object') this.estado = { on: !!r.on, pares: Array.isArray(r.pares) ? r.pares.map((x) => ({ on: x.on !== false, esq: String(x.esq || ''), dir: String(x.dir || '') })) : [] };
    },
    save() { local.set(this.KEY, this.estado); },
    // um registro por par (unidade) no carrinho
    unidades() {
      const u = [];
      Carrinho.linhas().filter((l) => !l.semEstoque).forEach((l) => { for (let i = 0; i < Math.min(l.qtd, l.max); i++) u.push({ p: l.p, tam: l.tam }); });
      return u;
    },
    sincroniza() {
      const n = this.unidades().length;
      while (this.estado.pares.length < n) this.estado.pares.push({ on: true, esq: '', dir: '' });
      this.estado.pares.length = n;
    },
    ativo() { return !!BUMP_CFG.ativo && BUMP_CFG.preco > 0 && this.unidades().length > 0; },
    // pares realmente personalizados (aceitou + marcado)
    itens() {
      if (!this.ativo() || !this.estado.on) return [];
      this.sincroniza();
      const un = this.unidades();
      return this.estado.pares.map((x, i) => ({ ...x, i, p: un[i].p, tam: un[i].tam })).filter((x) => x.on);
    },
    total() { return round2(this.itens().length * BUMP_CFG.preco); },
    // pares marcados sem nenhum texto
    vazios() { return this.itens().filter((x) => !x.esq.trim() && !x.dir.trim()); }
  };

  /* =========================================================
     Frete por CEP (estimativa por região)
     ========================================================= */
  const FAIXAS_CEP = [
    [1000, 19999, 'SP'], [20000, 28999, 'RJ'], [29000, 29999, 'ES'], [30000, 39999, 'MG'], [40000, 48999, 'BA'], [49000, 49999, 'SE'],
    [50000, 56999, 'PE'], [57000, 57999, 'AL'], [58000, 58999, 'PB'], [59000, 59999, 'RN'], [60000, 63999, 'CE'], [64000, 64999, 'PI'],
    [65000, 65999, 'MA'], [66000, 68899, 'PA'], [68900, 68999, 'AP'], [69000, 69299, 'AM'], [69300, 69399, 'RR'], [69400, 69899, 'AM'],
    [69900, 69999, 'AC'], [70000, 72799, 'DF'], [72800, 72999, 'GO'], [73000, 73699, 'DF'], [73700, 76799, 'GO'], [76800, 76999, 'RO'],
    [77000, 77999, 'TO'], [78000, 78899, 'MT'], [79000, 79999, 'MS'], [80000, 87999, 'PR'], [88000, 89999, 'SC'], [90000, 99999, 'RS']
  ];
  const REGIAO = { SP: 'SE', RJ: 'SE', ES: 'SE', MG: 'SE', PR: 'S', SC: 'S', RS: 'S', DF: 'CO', GO: 'CO', MT: 'CO', MS: 'CO', BA: 'NE', SE: 'NE', PE: 'NE', AL: 'NE', PB: 'NE', RN: 'NE', CE: 'NE', PI: 'NE', MA: 'NE', PA: 'N', AP: 'N', AM: 'N', RR: 'N', AC: 'N', RO: 'N', TO: 'N' };
  const UFS = Object.keys(REGIAO).sort();

  const Frete = {
    KEY: 'sc:frete:v1',
    estado: { cep: '', uf: '', cidade: '', metodo: 'economico' },
    load() { this.estado = Object.assign(this.estado, local.get(this.KEY, {})); },
    save() { local.set(this.KEY, this.estado); },
    ufDoCep(cep) {
      const d = digits(cep);
      if (d.length !== 8) return '';
      const n = Number(d.slice(0, 5));
      const f = FAIXAS_CEP.find(([a, b]) => n >= a && n <= b);
      return f ? f[2] : '';
    },
    opcoes(subtotal, uf = this.estado.uf) {
      const tab = FRETE_CFG.tabela[REGIAO[uf]] || FRETE_CFG.tabela.BR;
      if (!tab) return [];
      const gratis = FRETE_CFG.gratisAcima != null && subtotal >= FRETE_CFG.gratisAcima;
      return [
        { id: 'economico', nome: 'Frete grátis', preco: gratis ? 0 : tab.economico[0], prazo: tab.economico[1] },
        { id: 'expresso', nome: 'Frete expresso', preco: tab.expresso[0], prazo: tab.expresso[1] }
      ];
    },
    escolhido(subtotal) {
      const ops = this.opcoes(subtotal);
      return ops.find((o) => o.id === this.estado.metodo) || ops[0] || null;
    },
    definir(cep) {
      const uf = this.ufDoCep(cep);
      if (!uf) return false;
      if (digits(cep) !== digits(this.estado.cep)) this.estado.cidade = '';
      this.estado.cep = fmtCEP(cep);
      this.estado.uf = uf;
      this.save();
      return true;
    },
    // Tenta descobrir a cidade pelo ViaCEP. Funciona na hospedagem da loja;
    // se a rede bloquear, segue só com a UF.
    async cidade(cep) {
      const d = digits(cep);
      if (d.length !== 8 || typeof fetch !== 'function') return null;
      try {
        const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
        const timer = setTimeout(() => ctrl && ctrl.abort(), 3500);
        const r = await fetch(`https://viacep.com.br/ws/${d}/json/`, ctrl ? { signal: ctrl.signal } : undefined);
        clearTimeout(timer);
        if (!r.ok) return null;
        const j = await r.json();
        if (j.erro) return null;
        if (digits(this.estado.cep) === d) { this.estado.cidade = j.localidade || ''; this.save(); }
        return j;
      } catch (e) { return null; }
    },
    destino() { return this.estado.uf ? `${this.estado.cidade ? `${this.estado.cidade}/` : ''}${this.estado.uf}` : ''; }
  };

  /* =========================================================
     Camadas: gavetas, folhas, modais e lightbox
     ========================================================= */
  const scrim = $('#scrim');
  const Camadas = {
    pilha: [],
    open(el, { opener = document.activeElement, foco, semScrim = false, semTrap = false, onClose } = {}) {
      if (!el || this.pilha.some((c) => c.el === el)) return;
      const keep = el.hasAttribute('data-keep');
      if (!keep) el.hidden = false;
      void el.offsetWidth;
      el.classList.add('is-open');
      this.pilha.push({ el, opener, onClose, semScrim, semTrap });
      if (opener && opener.setAttribute && opener.hasAttribute('aria-expanded')) opener.setAttribute('aria-expanded', 'true');
      if (!semScrim) { scrim.hidden = false; void scrim.offsetWidth; scrim.classList.add('is-on'); }
      this.lock(true);
      const alvo = foco ? (typeof foco === 'string' ? $(foco, el) : foco) : this.focaveis(el)[0];
      setTimeout(() => { if (alvo) alvo.focus({ preventScroll: true }); }, 60);
    },
    close(el, { restaurar = true } = {}) {
      const i = this.pilha.findIndex((c) => c.el === el);
      if (i < 0) return;
      const [c] = this.pilha.splice(i, 1);
      el.classList.remove('is-open');
      if (c.opener && c.opener.setAttribute && c.opener.hasAttribute('aria-expanded')) c.opener.setAttribute('aria-expanded', 'false');
      const keep = el.hasAttribute('data-keep');
      setTimeout(() => { if (!keep && !el.classList.contains('is-open')) el.hidden = true; }, 700);
      if (!this.pilha.some((x) => !x.semScrim)) {
        scrim.classList.remove('is-on');
        setTimeout(() => { if (!scrim.classList.contains('is-on')) scrim.hidden = true; }, 260);
      }
      if (!this.pilha.length) this.lock(false);
      if (c.onClose) c.onClose();
      if (restaurar && c.opener && document.contains(c.opener)) c.opener.focus({ preventScroll: true });
    },
    closeTop() { const c = this.pilha[this.pilha.length - 1]; if (c) this.close(c.el); },
    closeAll() { [...this.pilha].reverse().forEach((c) => this.close(c.el, { restaurar: false })); },
    top() { return this.pilha[this.pilha.length - 1]; },
    focaveis(el) {
      return $$('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', el)
        .filter((x) => x.offsetParent !== null || x === document.activeElement);
    },
    lock(on) {
      if (on && !document.body.classList.contains('is-locked')) {
        const sb = window.innerWidth - document.documentElement.clientWidth;
        document.body.style.paddingRight = sb > 0 ? `${sb}px` : '';
        document.body.classList.add('is-locked');
      } else if (!on) {
        document.body.classList.remove('is-locked');
        document.body.style.paddingRight = '';
      }
    }
  };
  scrim.addEventListener('click', () => Camadas.closeTop());
  document.addEventListener('keydown', (e) => {
    const c = Camadas.top();
    if (!c) return;
    if (e.key === 'Escape') { e.preventDefault(); Camadas.closeTop(); return; }
    if (e.key === 'Tab' && !c.semTrap) {
      const f = Camadas.focaveis(c.el);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!c.el.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    }
  });

  /* Aviso rápido */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(html, ms = 3600) {
    toastEl.innerHTML = html;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), ms);
  }
  toastEl.addEventListener('click', (e) => {
    if (e.target.closest('[data-open="cart"]')) { toastEl.classList.remove('is-on'); }
  });

  /* =========================================================
     Componentes
     ========================================================= */
  function precoHTML(p, { pdp = false } = {}) {
    const v = precoDe(p);
    const parc = parcelas(v);
    const off = descontoPct(p);
    const esgot = !disponivel(p);
    let h = `<div class="price${esgot ? ' price--soldout' : ''}">`;
    if (pdp) {
      if (temPromo(p)) h += `<div class="price__oldrow"><s class="price__old"><span class="sr">De </span>${money(p.preco)}</s><span class="badge">-${off}%</span></div>`;
      h += `<strong class="price__now">${temPromo(p) ? '<span class="sr">Por </span>' : ''}${money(v)}</strong>`;
    } else {
      h += `<div class="price__row"><strong class="price__now">${temPromo(p) ? '<span class="sr">Por </span>' : ''}${money(v)}</strong>${temPromo(p) ? `<s class="price__old"><span class="sr">De </span>${money(p.preco)}</s>` : ''}</div>`;
    }
    if (TEM_PIX) h += `<span class="price__pix">${money(pix(v))} <small>no Pix${pdp ? ` (${PIX_PCT}% de desconto)` : ''}</small></span>`;
    if (naPromo(p) && PROMO.maior && PROMO.maior.pares > 1) h += `<span class="price__kit">${PROMO.pacotes.filter((k) => k.pares > 1).map((k) => `<span>${k.pares} pares <b>${money(k.total)}</b></span>`).join('')}</span>`;
    h += parc.n > 1
      ? `<span class="price__inst">${pdp ? 'ou' : 'em até'} <b>${parc.n}x</b> de <b>${money(parc.valor)}</b> sem juros${pdp ? ' no cartão' : ''}</span>`
      : PAG.somentePix ? '<span class="price__inst price__inst--pix">Pagamento somente via <b>Pix</b></span>' : '<span class="price__inst">à vista no cartão</span>';
    return h + '</div>';
  }

  function selosHTML(p, { max = 2 } = {}) {
    const s = [];
    if (!disponivel(p)) s.push('<span class="badge badge--muted">Esgotado</span>');
    else {
      if (temPromo(p)) s.push(`<span class="badge">-${descontoPct(p)}%</span>`);
      if (p.lancamento) s.push('<span class="badge badge--light badge--new">Lançamento</span>');
      if (p.maisVendido) s.push('<span class="badge badge--light badge--top">Mais vendido</span>');
    }
    return s.slice(0, max).join('');
  }

  // "36 ao 44" quando a grade está completa; senão lista os números disponíveis
  function tamanhosResumo(p) {
    const d = tamanhosDisp(p).map(Number).sort((a, b) => a - b);
    const todos = p.tamanhos.map((t) => Number(t.tamanho)).sort((a, b) => a - b);
    if (d.length === todos.length && d.length > 2) return `Tam. ${d[0]} ao ${d[d.length - 1]}`;
    if (d.length <= 4) return `Tam. ${d.join(' · ')}`;
    return `Tam. ${d.slice(0, 4).join(' · ')} +${d.length - 4}`;
  }

  let TAPETE = false; // teste visual: fundo de tapete cinza nos cards da página inicial
  function cardHTML(p, { lazy = true } = {}) {
    const tap = TAPETE && p.recorte;
    const url = `#produto-${p.slug}`;
    const disp = disponivel(p);
    const ld = lazy ? ' loading="lazy"' : '';
    const sizes = p.tamanhos.map((t) => `<button class="size" type="button" data-action="add-size" data-id="${esc(p.id)}" data-size="${esc(t.tamanho)}"${t.estoque > 0 ? '' : ' disabled'} aria-label="Adicionar tamanho ${esc(t.tamanho)} ao carrinho">${esc(t.tamanho)}</button>`).join('');
    return `<article class="card${disp ? '' : ' is-soldout'}" data-id="${esc(p.id)}">
      <div class="card__top">
        <a class="card__media${tap ? ' card__media--tapete' : ''}" href="${url}" tabindex="-1" aria-hidden="true">
          <img class="card__img" src="${esc(tap ? p.recorte : p.imagens[0])}" alt="" width="1000" height="1000"${ld} decoding="async">
          ${p.imagens[1] && !tap ? `<img class="card__img card__img--alt" src="${esc(p.imagens[1])}" alt="" width="1000" height="1000" loading="lazy" decoding="async">` : ''}
          <span class="card__badges">${selosHTML(p)}</span>
        </a>
        ${disp ? `<button class="card__quick" type="button" data-action="quick" data-id="${esc(p.id)}" aria-haspopup="dialog" aria-label="Compra rápida: ${esc(p.nome)}">${icon('bagplus')}</button>
        <div class="card__sizes" role="group" aria-label="Compra rápida por tamanho"><p>Adicionar ao carrinho</p><div class="sizes">${sizes}</div></div>` : ''}
      </div>
      <div class="card__body">
        <h3 class="card__name"><a href="${url}">${esc(p.nome)}</a></h3>
        ${precoHTML(p)}
        ${disp && PROMO.ativa && PROMO.brinde ? `<p class="gift-tag">${icon('box')}<span>Bolsa + meião grátis</span></p>` : ''}
        ${disp ? `<div class="card__cta"><button class="btn card__buy" type="button" data-action="quick" data-id="${esc(p.id)}" aria-haspopup="dialog" aria-label="Comprar ${esc(p.nome)}">${icon('bag')}<span>Comprar</span></button></div>` : ''}
        ${disp ? '' : '<p class="card__tams is-out">Esgotado</p>'}
      </div>
    </article>`;
  }

  function trilhoHTML(id, lista) {
    return `<div class="rail">
        <button class="rail__arrow rail__arrow--prev" type="button" data-rail="${id}" data-dir="-1" aria-label="Produtos anteriores">${icon('left')}</button>
        <div class="rail__track" id="${id}">${lista.map((p) => cardHTML(p)).join('')}</div>
        <button class="rail__arrow rail__arrow--next" type="button" data-rail="${id}" data-dir="1" aria-label="Próximos produtos">${icon('right')}</button>
      </div>`;
  }

  function railHTML(id, titulo, lista, { link, linkTxt = 'Ver tudo' } = {}) {
    if (!lista.length) return '';
    return `<section class="section wrap" aria-labelledby="${id}-t">
      <div class="sec-head"><h2 class="sec-title" id="${id}-t">${esc(titulo)}</h2>${link ? `<a class="sec-more" href="${link}">${esc(linkTxt)}</a>` : ''}</div>
      ${trilhoHTML(id, lista)}
    </section>`;
  }

  function trilhaHTML(itens) {
    return `<nav class="crumbs" aria-label="Você está em">${itens.map((it, i) => (i < itens.length - 1
      ? `<a href="${it[1]}">${esc(it[0])}</a>${icon('right')}`
      : `<span aria-current="page">${esc(it[0])}</span>`)).join('')}</nav>`;
  }

  function tamanhosHTML(p, { selecionado, nome = 'tam' } = {}) {
    return `<div class="sizes" role="radiogroup" aria-label="Tamanho">${p.tamanhos.map((t) => {
      const on = Number(selecionado) === Number(t.tamanho);
      return `<button class="size" type="button" role="radio" data-${nome}="${esc(t.tamanho)}" aria-checked="${on}"${t.estoque > 0 ? '' : ' disabled aria-disabled="true"'} aria-label="Tamanho ${esc(t.tamanho)}${t.estoque > 0 ? '' : ', esgotado'}">${esc(t.tamanho)}</button>`;
    }).join('')}</div>`;
  }

  const qtdHTML = (v, max, attr, sm = false) => `<div class="qty${sm ? ' qty--sm' : ''}" ${attr}>
      <button type="button" data-q="-1" aria-label="Diminuir quantidade"${v <= 1 ? ' disabled' : ''}>${icon('minus')}</button>
      <input type="number" inputmode="numeric" min="1" max="${max}" value="${v}" aria-label="Quantidade">
      <button type="button" data-q="1" aria-label="Aumentar quantidade"${v >= max ? ' disabled' : ''}>${icon('plus')}</button>
    </div>`;

  const ordenadores = {
    relevancia: null,
    'mais-vendidos': (a, b) => b.vendas - a.vendas,
    lancamentos: (a, b) => String(b.dataCadastro).localeCompare(String(a.dataCadastro)),
    'menor-preco': (a, b) => precoDe(a) - precoDe(b),
    'maior-preco': (a, b) => precoDe(b) - precoDe(a),
    desconto: (a, b) => descontoPct(b) - descontoPct(a) || b.vendas - a.vendas,
    az: (a, b) => a.nome.localeCompare(b.nome, 'pt-BR')
  };
  const ORDEM_LABEL = { relevancia: 'Relevância', 'mais-vendidos': 'Mais vendidos', lancamentos: 'Lançamentos', 'menor-preco': 'Menor preço', 'maior-preco': 'Maior preço', desconto: 'Maior desconto', az: 'Nome (A a Z)' };
  function ordenar(lista, chave) {
    const fn = ordenadores[chave];
    const arr = fn ? [...lista].sort(fn) : [...lista];
    return [...arr.filter(disponivel), ...arr.filter((p) => !disponivel(p))];
  }

  /* =========================================================
     Busca
     ========================================================= */
  const Busca = {
    KEY: 'sc:busca',
    termo: session.get('sc:busca', ''),
    populares: ['Society', 'Futsal', 'Campo', 'Veloz', 'Domínio', 'Raiz', 'Ginga', 'Elite'],
    buscar(q) {
      const tokens = norm(q).split(/\s+/).filter(Boolean);
      if (!tokens.length) return [];
      const frase = norm(q);
      const res = [];
      for (const p of PRODUTOS) {
        const nome = norm(p.nome);
        const palavras = `${nome} ${norm(p.marca)} ${norm(p.linha)} ${norm(p.categoria)} ${norm(p.cor)} ${(p.tags || []).map(norm).join(' ')}`.split(/[^a-z0-9]+/).filter(Boolean);
        let score = 0, ok = true;
        for (const t of tokens) {
          const num = Number(t);
          if (Number.isInteger(num) && num >= 28 && num <= 48 && String(num) === t) {
            if (estoque(p, num) > 0) { score += 2; continue; }
            ok = false; break;
          }
          const exato = palavras.includes(t);
          const prefixo = palavras.some((w) => w.startsWith(t));
          const dentro = t.length >= 4 && nome.includes(t);
          if (!exato && !prefixo && !dentro) { ok = false; break; }
          if (norm(p.marca) === t || norm(p.linha) === t) score += 6;
          score += exato ? 4 : prefixo ? 3 : 1;
        }
        if (!ok) continue;
        if (frase.length > 3 && nome.includes(frase)) score += 6;
        score += Math.min(3, p.vendas / 150);
        if (!disponivel(p)) score -= 4;
        res.push([score, p]);
      }
      return res.sort((a, b) => b[0] - a[0]).map((r) => r[1]);
    },
    marcar(texto, q) {
      const toks = norm(q).split(/\s+/).filter((t) => t.length > 1);
      if (!toks.length) return esc(texto);
      const n = norm(texto);
      const marcas = new Array(texto.length).fill(false);
      toks.forEach((t) => { let i = n.indexOf(t); while (i >= 0) { for (let k = i; k < i + t.length; k++) marcas[k] = true; i = n.indexOf(t, i + t.length); } });
      let out = '', aberto = false;
      for (let i = 0; i < texto.length; i++) {
        if (marcas[i] && !aberto) { out += '<mark>'; aberto = true; }
        if (!marcas[i] && aberto) { out += '</mark>'; aberto = false; }
        out += esc(texto[i]);
      }
      return out + (aberto ? '</mark>' : '');
    },
    ir(q) {
      this.termo = String(q || '').trim().slice(0, 80);
      session.set(this.KEY, this.termo);
      Track.ev('search', { search_term: this.termo });
      go('#busca');
    }
  };

  /* Sugestões no cabeçalho */
  const Sugestoes = {
    form: $('#search-form'), input: $('#q'), box: $('#suggest'), sel: -1,
    init() {
      const upd = debounce(() => this.render(), 110);
      this.input.addEventListener('input', upd);
      this.input.addEventListener('focus', () => this.render());
      this.input.addEventListener('keydown', (e) => this.teclas(e));
      this.form.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = this.input.value.trim();
        if (!q) { this.input.focus(); return; }
        const ativo = this.itens()[this.sel];
        this.fechar();
        if (ativo && ativo.dataset.href) { go(ativo.dataset.href); return; }
        Busca.ir(q);
        this.input.blur();
        Cabecalho.fecharBusca();
      });
      document.addEventListener('click', (e) => { if (!this.form.contains(e.target)) this.fechar(); });
      this.box.addEventListener('mousedown', (e) => e.preventDefault());
      this.box.addEventListener('click', (e) => {
        const a = e.target.closest('[data-href]');
        const chip = e.target.closest('[data-q]');
        if (chip) { this.input.value = chip.dataset.q; Busca.ir(chip.dataset.q); this.fechar(); Cabecalho.fecharBusca(); return; }
        if (a) { e.preventDefault(); this.fechar(); Cabecalho.fecharBusca(); go(a.dataset.href); }
      });
    },
    itens() { return $$('[data-href]', this.box); },
    render() {
      const q = this.input.value.trim();
      this.sel = -1;
      if (q.length < 2) {
        this.box.innerHTML = `<p class="suggest__label">Buscas populares</p><div class="suggest__chips">${Busca.populares.map((t) => `<button class="chip" type="button" data-q="${esc(t)}">${icon('search')}${esc(t)}</button>`).join('')}</div>`;
      } else {
        const res = Busca.buscar(q);
        if (!res.length) {
          this.box.innerHTML = `<p class="suggest__empty">Nenhum produto encontrado para “${esc(q)}”. Tente buscar pelo modelo, pela cor ou pelo tipo (campo, society, trava mista, futsal).</p>`;
        } else {
          this.box.innerHTML = `<p class="suggest__label">Produtos</p>${res.slice(0, 6).map((p) => `
            <a class="suggest__item" role="option" aria-selected="false" href="#produto-${p.slug}" data-href="#produto-${p.slug}" id="sg-${esc(p.id)}">
              <img src="${esc(p.imagens[0])}" alt="" width="56" height="56" loading="lazy">
              <span><span class="suggest__name">${Busca.marcar(p.nome, q)}</span><span class="suggest__price">${money(precoDe(p))}${TEM_PIX ? `<span>${money(pix(precoDe(p)))} no Pix</span>` : ''}</span></span>
            </a>`).join('')}
            <a class="suggest__all" role="option" aria-selected="false" href="#busca" data-href="#busca" data-all>Ver ${plural(res.length, 'resultado', 'resultados')} para “${esc(q)}”${icon('arrow')}</a>`;
          const all = $('[data-all]', this.box);
          all.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); this.fechar(); Busca.ir(q); Cabecalho.fecharBusca(); });
        }
      }
      this.box.hidden = false;
      this.input.setAttribute('aria-expanded', 'true');
    },
    teclas(e) {
      const it = this.itens();
      if (e.key === 'Escape') { if (!this.box.hidden) { e.stopPropagation(); this.fechar(); } else { Cabecalho.fecharBusca(); } return; }
      if (!it.length || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
      e.preventDefault();
      this.sel = e.key === 'ArrowDown' ? (this.sel + 1) % it.length : (this.sel - 1 + it.length) % it.length;
      it.forEach((x, i) => x.setAttribute('aria-selected', String(i === this.sel)));
      this.input.setAttribute('aria-activedescendant', it[this.sel].id || '');
      it[this.sel].scrollIntoView({ block: 'nearest' });
    },
    fechar() { this.box.hidden = true; this.input.setAttribute('aria-expanded', 'false'); this.input.removeAttribute('aria-activedescendant'); this.sel = -1; }
  };

  /* =========================================================
     Carrinho: gaveta
     ========================================================= */
  const cartEl = $('#cart');
  /* ---------- Movimento sutil: entrada ao rolar e transição de página ---------- */
  const Movimento = (() => {
    let io = null;
    function iniciar() {
      app.classList.remove('pg-in'); void app.offsetWidth; app.classList.add('pg-in');
      if (!('IntersectionObserver' in window)) return;
      if (io) io.disconnect();
      const alvos = $$('.card, .line-tile, .vant__box, .modal-sec .colban', app).filter((el) => !el.closest('.rail') && el.getBoundingClientRect().top > window.innerHeight * 0.92);
      if (!alvos.length) return;
      let fila = 0, ultimo = 0;
      io = new IntersectionObserver((ents) => {
        ents.filter((e) => e.isIntersecting).forEach((e) => {
          const agora = performance.now();
          if (agora - ultimo > 220) fila = 0;
          ultimo = agora;
          e.target.style.transitionDelay = Math.min(fila++, 5) * 60 + 'ms';
          e.target.classList.add('rv-in');
          io.unobserve(e.target);
          const el = e.target;
          setTimeout(() => { el.style.transitionDelay = ''; el.classList.remove('rv', 'rv-in'); }, 1000);
        });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
      alvos.forEach((el) => { el.classList.add('rv'); io.observe(el); });
    }
    return { iniciar };
  })();

  let totalAnterior = null, totalRaf = 0;
  function animaTotal(novo) {
    const el = $('.totals__row--total span:last-child', $('#cart-foot'));
    if (!el) { totalAnterior = novo; return; }
    const de = totalAnterior;
    totalAnterior = novo;
    if (de == null || de === novo || reduceMotion()) return;
    cancelAnimationFrame(totalRaf);
    const t0 = performance.now(), dur = 280;
    const passo = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = money(round2(de + (novo - de) * e));
      if (k < 1) totalRaf = requestAnimationFrame(passo); else el.textContent = money(novo);
    };
    totalRaf = requestAnimationFrame(passo);
  }
  function renderCarrinho() {
    const linhas = Carrinho.linhas();
    const n = Carrinho.count();
    const sub = Carrinho.subtotal();
    // contador do cabeçalho
    const cc = $('#cart-count');
    const antes = Number(cc.dataset.n || 0);
    cc.textContent = n > 99 ? '99+' : String(n);
    cc.dataset.n = String(n);
    $('.hdr__cart').setAttribute('aria-label', n ? `Abrir carrinho, ${plural(n, 'item', 'itens')}` : 'Abrir carrinho, vazio');
    if (n > antes) { cc.classList.add('is-bump'); const hc = $('.hdr__cart'); hc.classList.add('is-pop'); setTimeout(() => { cc.classList.remove('is-bump'); hc.classList.remove('is-pop'); }, 420); }
    $('#cart-n').textContent = n ? `(${n})` : '';

    // barra de frete grátis
    const meter = $('#cart-meter');
    const lim = FRETE_CFG.gratisAcima;
    const pr = Carrinho.promo();
    const kitMeta = Promo.meta(pr);
    if (n && kitMeta) {
      const freteMsg = lim == null ? '' : (round2(lim - sub) > 0 ? `<p class="kitmeter__ship">Faltam ${money(round2(lim - sub))} para o frete grátis .</p>` : '<p class="kitmeter__ship"><b>Frete grátis</b>  liberado.</p>');
      meter.innerHTML = `<div class="kitmeter">${kitMeta}${freteMsg}</div>`;
    } else if (n && lim != null) {
      const falta = round2(lim - sub);
      const pct = Math.min(100, Math.round((sub / lim) * 100));
      meter.innerHTML = falta > 0
        ? `Faltam <b>${money(falta)}</b> para ganhar frete grátis .<div class="meter" aria-hidden="true"><span style="width:${pct}%"></span></div>`
        : `<b>Frete grátis</b>  liberado para este pedido.<div class="meter is-full" aria-hidden="true"><span style="width:100%"></span></div>`;
    } else meter.innerHTML = '';

    const lista = $('#cart-items');
    const foot = $('#cart-foot');
    if (!n) {
      lista.innerHTML = `<div class="cart__empty">${icon('bag')}<h3 class="display">Seu carrinho está vazio</h3><p>Escolha uma categoria para começar.</p>
        <div class="links"><a class="btn btn--ghost btn--sm" href="#campo">Campo</a><a class="btn btn--ghost btn--sm" href="#society">Society</a><a class="btn btn--ghost btn--sm" href="#sg">Trava Mista</a><a class="btn btn--ghost btn--sm" href="#futsal">Futsal</a></div></div>`;
      foot.hidden = true;
      return;
    }
    foot.hidden = false;
    lista.innerHTML = linhas.map((l) => {
      const p = l.p;
      const opts = p.tamanhos.map((t) => `<option value="${esc(t.tamanho)}"${t.tamanho === l.tam ? ' selected' : ''}${t.estoque > 0 || t.tamanho === l.tam ? '' : ' disabled'}>${esc(t.tamanho)}${t.estoque > 0 ? '' : ' (esgotado)'}</option>`).join('');
      const attrs = `data-line data-id="${esc(l.id)}" data-tam="${esc(l.tam)}"`;
      return `<div class="line" ${attrs}>
        <a class="line__img" href="#produto-${p.slug}" tabindex="-1" aria-hidden="true"><img src="${esc(p.imagens[0])}" alt="" width="92" height="92" loading="lazy"></a>
        <div>
          <p class="line__brand">${esc(p.marca)}</p>
          <a class="line__name" href="#produto-${p.slug}">${esc(p.nome)}</a>
          <div class="line__opts"><label for="ls-${esc(l.id)}-${esc(l.tam)}">Tamanho</label><select class="select" id="ls-${esc(l.id)}-${esc(l.tam)}" data-line-size>${opts}</select></div>
          ${l.semEstoque ? '<p class="line__warn">Este tamanho esgotou. Escolha outro ou remova o item.</p>' : (l.acima ? `<p class="line__warn">Só temos ${l.max} unidade(s) neste tamanho.</p>` : '')}
          <div class="line__row">
            ${qtdHTML(Math.min(l.qtd, Math.max(1, l.max)), Math.max(1, l.max), 'data-line-qty', true)}
            <span class="line__price">${temPromo(p) ? `<s>${money(p.preco * l.qtd)}</s>` : ''}${money(l.total)}</span>
          </div>
          <button class="line__remove" type="button" data-line-remove>${icon('trash')}Remover</button>
        </div>
      </div>`;
    }).join('');

    const op = Frete.estado.uf ? Frete.escolhido(sub) : null;
    const opcoes = Frete.estado.uf ? Frete.opcoes(sub) : [];
    const freteValor = op ? op.preco : 0;
    const total = round2(sub + freteValor);
    const totalPix = round2(pix(sub) + freteValor);
    const parc = parcelas(total);
    lista.insertAdjacentHTML('beforeend', `
      <div class="cart-ship">
        <p class="cart-ship__t">${icon('truck')}Frete e prazo${Frete.destino() ? ` para ${esc(Frete.destino())}` : ''}</p>
        <form data-cart-cep novalidate><label class="sr" for="cart-cep">CEP</label><input class="input" id="cart-cep" inputmode="numeric" autocomplete="postal-code" placeholder="Digite seu CEP" value="${esc(Frete.estado.cep)}" maxlength="9"><button class="btn btn--ghost btn--sm" type="submit">${Frete.estado.cep ? 'Alterar' : 'Calcular'}</button></form>
        ${opcoes.length ? `<div class="cart-ship__opts" role="radiogroup" aria-label="Opções de frete">${opcoes.map((o) => freteOptHTML('cart-frete', o, op && op.id === o.id)).join('')}</div>` : ''}
      </div>`);
    foot.innerHTML = `
      <div class="totals">
        ${Promo.linhasHTML(pr)}
        <div class="totals__row"><span>Subtotal</span><span>${money(sub)}</span></div>
        <div class="totals__row"><span>Frete</span><span>${op ? (op.preco ? money(op.preco) : '<span class="free">Grátis</span>') : 'Calcule acima'}</span></div>
        <div class="totals__row totals__row--total"><span>Total</span><span>${money(total)}</span></div>
        ${TEM_PIX ? `<p class="totals__pix">ou ${money(totalPix)} no Pix</p>` : ''}
        ${parc.n > 1 ? `<p class="totals__inst">em até ${parc.n}x de ${money(parc.valor)} sem juros</p>` : ''}
      </div>
      <div class="cart__actions">
        <button class="btn btn--primary btn--block" type="button" data-action="checkout">Finalizar compra${icon('arrow')}</button>
        <button class="cart__cont" type="button" data-close>Continuar comprando</button>
      </div>`;
    animaTotal(total);
  }

  cartEl.addEventListener('click', (e) => {
    const line = e.target.closest('[data-line]');
    if (line) {
      const id = line.dataset.id, tam = Number(line.dataset.tam);
      const q = e.target.closest('[data-q]');
      if (q) {
        const atual = Carrinho.find(id, tam);
        if (atual) Carrinho.setQtd(id, tam, atual.qtd + Number(q.dataset.q));
        const novo = $(`[data-line][data-id="${CSS.escape(id)}"][data-tam="${tam}"] [data-q="${q.dataset.q}"]`, cartEl);
        if (novo && !novo.disabled) novo.focus(); else { const inp = $(`[data-line][data-id="${CSS.escape(id)}"][data-tam="${tam}"] input`, cartEl); if (inp) inp.focus(); }
        return;
      }
      if (e.target.closest('[data-line-remove]')) {
        const p = porId.get(id);
        Carrinho.remove(id, tam);
        toast(`${icon('check')}<span>${esc(p.nome)} (tam. ${tam}) removido.</span><button type="button" data-undo="${esc(id)}|${tam}|${line.querySelector('input') ? line.querySelector('input').value : 1}">Desfazer</button>`);
        const prox = $('[data-line-remove], [data-action="checkout"], [data-close]', cartEl);
        if (prox) prox.focus();
      }
    }
    if (e.target.closest('[data-close]') && Camadas.top() && Camadas.top().el === cartEl) Camadas.close(cartEl);
  });
  cartEl.addEventListener('change', (e) => {
    const line = e.target.closest('[data-line]');
    if (line && e.target.matches('[data-line-size]')) { Carrinho.trocaTam(line.dataset.id, Number(line.dataset.tam), Number(e.target.value)); const s = $(`[data-line][data-id="${CSS.escape(line.dataset.id)}"][data-tam="${e.target.value}"] [data-line-size]`, cartEl); if (s) s.focus(); }
    if (line && e.target.matches('[data-line-qty] input')) Carrinho.setQtd(line.dataset.id, Number(line.dataset.tam), Number(e.target.value));
    if (e.target.name === 'cart-frete') { Frete.estado.metodo = e.target.value; Frete.save(); renderCarrinho(); renderResumoCheckout(); const r = $(`input[name="cart-frete"][value="${e.target.value}"]`, cartEl); if (r) r.focus(); }
  });
  cartEl.addEventListener('input', (e) => { if (e.target.id === 'cart-cep') e.target.value = fmtCEP(e.target.value); });
  cartEl.addEventListener('submit', (e) => {
    if (!e.target.matches('[data-cart-cep]')) return;
    e.preventDefault();
    const inp = $('#cart-cep', cartEl);
    if (!Frete.definir(inp.value)) { inp.setAttribute('aria-invalid', 'true'); toast(`${icon('pin')}<span>Digite um CEP válido com 8 números.</span>`); inp.focus(); return; }
    renderCarrinho();
    Frete.cidade(inp.value).then((j) => { if (j) { renderCarrinho(); } });
    const r = $('input[name="cart-frete"]:checked', cartEl);
    if (r) r.focus();
  });
  toastEl.addEventListener('click', (e) => {
    const u = e.target.closest('[data-undo]');
    if (!u) return;
    const [id, tam, qtd] = u.dataset.undo.split('|');
    Carrinho.add(id, Number(tam), Number(qtd) || 1);
    toastEl.classList.remove('is-on');
  });

  const menuEl = $('#menu');
  const menuAberto = () => Camadas.pilha.some((c) => c.el === menuEl);
  function alternarMenu(btn) {
    if (menuAberto()) { Camadas.close(menuEl); return; }
    Cabecalho.fecharBusca();
    menuEl.style.top = `${Math.max(0, $('#hdr').getBoundingClientRect().bottom)}px`;
    Camadas.open(menuEl, { opener: btn, semScrim: true, semTrap: true, foco: 'a' });
  }
  function fecharMenu() { if (menuAberto()) Camadas.close(menuEl, { restaurar: false }); }
  // Ao escolher uma opção: o menu fecha com calma e só depois a página muda
  menuEl.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    e.preventDefault(); e.stopPropagation();
    const destino = a.getAttribute('href');
    fecharMenu();
    setTimeout(() => {
      if (location.hash === destino) window.scrollTo({ top: 0, behavior: 'smooth' });
      else location.hash = destino;
    }, 440);
  }, true);
  window.addEventListener('resize', () => { if (window.innerWidth >= 1024) fecharMenu(); });

  function abrirCarrinho(opener) { fecharMenu(); renderCarrinho(); cartEl.classList.add('is-fresh'); setTimeout(() => cartEl.classList.remove('is-fresh'), 700); Camadas.open(cartEl, { opener: opener || $('.hdr__cart'), foco: '[data-close]' }); }

  function feedbackAdicionado(p, tam, r, opener) {
    if (!r.ok) { toast(`${icon('close')}<span>${esc(r.msg)}</span>`); return; }
    if (CFG.carrinho && CFG.carrinho.abrirAoAdicionar !== false) {
      if (Camadas.top() && Camadas.top().el.id === 'quick') Camadas.close($('#quick'), { restaurar: false });
      abrirCarrinho(opener);
      if (r.limitado) toast(`${icon('check')}<span>Adicionamos o máximo disponível: ${r.max} unidade(s) no tamanho ${tam}.</span>`);
    } else {
      toast(`${icon('check')}<span>Adicionado ao carrinho<small class="toast__sub">${esc(p.nome)} · tam. ${esc(tam)}</small></span><button type="button" data-open="cart">Ver carrinho</button>`, 3000);
    }
  }

  /* =========================================================
     Finalizar compra (checkout)
     ========================================================= */
  const Checkout = {
    iniciar() {
      const linhas = Carrinho.linhas().filter((l) => !l.semEstoque);
      if (!linhas.length) { toast(`${icon('bag')}<span>Seu carrinho está vazio.</span>`); return; }
      Track.ev('begin_checkout', { value: Carrinho.subtotal(), items: linhas.map((l) => Track.item(l.p, l.qtd, l.tam)) });
      if (typeof window.SC_CHECKOUT === 'function') { window.SC_CHECKOUT(linhas.map((l) => ({ id: l.id, sku: (l.p.tamanhos.find((t) => t.tamanho === l.tam) || {}).sku, tamanho: l.tam, quantidade: l.qtd, preco: l.unit }))); return; }
      const ck = CFG.checkout || {};
      const origem = local.get('sc:origem', null);
      if (ck.modo === 'shopify' && ck.shopifyDominio) {
        const ids = linhas.map((l) => { const v = l.p.tamanhos.find((t) => t.tamanho === l.tam); return v && v.shopifyVariantId ? `${v.shopifyVariantId}:${l.qtd}` : null; });
        if (ids.every(Boolean)) {
          const qs = origem ? `?${new URLSearchParams(Object.fromEntries(Object.entries(origem).filter(([k]) => k.startsWith('utm_')).map(([k, v]) => [`attributes[${k}]`, v]))).toString()}` : '';
          window.location.href = `https://${ck.shopifyDominio}/cart/${ids.join(',')}${qs}`;
          return;
        }
      }
      if (ck.modo === 'url' && ck.urlBase) {
        const itens = linhas.map((l) => `${(l.p.tamanhos.find((t) => t.tamanho === l.tam) || {}).sku || l.id}:${l.qtd}`).join(',');
        const qs = new URLSearchParams(Object.assign({ itens }, origem || {}));
        window.location.href = `${ck.urlBase}${ck.urlBase.includes('?') ? '&' : '?'}${qs.toString()}`;
        return;
      }
      Camadas.closeAll();
      go('#checkout');
    }
  };

  /* =========================================================
     Páginas
     ========================================================= */
  const app = $('#app');
  let limpezaPagina = [];
  const aoSair = (fn) => limpezaPagina.push(fn);

  /* ---------- Início ---------- */
  function paginaInicio() { TAPETE = false; try { return paginaInicio0(); } finally { TAPETE = false; } }
  function paginaInicio0() {
    const B = CFG.banners || {};
    const hp = B.principal || {};
    const cp = B.campanha || {};
    const fim = cp.fim ? Date.parse(cp.fim) : NaN;
    const campanhaAtiva = !!cp.titulo && cp.ativa !== false && (!cp.fim || (Number.isFinite(fim) && fim > Date.now()));
    const maxOff = Math.max(0, ...PRODUTOS.filter(disponivel).map(descontoPct));
    const recorte = (id) => (porId.get(id) || {}).recorte || `assets/img/recortes/${id}.webp`;
    // Composição dos recortes nos banners: cada chuteira ocupa uma caixa dentro de um quadro de
    // proporção fixa e a imagem usa object-fit: contain. Nenhuma parte da chuteira sai do quadro,
    // em qualquer largura de tela. Com um único produto e par: true, mostra o par (um pé atrás do outro).
    const RECORTE_PROP = 895 / 580; // largura ÷ altura do quadro dos recortes
    const pc = (v) => `${(v * 100).toFixed(3)}%`;
    const cascataHTML = (ids, { largura = 0.64, dx = 0.18, dy = 0.14, par = true, prioridade = false } = {}) => {
      let lista = ids.slice(0, 3);
      if (!lista.length) return '';
      const parUnico = lista.length === 1 && par;
      if (parUnico) lista = [lista[0], lista[0]];
      const n = lista.length;
      const w = n === 1 ? 1 : largura, h = w / RECORTE_PROP;
      const W = w + dx * (n - 1), H = h + dy * (n - 1);
      const camadas = lista.map((id, i) => ({ id, i, l: dx * i, t: dy * (n - 1 - i) })).reverse();
      return `<div class="cascata" style="aspect-ratio:${(W / H).toFixed(4)}" aria-hidden="true">${camadas.map(({ id, i, l, t }) =>
        `<img${parUnico && i ? ' class="is-back"' : ''} src="${recorte(id)}" alt="" width="895" height="580" style="left:${pc(l / W)};top:${pc(t / H)};width:${pc(w / W)};height:${pc(h / H)}"${prioridade ? (i === 0 ? ' fetchpriority="high"' : '') : ' loading="lazy"'}>`).join('')}</div>`;
    };
    const imgBanner = (b) => `<picture>${b.imagemCelular ? `<source media="(max-width: 699px)" srcset="${esc(b.imagemCelular)}">` : ''}<img src="${esc(b.imagem)}" alt="${esc(b.alt || '')}"></picture>`;
    const doCatalogo = (ids) => (ids || []).filter((id) => porId.has(id) && porId.get(id).recorte);

    const hero = hp.ativa === false ? ''
      : hp.imagem
      ? `<section class="hero hero--img"><a href="${esc(hp.link || '#lancamentos')}">${imgBanner(hp)}</a></section>`
      : `<section class="hero stage stage--hero" aria-labelledby="hero-t"><a href="${esc(hp.link || '#lancamentos')}">
          <div class="hero__inner wrap">
            <div>
              <p class="hero__kicker slant">${esc(hp.etiqueta || 'Lançamento')}</p>
              <h2 class="hero__title display slant" id="hero-t">${(hp.linhas || ['Chuteiras', 'Society']).map((l, i, a) => `<span${i === a.length - 1 ? ' class="big"' : ''}>${esc(l)}</span>`).join('')}</h2>
              ${hp.texto ? `<p class="hero__text">${esc(hp.texto)}</p>` : ''}
              ${PROMO.ativa && PROMO.maior && PROMO.maior.pares > 1 ? `<p class="hero__deal"><span>Leve ${PROMO.maior.pares} por</span><b>${money(PROMO.maior.total)}</b></p>` : ''}
              <span class="btn btn--light btn--pill hero__cta">${esc(hp.botao || 'Ver detalhes')}${icon('right')}</span>
            </div>
            <div class="hero__art">${cascataHTML(doCatalogo(hp.produtos), { prioridade: true })}</div>
          </div></a></section>`;

    let campanha = '';
    if (campanhaAtiva) {
      const [l, r] = doCatalogo(cp.produtos);
      campanha = cp.imagem
        ? `<div class="wrap"><a class="camp camp--img" href="${esc(cp.link || '#promocoes')}">${imgBanner(cp)}</a></div>`
        : `<div class="wrap"><a class="camp" href="${esc(cp.link || '#promocoes')}">
            <div class="camp__art camp__art--l">${l ? cascataHTML([l], { par: false }) : ''}</div>
            <div class="camp__mid"><p class="camp__title display slant">${esc(cp.titulo)}</p><p class="camp__sub">${esc(cp.texto || '')}</p>${maxOff ? `<p class="camp__off">Até ${maxOff}% off</p>` : ''}<p class="camp__cta">${esc(cp.botao || 'Aproveite')}${icon('right')}</p></div>
            <div class="camp__art camp__art--r">${r ? cascataHTML([r], { par: false }) : ''}</div>
          </a></div>`;
    }
    const fimTxt = Number.isFinite(fim) ? new Date(fim).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }).replace(',', ' às') : '';
    const contagem = campanhaAtiva && Number.isFinite(fim)
      ? `<section class="countdown wrap" aria-labelledby="cd-t"><p class="countdown__t" id="cd-t">${esc(cp.tituloContagem || 'Ofertas por tempo limitado')}</p>
          <div class="countdown__digits" data-countdown="${fim}" role="timer"></div><p class="countdown__end">Válidas até ${esc(fimTxt)} (horário de Brasília)</p></section>`
      : '';

    const H = CFG.home || {};
    const vitrine = (lista, n = 10) => ordenar(lista.filter(disponivel), 'mais-vendidos').slice(0, n);
    const secHead = (id, titulo, link, txt = 'Ver mais') => `<div class="sec-head"><h2 class="sec-title" id="${id}">${esc(titulo)}</h2>${link ? `<a class="sec-more" href="${link}">${esc(txt)}${icon('right')}</a>` : ''}</div>`;

    // 5. Ofertas com contagem regressiva (só com campanha real configurada)
    const emOferta = ordenar(PRODUTOS.filter((p) => disponivel(p) && (temPromo(p) || naPromo(p))), 'desconto').slice(0, 10);
    const ofertas = contagem ? `<section class="offers" aria-labelledby="cd-t">
        <div class="wrap">${contagem.replace('<section class="countdown wrap" aria-labelledby="cd-t">', '<div class="countdown">').replace(/<\/section>$/, '</div>')}
        ${emOferta.length ? trilhoHTML('r-ofertas', emOferta) : ''}
        <p class="offers__more"><a class="btn btn--gold btn--pill" href="#promocoes">Ver todas as ofertas${icon('arrow')}</a></p></div>
      </section>` : '';

    // 6. Nossas coleções (linhas da loja)
    const okL = (c, p) => p.linha === c.linha && (!c.categorias || c.categorias.includes(p.categoria));
    const cols = (H.colecoes && H.colecoes.itens || []).filter((c) => PRODUTOS.some((p) => okL(c, p) && disponivel(p)));
    const colecoes = cols.length ? `<section class="section wrap" aria-labelledby="cols-t">
        ${secHead('cols-t', H.colecoes.titulo || 'Nossas coleções')}
        <div class="lines">${cols.map((c) => {
          const top = (c.produto && PRODUTOS.find((p) => p.id === c.produto && p.recorte)) || vitrine(PRODUTOS.filter((p) => okL(c, p) && p.recorte), 1)[0];
          const n = PRODUTOS.filter((p) => okL(c, p) && disponivel(p)).length;
          return `<a class="line-tile line-tile--nat" href="#linha-${slugify(c.linha)}" aria-label="Linha ${esc(c.linha)}: ${n} ${n === 1 ? 'modelo' : 'modelos'}">
            <span class="ltn__img">${top ? `<img src="${esc(top.recorte || top.imagens[0])}" alt="" loading="lazy" decoding="async">` : ''}</span>
            <span class="ltn__txt"><span class="ltn__t"><b>${esc(c.linha)}</b><small>${esc(c.texto || ('A partir de ' + money(Math.min(...PRODUTOS.filter((p) => okL(c, p) && disponivel(p)).map((p) => p.precoPromocional || p.preco)))))}</small></span><span class="ltn__go" aria-hidden="true">${icon('arrow')}</span></span>
          </a>`;
        }).join('')}</div>
      </section>` : '';

    // 7 e 8. Banner de cada modalidade + carrossel da modalidade
    const FOTO_CAT = { campo: 'assets/img/destaques/campo-banner.webp', society: 'assets/img/destaques/society-banner.webp' };
    const modalidades = CATS.map((c) => {
      const lista = vitrine(PRODUTOS.filter((p) => p.categoria === c));
      if (!lista.length) return '';
      const top = lista.filter((p) => p.recorte).slice(0, 3);
      return `<section class="section wrap modal-sec" aria-labelledby="mod-${c}-t">
          <a class="catban catban--${c}" href="#${c}" aria-label="Coleção ${esc(CAT[c].nome)}: ver chuteiras">
            <span class="catban__img${FOTO_CAT[c] ? ' catban__img--foto' : ''}" aria-hidden="true">${FOTO_CAT[c] ? `<img class="catban__ph" src="${FOTO_CAT[c]}" alt="" width="900" height="510" loading="lazy" decoding="async">` : `<span class="catban__ghost">${esc(CAT[c].curto || CAT[c].nome)}</span>` + top.slice(0, 3).map((p, k) => `<img class="catban__p catban__p--${k + 1}" src="${esc(p.recorte)}" alt="" width="480" height="480" loading="lazy" decoding="async">`).join('')}</span>
            <span class="catban__txt">
              <span class="catban__k">Coleção</span>
              <span class="catban__t">${esc(CAT[c].curto || CAT[c].nome)}</span>
              <span class="catban__d">${esc(CAT[c].resumo)}</span>
              <span class="catban__btn">Ver chuteiras</span>
            </span>
          </a>
          <div class="modal-sec__rail">${secHead(`mod-${c}-t`, CAT[c].nome, `#${c}`)}${trilhoHTML(`r-${c}`, lista)}</div>
        </section>`;
    }).join('');

    // Lançamentos (vitrine extra, logo após as coleções)
    const lancamentos = ordenar(PRODUTOS.filter((p) => p.lancamento && disponivel(p)), 'lancamentos');
    const secLanc = lancamentos.length >= 4 ? railHTML('r-lanc', 'Lançamentos', lancamentos.slice(0, 10), { link: '#lancamentos', linkTxt: 'Ver mais' }) : '';

    // Mais vendidos em destaque (Phantom de campo)
    const topVend = vitrine(PRODUTOS.filter((p) => p.maisVendido), 10);
    const secTop = topVend.length >= 4 ? `<section class="section wrap top-sec" aria-labelledby="r-top-t">
      <div class="sec-head"><h2 class="sec-title" id="r-top-t">Mais vendidos</h2><a class="sec-more" href="#mais-vendidos">Ver todos${icon('right')}</a></div>
      ${trilhoHTML('r-top', topVend)}
    </section>` : '';

    // 10. Frete
    const lim = FRETE_CFG.gratisAcima;
    const freteT = lim === 0 ? 'Frete grátis para todo o Brasil' : lim != null ? `Frete grátis acima de ${money(lim)}` : 'Entregamos em todo o Brasil';
    const freteP = 'Frete grátis: entrega em até 10 dias. Frete expresso: R$ 30,00, chega em até 3 dias.';
    const frete = `<section class="section wrap"><div class="shipbox shipbox--gold"><span class="shipbox__ico">${icon('truck')}</span><div><h2>${esc(freteT)}</h2><p>${esc(freteP)}</p></div><a class="btn btn--gold btn--pill" href="#lancamentos">Comprar agora${icon('arrow')}</a></div></section>`;

    // 11 e 12. Clientes e envios: só fotos reais; no modo demonstração mostra os espaços reservados
    const DEMO = !!CFG.modoDemonstracao;
    const galeria = (id, titulo, fotos, tipo) => {
      const reais = (Array.isArray(fotos) ? fotos : []).filter((f) => f && f.src);
      if (!reais.length && !DEMO) return '';
      const itens = reais.length
        ? reais.map((f) => `<figure class="ugc__item"><img src="${esc(f.src)}" alt="${esc(f.alt || f.legenda || f.nome || '')}" loading="lazy">${f.legenda || f.nome || f.produto ? `<figcaption>${f.nome ? `<b>${esc(f.nome)}</b>` : ''}${f.produto ? `<span>${esc(f.produto)}</span>` : ''}${f.legenda ? `<span>${icon('pin')}${esc(f.legenda)}</span>` : ''}</figcaption>` : ''}</figure>`).join('')
        : Array.from({ length: 6 }, (_, i) => `<div class="ugc__item ugc__item--empty" aria-hidden="true">${icon(tipo === 'envio' ? 'box' : 'user')}<span>${tipo === 'envio' ? 'Foto do pedido' : 'Foto do cliente'} ${i + 1}</span></div>`).join('');
      return `<section class="section wrap ugc" aria-labelledby="${id}">
          <h2 class="ugc__title" id="${id}">${titulo}</h2>
          ${reais.length ? '' : '<p class="ugc__demo">Espaço reservado para fotos reais. Adicione em <code>config.js</code> (home) ou peça para eu incluir.</p>'}
          <div class="ugc__track">${itens}</div>
        </section>`;
    };
    const cl = H.clientes || {};
    const ev = H.envios || {};
    const totalEnv = Number(ev.total) || 0;
    const secClientes = galeria('cli-t', esc(cl.titulo || 'Quem já recebeu, aprovou'), cl.fotos, 'cliente');
    const estrelas = (n) => `<span class="fb__stars" role="img" aria-label="Nota ${n} de 5">${[1, 2, 3, 4, 5].map((i) => `<svg viewBox="0 0 20 20" class="${i <= n ? 'is-on' : ''}" aria-hidden="true"><path d="M10 1.6l2.57 5.3 5.83.8-4.25 4.07 1.04 5.78L10 14.8l-5.19 2.75 1.04-5.78L1.6 7.7l5.83-.8z"/></svg>`).join('')}</span>`;
    const feedbackSec = (() => {
      const its = Array.isArray(cl.itens) ? cl.itens : [];
      if (cl.ativo === false || !cl.sprite || !its.length) return '';
      const cols = Number(cl.colunas) || 5, rows = Number(cl.linhas) || Math.ceil(its.length / cols);
      return `<section class="section wrap fb" aria-labelledby="cli-t">
          <h2 class="ugc__title" id="cli-t">${esc(cl.titulo || 'Feedback dos clientes')}</h2>
          <div class="fb__track">${its.map((it, i) => {
            const c = i % cols, r = Math.floor(i / cols);
            const nome = it.nome || 'Cliente';
            const ini = (nome.replace(/^[@_.\s]+/, '').charAt(0) || 'C').toUpperCase();
            const nota = Math.max(1, Math.min(5, Number(it.nota || cl.nota) || 5));
            return `<figure class="fb__card"><span class="fb__img" role="img" aria-label="Foto de ${esc(nome)} com a chuteira nova" style="background-image:url('${esc(cl.sprite)}');background-size:${cols * 100}% ${rows * 100}%;background-position:${cols > 1 ? (c / (cols - 1)) * 100 : 0}% ${rows > 1 ? (r / (rows - 1)) * 100 : 0}%"></span>
              <figcaption class="fb__cmt"><span class="fb__av" aria-hidden="true">${esc(ini)}</span><span class="fb__who"><b>${esc(nome)}</b>${estrelas(nota)}</span>${it.texto ? `<span class="fb__txt">${esc(it.texto)}</span>` : ''}</figcaption></figure>`;
          }).join('')}</div>
        </section>`;
    })();

    const secEnvios = galeria('env-t', totalEnv ? esc((ev.titulo || 'Mais de {total} pedidos enviados').replace('{total}', totalEnv.toLocaleString('pt-BR'))) : esc(ev.tituloSemTotal || 'Pedidos saindo todos os dias'), ev.fotos, 'envio');

    // 13. Brindes + pacotes da promoção
    const brindesSec = PROMO.ativa && (PROMO.brindes.length || PROMO.pacotes.length > 1) ? `<section class="section wrap" aria-labelledby="gift-t">
        <div class="gift stage stage--night">
          <div class="gift__txt">
            <p class="gift__k">${esc(PROMO.titulo)}</p>
            <h2 class="gift__h display slant" id="gift-t">${PROMO.brindes.length ? 'Ganhe brindes na sua compra' : 'Leve mais, pague menos'}</h2>
            ${PROMO.brindes.length ? `<ol class="gift__tiers">${PROMO.brindes.map((b) => `<li><span class="gift__n">${b.pares}</span><span><small>Na compra de ${b.pares === 1 ? '1 chuteira' : `${b.pares} chuteiras${b.pares > 1 && b === PROMO.brindes[PROMO.brindes.length - 1] ? ' ou mais' : ''}`}</small><b>${esc(b.brinde)}</b></span></li>`).join('')}</ol>` : ''}
            ${PROMO.pacotes.length > 1 ? `<div class="gift__packs">${PROMO.pacotes.map((k) => `<span><small>${paresTxt(k.pares)}</small><b>${money(k.total)}</b></span>`).join('')}</div>` : ''}
            <a class="btn btn--gold btn--pill" href="#promocoes">Montar meu kit${icon('arrow')}</a>
          </div>
          <div class="gift__art" aria-hidden="true">${giftArtSVG()}</div>
        </div>
      </section>` : '';

    // 14. Newsletter
    const nl = H.newsletter || {};
    const newsletter = `<section class="news" aria-labelledby="news-t"><div class="wrap news__in">
        <div><h2 class="news__t" id="news-t">${esc(nl.titulo || 'Receba novidades e ofertas exclusivas')}</h2>${nl.texto ? `<p class="news__p">${esc(nl.texto)}</p>` : ''}</div>
        <form class="news__form" data-news novalidate><label class="sr" for="news-email">Seu e-mail</label><input class="input" id="news-email" name="email" type="email" autocomplete="email" placeholder="Seu e-mail" required><button class="btn btn--gold" type="submit">Inscrever</button><p class="news__msg" data-news-msg role="status"></p></form>
      </div></section>`;

    // 15. Perguntas frequentes (respostas montadas a partir da configuração)
    const faq = faqHomeHTML();

    // 16. Segurança e confiança
    const conf = confiancaHTML();
    // Faixas editoriais com fotos reais (Puma Future e Mercurial Society)
    const D = 'assets/img/destaques/';
    const IMG_PIX = 'data:image/webp;base64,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';
    const IMG_SEG = 'data:image/webp;base64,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';
    const selo = (cor, svg, t, s) => `<li class="selo" style="--c:${cor}"><span class="selo__ico${svg.startsWith('<img') ? ' selo__ico--img' : ''}">${svg}</span><span class="selo__txt"><b>${t}</b><small>${s}</small></span></li>`;
    const SV = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const SELOS = [
      selo('#13a89a', `<img src="${IMG_PIX}" alt="" width="40" height="39">`, 'Pix', 'Aprovação na hora'),
      selo('#1f6fff', SV('<path d="M2.5 6.5h11v9h-11zM13.5 9.5h4l3 3v3h-7M6.5 18.2a1.7 1.7 0 100-.01M17 18.2a1.7 1.7 0 100-.01"/>'), 'Frete grátis', 'Todo o Brasil'),
      selo('#1b9a4a', `<img src="${IMG_SEG}" alt="" width="76" height="45">`, 'Compra segura', 'Seus dados protegidos'),
      selo('#111111', SV('<path d="M4 12a8 8 0 0113.8-5.5M20 12a8 8 0 01-13.8 5.5M18.2 3v3.8h-3.8M5.8 21v-3.8h3.8"/>'), `Troca em ${TROCAS.prazoTroca} dias`, 'Tamanho e modelo'),
      selo('#1b9a4a', SV('<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 018 0v2.5M12 14.5v2.5"/>'), 'Site seguro', 'Conexão protegida HTTPS'),
      selo('#25a244', SV('<path d="M4 20l1.2-4A8 8 0 1112 20a8 8 0 01-3.8-1z"/><path d="M9 9.5c.3 2.5 2.5 4.7 5 5l1-1.2-1.8-1-.9.7a4 4 0 01-1.7-1.7l.7-.9-1-1.8z"/>'), 'Atendimento rápido', 'Direto pelo WhatsApp')
    ].join('');
    const vantagens = `<section class="wrap vant" aria-label="Vantagens da loja"><div class="selos"><ul class="selos__row">${SELOS}</ul><ul class="selos__row" aria-hidden="true">${SELOS}</ul></div></section>`;

    return {
      titulo: 'Chuteiras de campo, society e futsal',
      html: `<h1 class="sr" id="h1" tabindex="-1">${esc(LOJA.nome)}: chuteiras de campo, society, trava mista e futsal</h1>${hero}${campanha}${vantagens}${secTop}${colecoes}${secLanc}${modalidades}${frete}${feedbackSec || secClientes}${secEnvios}${brindesSec}${newsletter}${faq}${conf}`,
      montar() {
        const sl = $('.selos');
        if (sl) {
          const rows = [...sl.querySelectorAll('.selos__row')];
          let x = 0, ult = performance.now(), pausa = false, w = rows[0].offsetWidth;
          const VEL = 42; // px por segundo
          sl.addEventListener('pointerenter', () => { pausa = true; });
          sl.addEventListener('pointerleave', () => { pausa = false; });
          sl.addEventListener('touchstart', () => { pausa = true; }, { passive: true });
          sl.addEventListener('touchend', () => { setTimeout(() => { pausa = false; }, 1200); }, { passive: true });
          window.addEventListener('resize', () => { w = rows[0].offsetWidth; });
          const passo = (t) => {
            if (!document.body.contains(sl)) return;
            const dt = Math.min(0.1, (t - ult) / 1000); ult = t;
            if (!pausa && w) x = (x + VEL * dt) % w;
            rows.forEach((r) => { r.style.transform = `translate3d(${-x}px,0,0)`; });
            requestAnimationFrame(passo);
          };
          requestAnimationFrame(passo);
        }
        const nf = $('[data-news]');
        if (nf) nf.addEventListener('submit', async (e) => {
          e.preventDefault();
          const inp = nf.elements.email, msg = $('[data-news-msg]', nf);
          const v = inp.value.trim();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { inp.setAttribute('aria-invalid', 'true'); msg.textContent = 'Digite um e-mail válido.'; inp.focus(); return; }
          inp.removeAttribute('aria-invalid');
          const url = ((CFG.home || {}).newsletter || {}).urlEnvio;
          if (url) {
            try { await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: v, origem: 'site' }) }); msg.textContent = 'Inscrição feita. Fique de olho no seu e-mail.'; nf.reset(); }
            catch (err) { msg.textContent = 'Não foi possível inscrever agora. Tente de novo em instantes.'; }
          } else {
            const lista = local.get('sc:newsletter', []); if (!lista.includes(v)) lista.push(v); local.set('sc:newsletter', lista);
            msg.textContent = 'Modo demonstração: e-mail guardado só neste navegador. Configure o envio em config.js.'; nf.reset();
          }
        });
        const el = $('[data-countdown]');
        if (!el) return;
        const fimMs = Number(el.dataset.countdown);
        const pad = (n) => String(n).padStart(2, '0');
        let timer = null;
        const tick = () => {
          let s = Math.floor((fimMs - Date.now()) / 1000);
          if (s <= 0) { const sec = el.closest('.countdown'); if (sec) sec.remove(); clearInterval(timer); return; }
          const d = Math.floor(s / 86400); s -= d * 86400;
          const h = Math.floor(s / 3600); s -= h * 3600;
          const m = Math.floor(s / 60); s -= m * 60;
          const u = (v, l) => `<span class="countdown__u"><b>${pad(v)}</b><small>${l}</small></span>`;
          const sep = '<span class="countdown__sep" aria-hidden="true">:</span>';
          el.innerHTML = (d ? u(d, d === 1 ? 'dia' : 'dias') + sep : '') + u(h, 'horas') + sep + u(m, 'min') + sep + u(s, 'seg');
          el.setAttribute('aria-label', `Faltam ${d ? `${d} ${d === 1 ? 'dia' : 'dias'}, ` : ''}${h} horas e ${m} minutos`);
        };
        tick();
        timer = setInterval(tick, 1000);
        aoSair(() => clearInterval(timer));
      }
    };
  }

  function faqHomeHTML() {
    const P = PAG, F = FRETE_CFG, T = CFG.trocas || {}, ck = (CFG.checkout || {}).modo || 'whatsapp';
    const prazoTxt = 'até 10 dias no frete grátis, ou até 3 dias no frete expresso (R$ 30,00)';
    const itens = [
      ['Como comprar?', `<p>Escolha a chuteira, selecione o tamanho e adicione ao carrinho. No carrinho, informe o CEP e finalize. ${ck === 'whatsapp' ? 'O pedido chega pronto no nosso WhatsApp e confirmamos tudo com você antes do pagamento.' : 'Você conclui o pagamento no checkout seguro.'}</p>`],
      ['Quais formas de pagamento?', PAG.somentePix ? `<p>Aceitamos somente Pix, com aprovação na hora.</p>` : `<p>Pix${TEM_PIX ? ` (com ${PIX_PCT}% de desconto)` : ''} e cartão de crédito em até ${P.parcelasMax}x sem juros (parcela mínima de ${money(P.parcelaMinima)}).</p>`],
      ['Quanto tempo demora a entrega?', `<p>${esc(F.postagem || '')} Depois da postagem, o prazo é ${prazoTxt}. Na página do produto você calcula o prazo exato pelo CEP.</p>`],
      ['Como acompanhar meu pedido?', '<p>Assim que o pedido é postado, enviamos o código de rastreio. Você acompanha pela página <a class="link" href="#rastreamento">Rastrear pedido</a>.</p>'],
      ['Como funciona a troca?', `<p>Você tem ${T.prazoTroca || 30} dias para trocar tamanho ou modelo${T.primeiraTrocaGratis ? ', e a primeira troca é por nossa conta' : ''}. Pelo Código de Defesa do Consumidor, também pode desistir da compra em até ${T.prazoArrependimento || 7} dias após o recebimento. Veja a <a class="link" href="#trocas">política de trocas</a>.</p>`],
      ['É seguro comprar?', `<p>${ck === 'venopag' ? 'O pagamento é por Pix, gerado no próprio checkout, com confirmação automática.' : ck === 'whatsapp' ? 'Nenhum pagamento é feito no site: confirmamos o pedido com você pelo WhatsApp antes de cobrar.' : 'O pagamento acontece em ambiente seguro do intermediador.'} Atendimento ${esc(LOJA.horario ? LOJA.horario.charAt(0).toLowerCase() + LOJA.horario.slice(1) : 'em horário comercial')}</p>`],
      ['Como escolher meu tamanho?', '<p>Meça o pé do calcanhar até a ponta do dedo mais comprido e compare com o <button class="link" type="button" data-action="sizeguide">guia de tamanhos</button>. Se ficar entre dois números, escolha o maior.</p>']
    ];
    return `<section class="section wrap faqh" aria-labelledby="faqh-t">
        <h2 class="sec-title sec-title--c" id="faqh-t">Perguntas frequentes</h2>
        <div class="faqh__list">${itens.map(([q, a]) => `<details class="faqh__i"><summary>${esc(q)}${icon('down')}</summary><div class="faqh__a">${a}</div></details>`).join('')}</div>
        <p class="faqh__more">Ficou alguma dúvida? <a class="link" href="#atendimento">Fale com a gente</a></p>
      </section>`;
  }

  function confiancaHTML() {
    const T = CFG.trocas || {}, ck = (CFG.checkout || {}).modo || 'whatsapp';
    const itens = [
      ['lock', 'Compra segura', ck === 'whatsapp' ? 'Pedido confirmado com você antes de qualquer cobrança.' : 'Pagamento processado em ambiente seguro.'],
      ['chat', 'Atendimento', LOJA.horario || 'Fale com a gente pelo WhatsApp.'],
      ['truck', 'Envio para todo o Brasil', FRETE_CFG.postagem || 'Envio para todas as regiões.'],
      ['pin', 'Rastreamento', 'Código de rastreio enviado após a postagem.'],
      ['shield', 'Direito de arrependimento', `${T.prazoArrependimento || 7} dias após o recebimento, como garante o CDC.`],
      ['swap', 'Troca facilitada', `${T.prazoTroca || 30} dias para trocar tamanho ou modelo${T.primeiraTrocaGratis ? '; a primeira troca é grátis' : ''}.`]
    ];
    return `<section class="section wrap trusth" aria-label="Segurança e confiança"><ul class="trusth__list">${itens.map(([i, t, d]) => `<li>${icon(i)}<b>${esc(t)}</b><span>${esc(d)}</span></li>`).join('')}</ul></section>`;
  }

  // Ilustração do brinde: meia antiderrapante e sacola esportiva da loja (sem marcas de terceiros)
  function giftArtSVG() {
    const dots = [];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 4; c++) dots.push(`<rect x="${118 + c * 17 + (r % 2) * 8}" y="${250 + r * 19}" width="9" height="9" rx="2.5" fill="#f4f1ea"/>`);
    return `<svg viewBox="0 0 520 420" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Meia antiderrapante e sacola esportiva">
      <defs><linearGradient id="gS" x1="0" x2="1"><stop offset="0" stop-color="#121214"/><stop offset="1" stop-color="#2a2a2e"/></linearGradient>
      <linearGradient id="gB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1d20"/><stop offset="1" stop-color="#0b0b0c"/></linearGradient>
      <linearGradient id="gG" x1="0" x2="1"><stop offset="0" stop-color="#b8862b"/><stop offset=".5" stop-color="#f3d27c"/><stop offset="1" stop-color="#b8862b"/></linearGradient></defs>
      <ellipse cx="270" cy="392" rx="230" ry="18" fill="#000" opacity=".45"/>
      <g transform="rotate(-8 330 220)">
        <path d="M262 92 Q330 60 398 92 L430 330 Q330 362 230 330 Z" fill="url(#gB)" stroke="#3a3a40" stroke-width="2"/>
        <path d="M262 92 Q330 120 398 92" fill="none" stroke="url(#gG)" stroke-width="5"/>
        <path d="M268 96 L226 340 M392 96 L436 336" stroke="#d9b45c" stroke-width="3" opacity=".7"/>
        <text x="330" y="232" text-anchor="middle" font-family="Archivo, Arial, sans-serif" font-weight="900" font-size="34" fill="url(#gG)" font-stretch="condensed" font-style="italic">SPORTS</text>
        <text x="330" y="258" text-anchor="middle" font-family="Archivo, Arial, sans-serif" font-weight="700" font-size="12" letter-spacing="6" fill="#d9b45c">CHUTEIRAS</text>
      </g>
      <g transform="rotate(10 160 250)">
        <path d="M98 40 h104 v196 q0 60 40 86 q22 16 18 44 q-4 30 -44 30 h-104 q-48 0 -52 -42 q-4 -40 38 -62 Z" fill="url(#gS)" stroke="#3a3a40" stroke-width="2"/>
        <rect x="98" y="40" width="104" height="26" fill="#f4f1ea"/><rect x="98" y="74" width="104" height="8" fill="url(#gG)"/>
        ${dots.join('')}
      </g>
    </svg>`;
  }

  /* ---------- Listagem (coleção, marca, busca) ---------- */
  function paginaListagem(def) {
    const base = def.base;
    const chave = `sc:filtros:${def.chave}`;
    const salvo = session.get(chave, {});
    const st = {
      tam: new Set(salvo.tam || []),
      marca: new Set(salvo.marca || []),
      cat: new Set(salvo.cat || []),
      disp: new Set(salvo.disp || []),
      dest: new Set(salvo.dest || []),
      min: salvo.min ?? null,
      max: salvo.max ?? null,
      ordem: salvo.ordem || def.ordem || 'mais-vendidos'
    };
    const precos = base.map(precoDe);
    const pMin = precos.length ? Math.floor(Math.min(...precos) / 10) * 10 : 0;
    const pMax = precos.length ? Math.ceil(Math.max(...precos) / 10) * 10 : 0;
    const todosTam = [...new Set(base.flatMap((p) => p.tamanhos.map((t) => Number(t.tamanho))))].sort((a, b) => a - b);
    const marcas = [...new Set(base.map((p) => p.marca))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const cats = CATS.filter((c) => base.some((p) => p.categoria === c));
    const destaques = [['promo', 'Em promoção', temPromo], ['top', 'Mais vendidos', (p) => p.maisVendido], ['novo', 'Lançamentos', (p) => p.lancamento]].filter(([k, , fn]) => k !== def.esconde && base.some(fn));
    const ordens = def.busca ? ['relevancia', 'mais-vendidos', 'lancamentos', 'menor-preco', 'maior-preco', 'desconto'] : ['mais-vendidos', 'lancamentos', 'menor-preco', 'maior-preco', 'desconto', 'az'];
    if (!ordens.includes(st.ordem)) st.ordem = ordens[0];

    const passa = (p, ignora) => {
      if (ignora !== 'tam' && st.tam.size && ![...st.tam].some((t) => estoque(p, t) > 0)) return false;
      if (ignora !== 'marca' && st.marca.size && !st.marca.has(p.marca)) return false;
      if (ignora !== 'cat' && st.cat.size && !st.cat.has(p.categoria)) return false;
      if (ignora !== 'disp' && st.disp.size) { const d = disponivel(p) ? 'em' : 'sem'; if (!st.disp.has(d)) return false; }
      if (ignora !== 'dest' && st.dest.size) { for (const [k, , fn] of destaques) if (st.dest.has(k) && !fn(p)) return false; }
      if (ignora !== 'preco') { const v = precoDe(p); if (st.min != null && v < st.min) return false; if (st.max != null && v > st.max) return false; }
      return true;
    };
    const resultado = () => ordenar(base.filter((p) => passa(p)), st.ordem);
    const ativos = () => st.tam.size + st.marca.size + st.cat.size + st.disp.size + st.dest.size + (st.min != null || st.max != null ? 1 : 0);

    const grupo = (id, titulo, corpo, aberto = true) => `<details class="fgroup" data-g="${id}"${aberto ? ' open' : ''}><summary>${titulo}<span class="fgroup__sel" data-sel="${id}"></span>${icon('down')}</summary><div class="fgroup__body">${corpo}</div></details>`;
    const check = (f, v, rotulo) => `<label class="check"><input type="checkbox" data-f="${f}" value="${esc(v)}"> <span>${esc(rotulo)}</span><span class="check__n" data-n="${f}:${esc(v)}"></span></label>`;

    const filtrosHTML = `
      <aside class="filters" id="filters" data-keep aria-labelledby="filters-t">
        <div class="drawer__head"><h2 class="drawer__title" id="filters-t">Filtrar</h2><button class="icon-btn" type="button" data-fclose aria-label="Fechar filtros">${icon('close')}</button></div>
        <div class="filters__body">
          ${grupo('tam', 'Tamanho', `<div class="sizes" role="group" aria-label="Tamanhos">${todosTam.map((t) => `<button class="size" type="button" data-f="tam" data-v="${t}" aria-pressed="false">${t}</button>`).join('')}</div>`)}
          ${cats.length > 1 ? grupo('cat', 'Modalidade', cats.map((c) => check('cat', c, CAT[c].nome)).join('')) : ''}
          ${marcas.length > 1 ? grupo('marca', 'Marca', marcas.map((m) => check('marca', m, m)).join('')) : ''}
          ${pMax > pMin ? grupo('preco', 'Preço', `
            <div class="range" data-range><div class="range__track"></div><div class="range__fill" data-fill></div>
              <input type="range" min="${pMin}" max="${pMax}" step="10" value="${st.min ?? pMin}" data-rmin aria-label="Preço mínimo">
              <input type="range" min="${pMin}" max="${pMax}" step="10" value="${st.max ?? pMax}" data-rmax aria-label="Preço máximo">
            </div>
            <div class="price-inputs"><label><span class="sr">Preço mínimo</span><input class="input" type="number" inputmode="numeric" min="${pMin}" max="${pMax}" step="10" value="${st.min ?? pMin}" data-imin></label><span>até</span><label><span class="sr">Preço máximo</span><input class="input" type="number" inputmode="numeric" min="${pMin}" max="${pMax}" step="10" value="${st.max ?? pMax}" data-imax></label></div>`) : ''}
          ${grupo('disp', 'Disponibilidade', check('disp', 'em', 'Em estoque') + check('disp', 'sem', 'Esgotado'))}
          ${destaques.length ? grupo('dest', 'Destaques', destaques.map(([k, r]) => check('dest', k, r)).join(''), !!st.dest.size) : ''}
        </div>
        <div class="filters__foot"><button class="btn btn--ghost" type="button" data-fclear>Limpar</button><button class="btn btn--primary" type="button" data-fclose><span data-rn>Ver produtos</span></button></div>
      </aside>`;

    const visao = local.get('sc:visao', 'grade') === 'lista' ? 'lista' : 'grade';
    const html = `
      <div class="wrap">${trilhaHTML(def.trilha)}
        <header class="lh"><h1 class="lh__title display" id="h1" tabindex="-1">${esc(def.h1)}</h1>${def.sub ? `<p class="lh__sub">${esc(def.sub)}</p>` : ''}</header>
      </div>
      <div class="listing wrap">
        <div class="listing__layout">
          ${base.length ? filtrosHTML : ''}
          <div class="listing__main" id="lista-topo">
            ${base.length ? `<div class="toolbar">
              <button class="toolbar__btn toolbar__btn--filter" type="button" data-fopen aria-controls="filters" aria-expanded="false">${icon('filter')}Filtrar<span class="n" data-an hidden></span></button>
              <p class="toolbar__count" aria-live="polite"><span data-count>0</span> <span data-count-label>produtos</span></p>
              <div class="sort"><label for="ordem">Ordenar por</label><select class="select" id="ordem" data-ordem aria-label="Ordenar por">${ordens.map((o) => `<option value="${o}"${o === st.ordem ? ' selected' : ''}>${ORDEM_LABEL[o]}</option>`).join('')}</select></div>
              <div class="viewtog" role="group" aria-label="Visualização dos produtos">
                <button type="button" data-view="grade" aria-pressed="${visao === 'grade'}" aria-label="Ver em grade">${icon('grid')}</button>
                <button type="button" data-view="lista" aria-pressed="${visao === 'lista'}" aria-label="Ver em lista">${icon('list')}</button>
              </div>
            </div>
            <div class="active-filters" data-ativos></div>
            <p class="count-line"><span data-count2>0</span> <span data-count-label2>produtos</span></p>` : ''}
            <div class="grid${visao === 'lista' ? ' is-list' : ''}" data-grid></div>
            ${base.length ? `<div class="pager-wrap" data-pagerwrap>
              <p class="pager__info" data-pinfo></p>
              <nav class="pager" data-pager aria-label="Paginação"></nav>
              <label class="perpage"><span>Produtos por página:</span> <select class="select" data-perpage aria-label="Produtos por página">${[12, 24, 48].map((n) => `<option value="${n}"${n === porPagina() ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
            </div>` : ''}
          </div>
        </div>
      </div>`;

    function montar() {
      const raiz = $('.listing');
      const grid = $('[data-grid]', raiz);
      const pager = $('[data-pager]', raiz);
      const pinfo = $('[data-pinfo]', raiz);
      const painel = $('#filters');
      let pagina = def.pagina || 1;

      if (!base.length) {
        grid.outerHTML = `<div class="empty">${def.vazio || '<h2 class="display">Nenhum produto por aqui ainda</h2><p>Volte em breve ou veja outras categorias.</p>'}</div>`;
        return;
      }

      const salvar = () => session.set(chave, { tam: [...st.tam], marca: [...st.marca], cat: [...st.cat], disp: [...st.disp], dest: [...st.dest], min: st.min, max: st.max, ordem: st.ordem });

      function atualizar({ manterPagina = false, rolar = false } = {}) {
        const res = resultado();
        const pp = porPagina();
        const totalPag = Math.max(1, Math.ceil(res.length / pp));
        if (!manterPagina) {
          if (pagina !== 1) { pagina = 1; history.replaceState(null, '', `#${def.hashBase}`); }
        }
        pagina = Math.min(pagina, totalPag);
        const ini = (pagina - 1) * pp;
        const vis = res.slice(ini, ini + pp);

        grid.classList.remove('is-swap'); void grid.offsetWidth; grid.classList.add('is-swap');
        grid.innerHTML = vis.length ? vis.map((p, i) => cardHTML(p, { lazy: i > 3 })).join('') : `<div class="empty" style="grid-column:1/-1">
          <h2 class="display">Nenhuma chuteira com esses filtros</h2><p>Tente remover um filtro ou ampliar a faixa de preço.</p>
          <button class="btn btn--primary" type="button" data-fclear>Limpar filtros</button></div>`;

        // contagens
        const label = res.length === 1 ? 'produto' : 'produtos';
        $$('[data-count], [data-count2]', raiz).forEach((x) => { x.textContent = res.length; });
        $$('[data-count-label], [data-count-label2]', raiz).forEach((x) => { x.textContent = label; });
        $$('[data-rn]').forEach((x) => { x.textContent = `Ver ${plural(res.length, 'produto', 'produtos')}`; });
        const an = ativos();
        const anEl = $('[data-an]', raiz);
        if (anEl) { anEl.hidden = !an; anEl.textContent = an; }

        // contagem por opção (facetas)
        $$('[data-f="tam"]', painel).forEach((b) => {
          const t = Number(b.dataset.v);
          const n = base.filter((p) => passa(p, 'tam') && estoque(p, t) > 0).length;
          b.setAttribute('aria-pressed', String(st.tam.has(t)));
          b.disabled = !n && !st.tam.has(t);
          b.setAttribute('aria-label', `Tamanho ${t}${n ? `, ${plural(n, 'produto', 'produtos')}` : ', indisponível'}`);
        });
        const contar = (f, v) => {
          if (f === 'marca') return base.filter((p) => passa(p, 'marca') && p.marca === v).length;
          if (f === 'cat') return base.filter((p) => passa(p, 'cat') && p.categoria === v).length;
          if (f === 'disp') return base.filter((p) => passa(p, 'disp') && (disponivel(p) ? 'em' : 'sem') === v).length;
          if (f === 'dest') { const d = destaques.find(([k]) => k === v); return base.filter((p) => passa(p, 'dest') && d[2](p)).length; }
          return 0;
        };
        $$('input[type="checkbox"][data-f]', painel).forEach((c) => {
          const set = st[c.dataset.f];
          const n = contar(c.dataset.f, c.value);
          c.checked = set.has(c.value);
          c.disabled = !n && !c.checked;
          c.closest('.check').classList.toggle('is-off', c.disabled);
          const ne = $(`[data-n="${CSS.escape(`${c.dataset.f}:${c.value}`)}"]`, painel);
          if (ne) ne.textContent = `(${n})`;
        });
        // resumo de seleção nos títulos dos grupos
        const resumo = {
          tam: [...st.tam].sort((a, b) => a - b).join(', '),
          marca: [...st.marca].join(', '),
          cat: [...st.cat].map((c) => CAT[c].nome).join(', '),
          disp: [...st.disp].map((d) => (d === 'em' ? 'Em estoque' : 'Esgotado')).join(', '),
          dest: destaques.filter(([k]) => st.dest.has(k)).map(([, r]) => r).join(', '),
          preco: st.min != null || st.max != null ? `${money(st.min ?? pMin)} a ${money(st.max ?? pMax)}` : ''
        };
        $$('[data-sel]', painel).forEach((x) => { x.textContent = resumo[x.dataset.sel] || ''; });
        // preço
        syncRange();

        // filtros ativos (chips)
        const chips = [];
        [...st.tam].sort((a, b) => a - b).forEach((t) => chips.push(['tam', t, `Tamanho ${t}`]));
        st.cat.forEach((c) => chips.push(['cat', c, CAT[c].nome]));
        st.marca.forEach((m) => chips.push(['marca', m, m]));
        if (st.min != null || st.max != null) chips.push(['preco', '', resumo.preco]);
        st.disp.forEach((d) => chips.push(['disp', d, d === 'em' ? 'Em estoque' : 'Esgotado']));
        destaques.filter(([k]) => st.dest.has(k)).forEach(([k, r]) => chips.push(['dest', k, r]));
        $('[data-ativos]', raiz).innerHTML = chips.length
          ? chips.map(([f, v, r]) => `<button class="af" type="button" data-rm="${f}" data-v="${esc(v)}" aria-label="Remover filtro ${esc(r)}">${esc(r)}${icon('close')}</button>`).join('') + '<button class="af af--clear" type="button" data-fclear>Limpar tudo</button>'
          : '';

        // paginação
        const link = (n) => `#${def.hashBase}${n > 1 ? `-pagina-${n}` : ''}`;
        let ph = '';
        if (totalPag > 1) {
          const nums = [];
          for (let i = 1; i <= totalPag; i++) if (i === 1 || i === totalPag || Math.abs(i - pagina) <= 1) nums.push(i); else if (nums[nums.length - 1] !== '…') nums.push('…');
          ph += `<div class="pager__nums">${nums.map((i) => (i === '…' ? '<span class="pager__gap" aria-hidden="true">…</span>' : i === pagina ? `<span aria-current="page">${i}</span>` : `<a href="${link(i)}" aria-label="Página ${i}">${i}</a>`)).join('')}</div>`;
          ph += `<div class="pager__steps">${pagina > 1 ? `<a class="pager__btn" href="${link(pagina - 1)}" rel="prev">${icon('left')} Anterior</a>` : '<span class="pager__btn is-off">' + icon('left') + ' Anterior</span>'}${pagina < totalPag ? `<a class="pager__btn pager__btn--next" href="${link(pagina + 1)}" rel="next">Próxima ${icon('right')}</a>` : '<span class="pager__btn is-off">Próxima ' + icon('right') + '</span>'}</div>`;
        }
        pager.innerHTML = ph;
        pinfo.textContent = res.length ? `Mostrando ${ini + 1}–${Math.min(ini + pp, res.length)} de ${res.length} produtos · Página ${pagina} de ${totalPag}` : '';

        salvar();
        if (rolar) { const topo = $('#lista-topo'); const y = topo.getBoundingClientRect().top + window.scrollY - (document.getElementById('hdr').offsetHeight + 8); if (window.scrollY > y) window.scrollTo({ top: y, behavior: reduceMotion() ? 'auto' : 'smooth' }); }
      }

      // controle de preço
      const rmin = $('[data-rmin]', painel), rmax = $('[data-rmax]', painel), imin = $('[data-imin]', painel), imax = $('[data-imax]', painel), fill = $('[data-fill]', painel);
      function syncRange() {
        if (!rmin) return;
        const a = st.min ?? pMin, b = st.max ?? pMax;
        rmin.value = a; rmax.value = b;
        if (document.activeElement !== imin) imin.value = a;
        if (document.activeElement !== imax) imax.value = b;
        const pa = ((a - pMin) / (pMax - pMin)) * 100, pb = ((b - pMin) / (pMax - pMin)) * 100;
        fill.style.left = `${pa}%`; fill.style.width = `${Math.max(0, pb - pa)}%`;
        rmin.setAttribute('aria-valuetext', money(a)); rmax.setAttribute('aria-valuetext', money(b));
      }
      const aplicaPreco = debounce(() => atualizar(), 160);
      if (rmin) {
        const deRange = (qual) => {
          let a = Number(rmin.value), b = Number(rmax.value);
          if (a > b - 10) { if (qual === 'min') a = b - 10; else b = a + 10; }
          st.min = a <= pMin ? null : a; st.max = b >= pMax ? null : b;
          syncRange(); aplicaPreco();
        };
        rmin.addEventListener('input', () => deRange('min'));
        rmax.addEventListener('input', () => deRange('max'));
        const deInput = () => {
          let a = Number(imin.value) || pMin, b = Number(imax.value) || pMax;
          a = Math.max(pMin, Math.min(a, pMax)); b = Math.max(pMin, Math.min(b, pMax));
          if (a > b) [a, b] = [b, a];
          st.min = a <= pMin ? null : a; st.max = b >= pMax ? null : b;
          atualizar();
        };
        imin.addEventListener('change', deInput); imax.addEventListener('change', deInput);
      }

      painel.addEventListener('click', (e) => {
        const t = e.target.closest('[data-f="tam"]');
        if (t) { const v = Number(t.dataset.v); st.tam.has(v) ? st.tam.delete(v) : st.tam.add(v); atualizar(); return; }
        if (e.target.closest('[data-fclose]')) { Camadas.close(painel); }
      });
      painel.addEventListener('change', (e) => {
        const c = e.target.closest('input[type="checkbox"][data-f]');
        if (!c) return;
        const set = st[c.dataset.f];
        c.checked ? set.add(c.value) : set.delete(c.value);
        atualizar();
      });
      const limpar = () => { ['tam', 'marca', 'cat', 'disp', 'dest'].forEach((k) => st[k].clear()); st.min = null; st.max = null; atualizar(); };
      raiz.addEventListener('click', (e) => {
        if (e.target.closest('[data-fclear]')) { limpar(); return; }
        const rm = e.target.closest('[data-rm]');
        if (rm) {
          const f = rm.dataset.rm, v = rm.dataset.v;
          if (f === 'preco') { st.min = null; st.max = null; } else if (f === 'tam') st.tam.delete(Number(v)); else st[f].delete(v);
          atualizar();
          const prox = $('[data-rm], [data-fclear]', raiz); if (prox) prox.focus(); else { const sel = $('[data-ordem]', raiz); if (sel) sel.focus(); }
          return;
        }
        const ab = e.target.closest('[data-fopen]');
        if (ab) Camadas.open(painel, { opener: ab, foco: '[data-fclose]' });
      });
      const sel = $('[data-ordem]', raiz);
      sel.addEventListener('change', () => { st.ordem = sel.value; atualizar({ manterPagina: true }); });
      const pps = $('[data-perpage]', raiz);
      pps.addEventListener('change', () => { local.set('sc:porpagina', Number(pps.value)); atualizar({ rolar: true }); });
      $$('[data-view]', raiz).forEach((b) => b.addEventListener('click', () => {
        const v = b.dataset.view;
        local.set('sc:visao', v);
        grid.classList.toggle('is-list', v === 'lista');
        $$('[data-view]', raiz).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      }));

      const fecharPainelDesktop = () => { if (isDesktop() && Camadas.pilha.some((c) => c.el === painel)) Camadas.close(painel, { restaurar: false }); };
      window.addEventListener('resize', fecharPainelDesktop);
      aoSair(() => { window.removeEventListener('resize', fecharPainelDesktop); if (Camadas.pilha.some((c) => c.el === painel)) Camadas.close(painel, { restaurar: false }); });

      atualizar({ manterPagina: true });
      Track.ev('view_item_list', { item_list_name: def.h1, items: resultado().slice(0, 12).map((p) => Track.item(p)) });
    }

    return { titulo: def.titulo || def.h1, html, montar, descricao: def.sub };
  }

  function colecao(nome, pagina) {
    const c = COLECOES[nome];
    const base = PRODUTOS.filter(c.filtro);
    const trilha = [['Início', '#inicio']];
    if (CAT[nome]) trilha.push(['Chuteiras', '#inicio']);
    trilha.push([CAT[nome] ? CAT[nome].nome : c.h1, `#${nome}`]);
    return paginaListagem({ ...c, chave: nome, hashBase: nome, base, pagina, trilha, titulo: c.h1 });
  }

  function marca(slug, pagina) {
    const m = MARCAS.find((x) => slugify(x) === slug);
    if (!m) return naoEncontrada();
    const base = PRODUTOS.filter((p) => p.marca === m);
    return paginaListagem({ chave: `marca-${slug}`, hashBase: `marca-${slug}`, base, pagina, h1: `Chuteiras ${m}`, sub: `${plural(base.length, 'modelo', 'modelos')} ${m} para campo, society e futsal.`, trilha: [['Início', '#inicio'], ['Marcas', '#inicio'], [m, `#marca-${slug}`]] });
  }

  function busca(pagina) {
    const q = Busca.termo;
    const input = $('#q');
    if (input && document.activeElement !== input) input.value = q;
    const base = q ? Busca.buscar(q) : [];
    const vazio = `<h2 class="display">${q ? `Nada encontrado para “${esc(q)}”` : 'O que você procura?'}</h2>
      <p>${q ? 'Confira a grafia ou busque pelo modelo, pela cor ou pelo tipo de chuteira.' : 'Digite o nome do modelo, a cor ou o tipo de chuteira.'}</p>
      <div class="suggest__chips" style="padding:0">${Busca.populares.map((t) => `<button class="chip" type="button" data-busca="${esc(t)}">${icon('search')}${esc(t)}</button>`).join('')}</div>`;
    const pg = paginaListagem({ chave: `busca:${norm(q)}`, hashBase: 'busca', base, pagina, busca: true, ordem: 'relevancia', h1: q ? `Busca: ${q}` : 'Buscar produtos', sub: q ? `${plural(base.length, 'resultado', 'resultados')} para “${q}”.` : '', trilha: [['Início', '#inicio'], ['Busca', '#busca']], vazio });
    const montarOrig = pg.montar;
    pg.montar = () => {
      montarOrig();
      if (!base.length) {
        const extra = document.createElement('div');
        extra.innerHTML = railHTML('r-busca', 'Mais vendidos', ordenar(PRODUTOS.filter(disponivel), 'mais-vendidos').slice(0, 8), { link: '#mais-vendidos' });
        $('.listing').after(...extra.childNodes);
      }
    };
    return pg;
  }

  /* ---------- Produto ---------- */
  function paginaProduto(slug) {
    const p = porSlug.get(slug);
    if (!p) return naoEncontrada('Este produto não está mais disponível', 'Ele pode ter sido removido do catálogo. Veja os modelos parecidos nas categorias abaixo.');
    const disp = disponivel(p);
    const c = CAT[p.categoria];
    const imgs = p.imagens;
    const parc = parcelas(precoDe(p));
    const tabelaParc = Array.from({ length: parc.n }, (_, i) => i + 1).map((n) => `<tr><td>${n}x de ${money(round2(precoDe(p) / n))}</td><td><span>sem juros · total ${money(precoDe(p))}</span></td></tr>`).join('');
    const relacionados = ordenar(PRODUTOS.filter((x) => x.id !== p.id && x.categoria === p.categoria && disponivel(x)), 'mais-vendidos')
      .sort((a, b) => (b.marca === p.marca) - (a.marca === p.marca))
      .slice(0, 8);
    const titulo = p.nome;
    const avise = waLink(`Olá! Quero ser avisado quando a ${p.nome} (ref. ${p.id.toUpperCase()}) chegar no meu tamanho: `);
    // nome de cada ângulo (campo "vistas" do produto, na mesma ordem das imagens)
    const vistas = Array.isArray(p.vistas) ? p.vistas : [];
    const ALT_VISTA = { lateral: 'vista lateral', superior: 'vista de cima', traseira: 'vista de trás', solado: 'solado', par: 'o par' };
    const altDe = (i) => { const v = vistas[i]; return v ? (ALT_VISTA[String(v).toLowerCase()] || String(v)) : `foto ${i + 1}`; };
    const rotulo = (i) => (vistas[i] ? `${vistas[i]} · ` : '') + `${i + 1} / ${imgs.length}`;

    const html = `
      <div class="wrap"><a class="backbtn" href="#${p.categoria}" data-voltar>${icon('left')}<span>Voltar ao catálogo</span></a></div>
      <div class="wrap">${trilhaHTML([['Início', '#inicio'], [c.nome, `#${p.categoria}`], [p.nome, `#produto-${p.slug}`]])}</div>
      <div class="pdp wrap">
        <div class="gallery" data-gallery data-n="${imgs.length}">
          <div class="gallery__viewport">
            <div class="gallery__badges">${selosHTML(p, { max: 3 })}</div>
            <div class="gallery__track" data-track aria-roledescription="carrossel" aria-label="Imagens do produto">
              ${imgs.map((src, i) => `<div class="gallery__slide" data-slide="${i}" role="group" aria-roledescription="imagem" aria-label="${i + 1} de ${imgs.length}"><img src="${esc(src)}" alt="${esc(p.nome)}, ${esc(altDe(i))}" width="1000" height="1000"${i ? ' loading="lazy"' : ' fetchpriority="high"'} draggable="false"></div>`).join('')}
            </div>
            <button class="gallery__arrow gallery__arrow--prev" type="button" data-gnav="-1" aria-label="Imagem anterior">${icon('left')}</button>
            <button class="gallery__arrow gallery__arrow--next" type="button" data-gnav="1" aria-label="Próxima imagem">${icon('right')}</button>
            <button class="icon-btn gallery__zoom" type="button" data-zoom aria-label="Ampliar imagem">${icon('zoom')}</button>
            <span class="gallery__count" data-gcount aria-live="polite">${esc(rotulo(0))}</span>
          </div>
          <div class="gallery__thumbs" role="group" aria-label="Escolher imagem">
            ${imgs.map((src, i) => `<button class="gallery__thumb" type="button" data-thumb="${i}" aria-label="Ver ${esc(altDe(i))}"${vistas[i] ? ` title="${esc(vistas[i])}"` : ''} aria-current="${i === 0}"><img src="${esc(src)}" alt="" width="76" height="76" loading="lazy"></button>`).join('')}
          </div>
        </div>

        <div class="buy" data-buy>
          <div>
            <p class="buy__brand"><a href="#marca-${slugify(p.marca)}">${esc(p.marca)}</a> · ${esc(c.nome)}</p>
            <h1 class="buy__name" id="h1" tabindex="-1">${esc(p.nome)}</h1>
            <p class="buy__meta"><span>Ref. ${esc(p.id.toUpperCase())}</span><span>Cor: ${esc(p.cor)}</span><span>Solado ${esc(c.sigla)} · ${esc(c.piso)}</span></p>
          </div>
          <div>
            ${precoHTML(p, { pdp: true })}
            ${parc.n > 1 ? `<button class="inst-toggle" type="button" aria-expanded="false" aria-controls="parcelas">Ver parcelas${icon('down')}</button>
            <table class="inst-table" id="parcelas" hidden><caption class="sr">Parcelamento no cartão</caption><tbody>${tabelaParc}</tbody></table>` : ''}
          </div>
          ${disp && PROMO.ativa && PROMO.brinde ? `<div class="gift-box">${icon('box')}<div><b>Brinde em toda compra</b><span>Ganhe uma bolsa + meião de brinde, de graça no seu pedido.</span></div></div>` : ''}
          ${naPromo(p) ? Promo.tabelaHTML() : ''}
          ${disp ? `
          <div data-size-area>
            <div class="buy__label"><b>Tamanho: <span data-sel-label>selecione</span></b><button class="buy__guide" type="button" data-action="sizeguide">${icon('ruler')}Guia de tamanhos</button></div>
            ${tamanhosHTML(p)}
            <p class="buy__stock" data-stock aria-live="polite">Selecione o tamanho para ver o estoque.</p>
            <p class="buy__err" data-err hidden>Selecione um tamanho para continuar.</p>
          </div>
          <div class="buy__actions" data-actions>
            ${qtdHTML(1, 10, 'data-pqty')}
            <button class="btn btn--ghost" type="button" data-add>${icon('bag')}Adicionar ao carrinho</button>
            <button class="btn btn--primary" type="button" data-buynow>Comprar agora</button>
          </div>
          <p class="shipcalc__note">Não encontrou seu tamanho? <a class="link" href="${esc(avise)}" target="_blank" rel="noopener">Avise-me pelo WhatsApp</a></p>` : `
          <div class="buy__soldout"><b>Produto esgotado em todos os tamanhos.</b><span>Fale com a gente para saber quando volta ao estoque.</span><a class="btn btn--primary" href="${esc(avise)}" target="_blank" rel="noopener">${icon('chat')}Avise-me pelo WhatsApp</a></div>`}

          <div class="shipcalc">
            <p class="shipcalc__head">${icon('truck')}Calcular frete e prazo</p>
            <form data-pcep novalidate><label class="sr" for="pdp-cep">CEP</label><input class="input" id="pdp-cep" inputmode="numeric" autocomplete="postal-code" placeholder="Digite seu CEP" maxlength="9" value="${esc(Frete.estado.cep)}"><button class="btn btn--ghost" type="submit">Calcular</button></form>
            <div class="shipcalc__res" data-pship aria-live="polite"></div>
          </div>

          <ul class="trust">
            <li>${icon('shield')}<div><b>Compra segura</b><span>Dados protegidos</span></div></li>
            <li>${icon('return')}<div><b>Troca de tamanho</b><span>Em até ${TROCAS.prazoTroca} dias</span></div></li>
            <li>${icon('truck')}<div><b>Envio nacional</b><span>Postagem em até 1 dia útil</span></div></li>
            ${TEM_PIX ? `<li>${icon('qr')}<div><b>${PIX_PCT}% off no Pix</b><span>Desconto na hora</span></div></li>` : `<li>${icon('qr')}<div><b>${PAG.somentePix ? 'Somente Pix' : 'Pix ou cartão'}</b><span>${PAG.somentePix ? 'Aprovação na hora' : `Até ${PAG.parcelasMax}x sem juros`}</span></div></li>`}
          </ul>

          <div class="acc">
            <details open><summary>Descrição${icon('down')}</summary><div class="acc__body">
              <p>${esc(p.descricao)}</p>
              <p>Indicada para ${esc(c.piso.toLowerCase())}. ${esc(c.guia)}</p>
            </div></details>
            <details><summary>Características${icon('down')}</summary><div class="acc__body">
              <table class="specs"><tbody>
                <tr><th scope="row">Marca</th><td>${esc(p.marca)}</td></tr>
                <tr><th scope="row">Linha</th><td>${esc(p.linha)}</td></tr>
                <tr><th scope="row">Modalidade</th><td>${esc(c.nome)}</td></tr>
                <tr><th scope="row">Piso indicado</th><td>${esc(c.piso)}</td></tr>
                <tr><th scope="row">Solado</th><td>${esc(c.solado)}</td></tr>
                ${p.cabedal ? `<tr><th scope="row">Cabedal</th><td>${esc(p.cabedal)}</td></tr>` : ''}
                ${p.cano ? `<tr><th scope="row">Cano</th><td>${esc(p.cano)}</td></tr>` : ''}
                ${p.fechamento ? `<tr><th scope="row">Fechamento</th><td>${esc(p.fechamento)}</td></tr>` : ''}
                <tr><th scope="row">Cor</th><td>${esc(p.cor)}</td></tr>
                <tr><th scope="row">Tamanhos</th><td>${esc(p.tamanhos.map((t) => t.tamanho).join(', '))} (numeração brasileira)</td></tr>
                <tr><th scope="row">Garantia</th><td>90 dias contra defeitos de fabricação</td></tr>
              </tbody></table>
            </div></details>
            <details><summary>Entrega${icon('down')}</summary><div class="acc__body">
              <p>${esc(FRETE_CFG.postagem || '')}</p>
              <ul>
                ${FRETE_CFG.gratisAcima === 0 ? '<li>Frete grátis para todo o Brasil.</li>' : FRETE_CFG.gratisAcima != null ? `<li>Frete grátis  para compras a partir de ${money(FRETE_CFG.gratisAcima)}.</li>` : ''}
                <li>O prazo começa a contar depois da confirmação do pagamento, que no Pix é na hora.</li>
                <li>Você recebe o código de rastreamento por WhatsApp e e-mail assim que o pedido for postado.</li>
              </ul>
              <p><a class="link" href="#entrega">Prazos por região</a></p>
            </div></details>
            <details><summary>Trocas e devoluções${icon('down')}</summary><div class="acc__body">
              <ul>
                <li>Troca de tamanho em até ${TROCAS.prazoTroca} dias após o recebimento${TROCAS.primeiraTrocaGratis ? ', com a primeira troca por nossa conta' : ''}.</li>
                <li>Desistência da compra em até ${TROCAS.prazoArrependimento} dias após o recebimento, com reembolso integral (art. 49 do Código de Defesa do Consumidor).</li>
                <li>A chuteira deve estar sem uso, sem marcas no solado e na caixa original com etiqueta.</li>
              </ul>
              <p><a class="link" href="#trocas">Política completa de trocas</a></p>
            </div></details>
          </div>
        </div>
      </div>
      ${railHTML('r-rel', 'Você também pode gostar', relacionados, { link: `#${p.categoria}`, linkTxt: `Ver ${c.nome.toLowerCase()}` })}
      ${disp ? `<div class="buybar" data-buybar aria-hidden="true"><div><p class="buybar__name">${esc(p.nome)}</p><p class="buybar__price">${money(precoDe(p))}${TEM_PIX ? `<span>${money(pix(precoDe(p)))} no Pix</span>` : ''}</p></div><button class="btn btn--primary" type="button" data-buybar-go tabindex="-1">Comprar</button></div>` : ''}`;

    function montar() {
      // dados estruturados para Google
      const ld = document.createElement('script');
      ld.type = 'application/ld+json';
      ld.id = 'ld-produto';
      ld.textContent = JSON.stringify({
        '@context': 'https://schema.org', '@type': 'Product', name: p.nome, sku: p.id, description: p.descricao,
        image: imgs.map((s) => new URL(s, window.location.href).href), brand: { '@type': 'Brand', name: p.marca }, color: p.cor,
        offers: { '@type': 'Offer', priceCurrency: 'BRL', price: precoDe(p).toFixed(2), availability: disp ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url: window.location.href }
      });
      document.head.appendChild(ld);
      aoSair(() => ld.remove());
      Track.ev('view_item', { value: precoDe(p), items: [Track.item(p)] });

      // voltar ao catálogo: se o cliente veio de uma lista (categoria, busca, home...), volta exatamente para ela,
      // com filtros e posição da rolagem; se abriu o produto direto por um link, vai para a categoria do produto
      const veioDaLista = hashAnterior !== null && !/^(produto-|checkout|conta|carrinho)/.test(hashAnterior);
      const bt = $('[data-voltar]');
      if (bt) bt.addEventListener('click', (e) => { if (veioDaLista) { e.preventDefault(); history.back(); } });

      // galeria
      const gal = $('[data-gallery]');
      const track = $('[data-track]', gal);
      const slides = $$('[data-slide]', gal);
      const thumbs = $$('[data-thumb]', gal);
      const cont = $('[data-gcount]', gal);
      let atual = 0;
      const irPara = (i, suave = true) => {
        atual = (i + slides.length) % slides.length;
        track.scrollTo({ left: atual * track.clientWidth, behavior: suave && !reduceMotion() ? 'smooth' : 'auto' });
        marcar();
      };
      const marcar = () => {
        thumbs.forEach((t, k) => t.setAttribute('aria-current', String(k === atual)));
        cont.textContent = rotulo(atual);
      };
      const io = new IntersectionObserver((ents) => {
        ents.forEach((en) => { if (en.isIntersecting && en.intersectionRatio > 0.6) { atual = Number(en.target.dataset.slide); marcar(); } });
      }, { root: track, threshold: [0.6] });
      slides.forEach((s) => io.observe(s));
      aoSair(() => io.disconnect());
      gal.addEventListener('click', (e) => {
        const th = e.target.closest('[data-thumb]');
        if (th) { irPara(Number(th.dataset.thumb)); return; }
        const nv = e.target.closest('[data-gnav]');
        if (nv) { irPara(atual + Number(nv.dataset.gnav)); return; }
        if (e.target.closest('[data-zoom]')) { Lightbox.abrir(imgs, atual, e.target.closest('[data-zoom]'), vistas); return; }
        const sl = e.target.closest('[data-slide]');
        if (sl) Lightbox.abrir(imgs, Number(sl.dataset.slide), sl, vistas);
      });
      track.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); irPara(atual + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); irPara(atual - 1); } });
      track.tabIndex = 0;
      // zoom ao passar o mouse (desktop)
      if (canHover()) {
        slides.forEach((s) => {
          s.addEventListener('mousemove', (e) => {
            const r = s.getBoundingClientRect();
            s.style.setProperty('--zx', `${((e.clientX - r.left) / r.width) * 100}%`);
            s.style.setProperty('--zy', `${((e.clientY - r.top) / r.height) * 100}%`);
            s.classList.add('is-zoom');
          });
          s.addEventListener('mouseleave', () => s.classList.remove('is-zoom'));
        });
      }

      // parcelas
      const itg = $('.inst-toggle');
      if (itg) itg.addEventListener('click', () => { const t = $('#parcelas'); const ab = t.hidden; t.hidden = !ab; itg.setAttribute('aria-expanded', String(ab)); itg.firstChild.textContent = ab ? 'Ocultar parcelas' : 'Ver parcelas'; });

      // frete
      const fForm = $('[data-pcep]');
      const fRes = $('[data-pship]');
      const qtdAtual = () => { const i = $('[data-pqty] input'); return i ? Number(i.value) || 1 : 1; };
      const mostraFrete = () => {
        if (!Frete.estado.uf) { fRes.innerHTML = ''; return; }
        const sub = round2(precoDe(p) * qtdAtual());
        const ops = Frete.opcoes(sub);
        fRes.innerHTML = `<p class="shipcalc__dest">Entrega para ${esc(Frete.destino())} · CEP ${esc(Frete.estado.cep)}</p>
          ${ops.map((o) => `<div class="ship-opt"><div><b>${o.nome}</b><br><span>${esc(o.prazo)}</span></div><b class="${o.preco ? '' : 'is-free'}">${o.preco ? money(o.preco) : 'Grátis'}</b></div>`).join('')}
          <p class="shipcalc__note">Prazos estimados a partir da confirmação do pagamento.${FRETE_CFG.gratisAcima != null && sub < FRETE_CFG.gratisAcima ? ` Frete grátis a partir de ${money(FRETE_CFG.gratisAcima)}.` : ''}</p>`;
      };
      $('#pdp-cep').addEventListener('input', (e) => { e.target.value = fmtCEP(e.target.value); e.target.removeAttribute('aria-invalid'); });
      fForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = $('#pdp-cep');
        if (!Frete.definir(inp.value)) { inp.setAttribute('aria-invalid', 'true'); fRes.innerHTML = '<p class="field__err">Digite um CEP válido com 8 números.</p>'; inp.focus(); return; }
        mostraFrete();
        Frete.cidade(inp.value).then((j) => { if (j) mostraFrete(); });
        renderCarrinho();
      });
      mostraFrete();

      if (!disp) return;

      // tamanho e quantidade
      let tam = null;
      const area = $('[data-size-area]');
      const lbl = $('[data-sel-label]', area);
      const est = $('[data-stock]', area);
      const err = $('[data-err]', area);
      const qBox = $('[data-pqty]');
      const qIn = $('input', qBox);
      const qBtn = (d) => $(`[data-q="${d}"]`, qBox);
      const limitarQtd = () => {
        const max = tam ? estoque(p, tam) : 10;
        let v = Math.max(1, Math.min(max, Number(qIn.value) || 1));
        qIn.value = v; qIn.max = max;
        qBtn(-1).disabled = v <= 1; qBtn(1).disabled = v >= max;
      };
      area.addEventListener('click', (e) => {
        const b = e.target.closest('[data-tam]');
        if (!b || b.disabled) return;
        tam = Number(b.dataset.tam);
        $$('[data-tam]', area).forEach((x) => x.setAttribute('aria-checked', String(x === b)));
        lbl.textContent = tam;
        const s = estoque(p, tam);
        est.textContent = s <= 3 ? `Últimas ${plural(s, 'unidade', 'unidades')} no tamanho ${tam}.` : `Em estoque no tamanho ${tam}, pronto para envio.`;
        est.classList.toggle('is-low', s <= 3);
        err.hidden = true;
        limitarQtd();
      });
      area.addEventListener('keydown', (e) => {
        if (!['ArrowRight', 'ArrowLeft'].includes(e.key) || !e.target.matches('[data-tam]')) return;
        const bs = $$('[data-tam]:not(:disabled)', area);
        const i = bs.indexOf(e.target);
        const n = bs[(i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length];
        e.preventDefault(); n.focus(); n.click();
      });
      // Quadro de pacotes: acompanha a quantidade e permite escolher 1, 2 ou 3 pares
      const kitEls = $$('[data-kit]');
      const syncKit = () => {
        const v = Number(qIn.value) || 1;
        const sel = Math.max(0, ...kitEls.map((k) => Number(k.dataset.kit)).filter((n) => n <= v));
        kitEls.forEach((k) => { const on = Number(k.dataset.kit) === sel; k.classList.toggle('is-on', on); k.setAttribute('aria-pressed', String(on)); });
      };
      const escolheKit = (k) => { qIn.value = Number(k.dataset.kit); limitarQtd(); mostraFrete(); syncKit(); };
      kitEls.forEach((k) => {
        k.addEventListener('click', () => escolheKit(k));
        k.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); escolheKit(k); } });
      });
      qBox.addEventListener('click', (e) => { const b = e.target.closest('[data-q]'); if (!b) return; qIn.value = (Number(qIn.value) || 1) + Number(b.dataset.q); limitarQtd(); mostraFrete(); syncKit(); });
      qIn.addEventListener('change', () => { limitarQtd(); mostraFrete(); syncKit(); });
      syncKit();

      const exigeTam = () => {
        if (tam) return true;
        err.hidden = false;
        area.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
        const primeiro = $('[data-tam]:not(:disabled)', area);
        if (primeiro) setTimeout(() => primeiro.focus({ preventScroll: true }), 250);
        return false;
      };
      $('[data-add]').addEventListener('click', (e) => {
        if (!exigeTam()) return;
        feedbackAdicionado(p, tam, Carrinho.add(p.id, tam, Number(qIn.value) || 1), e.currentTarget);
      });
      $('[data-buynow]').addEventListener('click', () => {
        if (!exigeTam()) return;
        const linha = Carrinho.find(p.id, tam);
        const r = linha ? { ok: true } : Carrinho.add(p.id, tam, Number(qIn.value) || 1);
        if (!r.ok) { toast(`${icon('close')}<span>${esc(r.msg)}</span>`); return; }
        Checkout.iniciar();
      });

      // barra fixa de compra no celular
      const barra = $('[data-buybar]');
      const acoes = $('[data-actions]');
      const io2 = new IntersectionObserver(([en]) => {
        const mostrar = !en.isIntersecting && en.boundingClientRect.top < 0;
        barra.classList.toggle('is-on', mostrar);
        document.body.classList.toggle('has-buybar', mostrar);
        barra.setAttribute('aria-hidden', String(!mostrar));
        $('[data-buybar-go]', barra).tabIndex = mostrar ? 0 : -1;
      });
      io2.observe(acoes);
      aoSair(() => { io2.disconnect(); document.body.classList.remove('has-buybar'); });
      $('[data-buybar-go]', barra).addEventListener('click', () => {
        if (tam) { $('[data-buynow]').click(); return; }
        exigeTam();
      });
    }

    return { titulo, html, montar, descricao: p.descricao };
  }

  /* ---------- Finalizar compra ---------- */
  const CLIENTE_KEY = 'sc:cliente:v1';
  function dadosCliente() { return Object.assign({}, local.get(CLIENTE_KEY, {}), session.get(CLIENTE_KEY, {})); }

  function resumoHTML(pagamento) {
    const linhas = Carrinho.linhas().filter((l) => !l.semEstoque);
    const sub = Carrinho.subtotal();
    const op = Frete.estado.uf ? Frete.escolhido(sub) : null;
    const frete = op ? op.preco : 0;
    const desc = pagamento === 'pix' && TEM_PIX ? round2(sub - pix(sub)) : 0;
    const bumpItens = Bump.itens();
    const bumpValor = Bump.total();
    const total = round2(sub - desc + frete + bumpValor);
    const parc = parcelas(round2(sub + frete));
    const pr = Carrinho.promo();
    return {
      total, sub, frete, desc, op, linhas, parc, pr, bumpItens, bumpValor,
      html: `<h2 class="display">Resumo do pedido</h2>
        ${linhas.map((l) => `<div class="co__item"><img src="${esc(l.p.imagens[0])}" alt="" width="64" height="64"><div>${esc(l.p.nome)}<small>Tamanho ${esc(l.tam)} · ${l.qtd} un.</small></div><b>${money(l.total)}</b></div>`).join('')}
        <div class="totals">
          ${Promo.linhasHTML(pr)}
          <div class="totals__row"><span>Subtotal</span><span>${money(sub)}</span></div>
          <div class="totals__row"><span>Frete${op ? ` (${op.nome})` : ''}</span><span>${op ? (op.preco ? money(op.preco) : '<span class="free">Grátis</span>') : 'Informe o CEP'}</span></div>
          ${bumpValor ? `<div class="totals__row totals__row--bump"><span>Personalização (${plural(bumpItens.length, 'par', 'pares')})</span><span>+${money(bumpValor)}</span></div>` : ''}
          ${desc ? `<div class="totals__row"><span>Desconto Pix (${PIX_PCT}%)</span><span class="free">-${money(desc)}</span></div>` : ''}
          <div class="totals__row totals__row--total"><span>Total</span><span>${money(total)}</span></div>
          ${pagamento === 'cartao' && parc.n > 1 ? `<p class="totals__inst">em até ${parc.n}x de ${money(parc.valor)} sem juros</p>` : ''}
          ${pagamento !== 'pix' && TEM_PIX ? `<p class="totals__pix">ou ${money(round2(pix(sub) + frete))} no Pix</p>` : ''}
        </div>
        <p class="co__note">${icon('lock')} Seus dados estão protegidos.</p>`
    };
  }
  function renderResumoCheckout() {
    const boxes = $$('[data-resumo]');
    if (!boxes.length) return;
    const pg = ($('input[name="pagamento"]:checked') || {}).value || 'pix';
    const r = resumoHTML(pg);
    boxes.forEach((b) => { b.innerHTML = r.html; });
    $$('[data-pay-total]').forEach((x) => { x.textContent = money(r.total); });
    const t = $('[data-co-total]');
    if (t && r.total != null) t.textContent = money(r.total);
  }

  const cpfValido = (v) => {
    const s = digits(v);
    if (s.length !== 11 || /^(\d)\1+$/.test(s)) return false;
    const dv = (n) => { let t = 0; for (let i = 0; i < n; i++) t += Number(s[i]) * (n + 1 - i); const r = (t * 10) % 11; return r === 10 ? 0 : r; };
    return dv(9) === Number(s[9]) && dv(10) === Number(s[10]);
  };

  function paginaCheckout() {
    if (!Carrinho.linhas().some((l) => !l.semEstoque)) {
      return {
        titulo: 'Finalizar compra',
        html: `<div class="wrap"><div class="notfound"><h1 class="display" id="h1" tabindex="-1">Seu carrinho está vazio</h1><p>Adicione uma chuteira ao carrinho para finalizar a compra.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn--primary" href="#society">Ver society</a><a class="btn btn--ghost" href="#campo">Ver campo</a><a class="btn btn--ghost" href="#futsal">Ver futsal</a></div></div></div>`
      };
    }
    const VP = !!((CFG.checkout || {}).modo === 'venopag' && (CFG.checkout || {}).apiUrl);
    const d = dadosCliente();
    const pagamento = d.pagamento || 'pix';
    const ufOpts = UFS.map((u) => `<option value="${u}"${(d.uf || Frete.estado.uf) === u ? ' selected' : ''}>${u}</option>`).join('');
    const campo = (id, rotulo, attrs = '', cls = '') => `<label class="field ${cls}"><span>${rotulo}</span><input class="input" id="co-${id}" name="${id}" value="${esc(d[id] || '')}" ${attrs}><span class="field__err" data-err-for="${id}" hidden></span></label>`;
    const OK = '<svg class="ckf__ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
    const fld = (id, rotulo, attrs = '', cls = '') => `<div class="ckf-wrap ${cls}"><label class="ckf"><input class="ckf__in" id="co-${id}" name="${id}" value="${esc(d[id] || '')}" placeholder=" " ${attrs}><span class="ckf__lb">${rotulo}</span>${OK}</label><span class="field__err" data-err-for="${id}" hidden></span></div>`;
    const ajuda = `<a class="ck__help" href="${esc(waLink('Olá! Preciso de ajuda com a minha compra.'))}" target="_blank" rel="noopener"><span class="ck__help-i">${icon('chat')}</span><span class="ck__help-t"><b>Precisa de ajuda?</b><small>Fale com o nosso suporte</small></span><span class="ck__help-go">Falar com o suporte</span></a>`;
    const html = `
      <div class="ck wrap">
        <h1 class="sr" id="h1" tabindex="-1">Finalizar compra</h1>
        <details class="ck__sum"><summary><span>Ver detalhes do pedido</span><b data-co-total></b></summary><div class="co__summary" data-resumo aria-label="Resumo do pedido"></div></details>
        <ol class="ck-steps" aria-label="Etapas da compra">
          <li class="is-done"><i>${icon('check')}</i><span>Carrinho</span></li>
          <li class="is-on" data-ck-s="1" aria-current="step"><i>${icon('truck')}</i><span>Entrega</span></li>
          <li data-ck-s="2"><i>${icon('card')}</i><span>Pagamento</span></li>
        </ol>
        ${ajuda}
        <div class="ck__grid co">
          <div class="ck__main">
            <form id="co-form" novalidate>
              <div data-step="1">
                <h2 class="ck__h">Dados de contato</h2>
                ${fld('email', 'E-mail', 'type="email" autocomplete="email" inputmode="email" required')}
                <label class="ck__chk"><input type="checkbox" name="ofertas"> <span>Receber ofertas e novidades por e-mail</span></label>

                <h2 class="ck__h">Entrega</h2>
                ${fld('cep', 'CEP', 'inputmode="numeric" autocomplete="postal-code" maxlength="9" required')}
                <div data-co-frete></div>

                <h2 class="ck__h">Dados para entrega</h2>
                ${fld('nome', 'Nome completo', 'autocomplete="name" required')}
                ${fld('whats', 'Telefone com DDD', 'type="tel" inputmode="tel" autocomplete="tel-national" required')}
                ${fld('rua', 'Rua ou avenida', 'autocomplete="address-line1" required')}
                <div class="ck__row">
                  ${fld('numero', 'Número', 'inputmode="numeric" required')}
                  <label class="ck__chk ck__chk--sn"><input type="checkbox" id="co-sn"> <span>Sem número</span></label>
                </div>
                ${fld('compl', 'Apto, bloco, referência (opcional)', 'autocomplete="address-line2"')}
                ${fld('bairro', 'Bairro', 'required')}
                <div class="ck__row ck__row--2">
                  ${fld('cidade', 'Cidade', 'autocomplete="address-level2" required')}
                  <div class="ckf-wrap"><label class="ckf ckf--sel"><select class="ckf__in" id="co-uf" name="uf" required><option value=""></option>${ufOpts}</select><span class="ckf__lb">Estado</span></label><span class="field__err" data-err-for="uf" hidden></span></div>
                </div>

                <h2 class="ck__h">Dados para nota fiscal</h2>
                ${fld('cpf', 'CPF', 'inputmode="numeric" autocomplete="off" maxlength="14" required')}

                <button class="ck__btn" type="button" data-ck-next>Continuar para pagamento</button>
                <p class="ck__fine">${icon('lock')}<span>Ambiente seguro. Seus dados são usados só para processar o pedido.</span></p>
              </div>

              <div data-step="2" hidden>
                <div class="ck__rev" data-ck-rev></div>
                <div class="ck__rowline"><span class="ck__ri">${icon('chat')}</span><b>Comentários adicionais</b><button class="ck__lnk" type="button" data-ck-obs>Adicionar</button></div>
                <div data-obs-box hidden><label class="ckf ckf--ta"><textarea class="ckf__in" id="co-obs" name="obs" rows="3" maxlength="400" placeholder=" ">${esc(d.obs || '')}</textarea><span class="ckf__lb">Ponto de referência, horário de entrega…</span></label></div>

                <h2 class="ck__h">Forma de pagamento</h2>
                <div class="ck__pays" role="radiogroup" aria-label="Forma de pagamento">
                  <label class="ck__pay"><input type="radio" name="pagamento" value="pix"${pagamento === 'pix' || PAG.somentePix ? ' checked' : ''}><img class="ck__pay-logo" src="${IMG_PIXLOGO}" alt="" width="34" height="34"><span class="ck__pay-t">Pagar com Pix<strong data-pay-total></strong><em class="ck__badge">${TEM_PIX ? `${PIX_PCT}% de desconto` : 'Aprovação na hora'}</em></span></label>
                  ${PAG.somentePix ? '' : `<label class="ck__pay"><input type="radio" name="pagamento" value="cartao"${pagamento === 'cartao' ? ' checked' : ''}><span class="ck__pay-t">Cartão de crédito<em class="ck__badge">Até ${PAG.parcelasMax}x sem juros</em></span>${icon('card')}</label>`}
                </div>
                <div data-bump></div>
                <label class="ck__chk"><input type="checkbox" id="co-salvar"${local.get(CLIENTE_KEY, null) ? ' checked' : ''}> <span>Salvar meus dados neste aparelho para a próxima compra</span></label>
                <div data-co-done></div>
                <a class="ck__btn" id="co-enviar" href="#" target="_blank" rel="noopener">${VP ? 'Pagar com Pix' : 'Fazer pedido'}</a>
                <button class="ck__lnk ck__back" type="button" data-ck-go="1">Voltar para a entrega</button>
                <ul class="ck__trust" aria-label="Garantias">
                  <li>${icon('shield')}<span>Compra segura</span></li>
                  <li>${icon('truck')}<span>Frete grátis</span></li>
                  <li>${icon('return')}<span>Troca em ${(CFG.trocas || {}).prazoTroca || 30} dias</span></li>
                </ul>
                <p class="ck__fine"><span>Ao fazer o pedido, você concorda com a nossa <a class="link" href="#privacidade">política de privacidade</a>.</span></p>
                ${ajuda}
              </div>

              <div data-step="3" hidden>
                <div class="ckp" data-ckp aria-live="polite"></div>
              </div>
            </form>
          </div>
          <aside class="co__summary ck__aside" data-resumo aria-label="Resumo do pedido"></aside>
        </div>
      </div>`;

    function montar() {
      const form = $('#co-form');
      const freteBox = $('[data-co-frete]');
      const val = (n) => (form.elements[n] ? form.elements[n].value.trim() : '');
      const pagamentoAtual = () => (form.querySelector('input[name="pagamento"]:checked') || {}).value || 'pix';

      /* ---- Etapas: 1 Entrega · 2 Pagamento ---- */
      const stepEls = $$('[data-step]', form);
      const rev = $('[data-ck-rev]');
      const renderRev = () => {
        const sub = Carrinho.subtotal();
        const op = Frete.estado.uf ? Frete.escolhido(sub) : null;
        const dt = op ? freteData(op.prazo) : '';
        rev.innerHTML = `
          <div class="ck__rowline"><span class="ck__ri">${icon('mail')}</span><span class="ck__rt">${esc(val('email'))}</span></div>
          <div class="ck__rowline"><span class="ck__ri">${icon('pin')}</span><span class="ck__rt">${esc(val('rua'))}, ${esc(val('numero'))}${val('compl') ? `, ${esc(val('compl'))}` : ''}<br>CEP ${esc(fmtCEP(val('cep')))} · ${esc(val('bairro'))}<br>${esc(val('cidade'))}, ${esc(val('uf'))} · ${esc(val('whats'))}</span><button class="ck__lnk" type="button" data-ck-go="1">Alterar</button></div>
          <div class="ck__rowline"><span class="ck__ri">${icon('truck')}</span><span class="ck__rt"><b>${op ? esc(op.nome) : 'Frete'}${op && op.preco ? ` · ${money(op.preco)}` : ''}</b><br>${op ? `${esc(op.prazo)}${dt ? ` · chega até ${esc(dt)}` : ''}` : ''}</span><button class="ck__lnk" type="button" data-ck-go="1">Alterar</button></div>`;
      };
      const ir = (n) => {
        stepEls.forEach((el) => { el.hidden = el.dataset.step !== String(n); });
        const etapa = Math.min(n, 2);
        $$('[data-ck-s]').forEach((li) => {
          const k = Number(li.dataset.ckS);
          li.classList.toggle('is-on', k === etapa);
          li.classList.toggle('is-done', k < etapa);
          if (k === etapa) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
        });
        if (n === 2) renderRev();
        const top = $('.ck-steps');
        if (top) window.scrollTo({ top: Math.max(0, top.getBoundingClientRect().top + window.scrollY - 90), behavior: 'smooth' });
      };
      form.addEventListener('click', (e) => {
        const go = e.target.closest('[data-ck-go]');
        if (go) { ir(Number(go.dataset.ckGo)); return; }
        if (e.target.closest('[data-ck-next]')) {
          const erro = validar(true);
          if (erro) { erro.focus(); toast(`${icon('close')}<span>Confira os campos destacados.</span>`); return; }
          if (!Frete.estado.uf) { toast(`${icon('close')}<span>Informe o CEP para escolher o frete.</span>`); return; }
          salvarRascunho(); Track.ev('begin_checkout', { value: Carrinho.subtotal() }); ir(2); return;
        }
        if (e.target.closest('[data-ck-obs]')) {
          const bx = $('[data-obs-box]', form); bx.hidden = !bx.hidden;
          e.target.closest('[data-ck-obs]').textContent = bx.hidden ? 'Adicionar' : 'Fechar';
          if (!bx.hidden) form.elements.obs.focus();
        }
      });
      const sn = $('#co-sn');
      sn.addEventListener('change', () => {
        const n = form.elements.numero;
        if (sn.checked) { n.value = 's/n'; n.readOnly = true; } else { n.value = ''; n.readOnly = false; n.focus(); }
        n.dispatchEvent(new Event('input', { bubbles: true }));
      });
      if (val('numero').toLowerCase() === 's/n') { sn.checked = true; form.elements.numero.readOnly = true; }
      form.elements.cpf.addEventListener('input', (e) => {
        const s = digits(e.target.value).slice(0, 11);
        e.target.value = s.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1-$2');
      });
      if (!form.elements.cep.value && Frete.estado.cep) form.elements.cep.value = fmtCEP(Frete.estado.cep);

      const renderFrete = () => {
        const sub = Carrinho.subtotal();
        if (!Frete.estado.uf) { freteBox.innerHTML = '<p class="co__note">Informe o CEP para ver as opções de frete.</p>'; return; }
        const ops = Frete.opcoes(sub);
        const sel = Frete.escolhido(sub);
        freteBox.innerHTML = `<div class="cart-ship__opts mt-8" role="radiogroup" aria-label="Opções de frete">${ops.map((o) => freteOptHTML('frete', o, sel && sel.id === o.id)).join('')}</div>`;
      };
      const salvarRascunho = () => {
        if (!form.isConnected) return; // a página de finalização já foi fechada
        const dados = { nome: val('nome'), whats: val('whats'), email: val('email'), cep: val('cep'), rua: val('rua'), numero: val('numero'), compl: val('compl'), bairro: val('bairro'), cidade: val('cidade'), uf: val('uf'), obs: val('obs'), pagamento: pagamentoAtual() };
        session.set(CLIENTE_KEY, dados);
        const salvar = $('#co-salvar');
        if (salvar && salvar.checked) { const { obs, ...semObs } = dados; local.set(CLIENTE_KEY, semObs); }
      };

      const cep = $('#co-cep');
      const aplicaCep = () => {
        if (!Frete.definir(cep.value)) return;
        if (!val('uf')) form.elements.uf.value = Frete.estado.uf;
        renderFrete(); renderResumoCheckout(); renderCarrinho();
        Frete.cidade(cep.value).then((j) => {
          if (!j) return;
          if (j.logradouro && !val('rua')) form.elements.rua.value = j.logradouro;
          if (j.bairro && !val('bairro')) form.elements.bairro.value = j.bairro;
          if (j.localidade && !val('cidade')) form.elements.cidade.value = j.localidade;
          if (j.uf) form.elements.uf.value = j.uf;
          salvarRascunho(); renderCarrinho();
        });
      };
      cep.addEventListener('input', () => { cep.value = fmtCEP(cep.value); if (digits(cep.value).length === 8) aplicaCep(); });
      $('#co-whats').addEventListener('input', (e) => { e.target.value = fmtPhone(e.target.value); });
      form.addEventListener('input', debounce(salvarRascunho, 300));
      form.addEventListener('change', (e) => {
        if (e.target.name === 'frete') { Frete.estado.metodo = e.target.value; Frete.save(); renderResumoCheckout(); renderCarrinho(); }
        if (e.target.name === 'pagamento') renderResumoCheckout();
        if (e.target.id === 'co-salvar' && !e.target.checked) local.del(CLIENTE_KEY);
        salvarRascunho();
        const f = e.target.name; const er = $(`[data-err-for="${f}"]`, form);
        if (er && e.target.value.trim()) { er.hidden = true; e.target.removeAttribute('aria-invalid'); }
      });
      /* ---- Order Bump: personalização ---- */
      const bumpBox = $('[data-bump]');
      const maxC = BUMP_CFG.maxCaracteres;
      let selPar = 0;
      const renderBump = () => {
        if (!bumpBox) return;
        if (!Bump.ativo()) { bumpBox.innerHTML = ''; return; }
        Bump.sincroniza();
        const un = Bump.unidades();
        const on = Bump.estado.on;
        const linhasHTML = Bump.estado.pares.map((x, i) => `
          <div class="bump__pair${x.on ? '' : ' is-off'}">
            <label class="bump__pick"><input type="checkbox" data-bump-on="${i}"${x.on ? ' checked' : ''}><img src="${esc(un[i].p.imagens[0])}" alt="" width="48" height="48"><span>${un.length > 1 ? `Par ${i + 1}: ` : ''}${esc(un[i].p.nome)}<small>Tamanho ${esc(un[i].tam)}</small></span></label>
            <div class="bump__fields">
              <label class="field"><span>Pé esquerdo <em data-cnt="esq-${i}">${x.esq.length}/${maxC}</em></span><input class="input" name="bump-esq-${i}" value="${esc(x.esq)}" maxlength="${maxC}" placeholder="Ex.: Ana ❤" autocomplete="off"${x.on ? '' : ' disabled'}></label>
              <label class="field"><span>Pé direito <em data-cnt="dir-${i}">${x.dir.length}/${maxC}</em></span><input class="input" name="bump-dir-${i}" value="${esc(x.dir)}" maxlength="${maxC}" placeholder="Ex.: Por você ❤" autocomplete="off"${x.on ? '' : ' disabled'}></label>
            </div>
          </div>`).join('');
        if (selPar >= un.length) selPar = 0;
        const un0 = un[selPar] || un[0];
        const deTxt = BUMP_CFG.precoDe ? `<s>${money(BUMP_CFG.precoDe)}</s>` : '';
        const offTxt = BUMP_CFG.precoDe ? `<span class="bump__off">${Math.round((1 - BUMP_CFG.preco / BUMP_CFG.precoDe) * 100)}% OFF</span>` : '';
        const selOpts = un.map((u, i) => `<option value="${i}"${i === selPar ? ' selected' : ''}>${un.length > 1 ? `Par ${i + 1} · ` : ''}Tam. ${esc(u.tam)}</option>`).join('');
        bumpBox.innerHTML = `<section class="bump${on ? ' is-on' : ''}" aria-labelledby="bump-t">
          <h3 class="bump__hd" id="bump-t">Aproveite e leve junto</h3>
          <p class="bump__sub">${esc(BUMP_CFG.texto || 'Escreva um nome ou frase em cada pé da sua chuteira.')}</p>
          <div class="bump__card">
            <div class="bump__row">
              <span class="bump__img"><img src="${IMG_PERS}" alt="Chuteira personalizada com nome no calcanhar" width="96" height="128"></span>
              <div class="bump__info">
                <p class="bump__name">${esc(BUMP_CFG.titulo)}</p>
                <p class="bump__pr">${deTxt}<b>${money(BUMP_CFG.preco)}</b>${offTxt}<small>por par</small></p>
                <label class="bump__lbl" for="bump-sel">${un.length > 1 ? 'Escolha o par' : 'Chuteira'}</label>
                <select class="bump__sel" id="bump-sel" data-bump-sel${on ? ' disabled' : ''}>${selOpts}</select>
              </div>
            </div>
            <button class="bump__btn${on ? ' is-on' : ''}" type="button" data-bump-toggle aria-pressed="${on ? 'true' : 'false'}">${on ? 'Remover personalização' : 'Adicionar ao pedido'}</button>
          </div>
          ${on ? `<div class="bump__body">${linhasHTML}
            <p class="bump__sum">${Bump.itens().length ? `${plural(Bump.itens().length, 'par personalizado', 'pares personalizados')}: <b>+ ${money(Bump.total())}</b> no total do pedido` : 'Marque ao menos um par para personalizar.'}</p>
            ${BUMP_CFG.prazoExtra ? `<p class="bump__note">${esc(BUMP_CFG.prazoExtra)}</p>` : ''}
            <p class="field__err" data-bump-err hidden></p>
          </div>` : ''}
        </section>`;
      };
      if (bumpBox) {
        bumpBox.addEventListener('change', (e) => {
          const t = e.target;
          if (t.dataset.bumpSel != null) { selPar = Number(t.value) || 0; renderBump(); const s2 = bumpBox.querySelector('[data-bump-sel]'); if (s2) s2.focus(); }
          else if (t.name === 'bump') { Bump.estado.on = t.value === 'sim'; Bump.save(); renderBump(); renderResumoCheckout(); const r = bumpBox.querySelector(`input[name="bump"]:checked`); if (r) r.focus(); }
          else if (t.dataset.bumpOn != null) { Bump.estado.pares[Number(t.dataset.bumpOn)].on = t.checked; Bump.save(); renderBump(); renderResumoCheckout(); const c = bumpBox.querySelector(`[data-bump-on="${t.dataset.bumpOn}"]`); if (c) c.focus(); }
        });
        bumpBox.addEventListener('input', (e) => {
          const m = /^bump-(esq|dir)-(\d+)$/.exec(e.target.name || '');
          if (!m) return;
          Bump.estado.pares[Number(m[2])][m[1]] = e.target.value.slice(0, maxC);
          const cnt = bumpBox.querySelector(`[data-cnt="${m[1]}-${m[2]}"]`);
          if (cnt) cnt.textContent = `${e.target.value.length}/${maxC}`;
          Bump.save();
          const er = bumpBox.querySelector('[data-bump-err]'); if (er) er.hidden = true;
        });
        bumpBox.addEventListener('click', (e) => {
          e.stopPropagation();
          if (e.target.closest('[data-bump-toggle]')) { Bump.estado.on = !Bump.estado.on; if (Bump.estado.on) { Bump.sincroniza(); if (Bump.estado.pares[selPar]) Bump.estado.pares[selPar].on = true; } Bump.save(); renderBump(); renderResumoCheckout(); const bt = bumpBox.querySelector('[data-bump-toggle]'); if (bt) bt.focus(); }
        });
      }
      renderBump();
      form.addEventListener('submit', (e) => e.preventDefault());
      if (digits(cep.value).length === 8 && !Frete.estado.uf) aplicaCep();
      renderFrete();
      renderResumoCheckout();

      const validar = (soDados) => {
        const regras = {
          nome: (v) => v.length >= 3 || 'Informe seu nome completo.',
          whats: (v) => [10, 11].includes(digits(v).length) || 'Informe um WhatsApp com DDD.',
          email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) || 'Informe um e-mail válido.',
          cpf: (v) => cpfValido(v) || 'Informe um CPF válido.',
          cep: (v) => !!Frete.ufDoCep(v) || 'Informe um CEP válido.',
          rua: (v) => !!v || 'Informe a rua ou avenida.',
          numero: (v) => !!v || 'Informe o número (ou "s/n").',
          bairro: (v) => !!v || 'Informe o bairro.',
          cidade: (v) => !!v || 'Informe a cidade.',
          uf: (v) => !!v || 'Escolha o estado.'
        };
        let primeiro = null;
        Object.entries(regras).forEach(([k, fn]) => {
          const r = fn(val(k));
          const el = form.elements[k];
          const er = $(`[data-err-for="${k}"]`, form);
          if (r !== true) { el.setAttribute('aria-invalid', 'true'); if (er) { er.textContent = r; er.hidden = false; } primeiro = primeiro || el; }
          else { el.removeAttribute('aria-invalid'); if (er) er.hidden = true; }
        });
        const vz = soDados ? [] : Bump.vazios();
        const be = $('[data-bump-err]');
        if (vz.length) {
          if (be) { be.textContent = 'Escreva o texto de pelo menos um pé ou desmarque este par.'; be.hidden = false; }
          primeiro = primeiro || $(`[name="bump-esq-${vz[0].i}"]`);
        } else if (be) be.hidden = true;
        return primeiro;
      };

      const montarMensagem = () => {
        const pg = pagamentoAtual();
        const r = resumoHTML(pg);
        const L = [];
        L.push(`*Novo pedido · ${LOJA.nome}*`, '');
        L.push('*Itens*');
        r.linhas.forEach((l) => {
          const sku = (l.p.tamanhos.find((t) => t.tamanho === l.tam) || {}).sku || l.p.id;
          L.push(`${l.qtd}x ${l.p.nome}`, `   Tamanho ${l.tam} · ${sku} · ${money(l.total)}`);
        });
        if (r.bumpItens.length) {
          L.push('', `*Personalização* (+${money(r.bumpValor)})`);
          r.bumpItens.forEach((b) => L.push(`${r.bumpItens.length > 1 ? `Par ${b.i + 1} · ` : ''}${b.p.nome} (tam. ${b.tam})`, `   Pé esquerdo: ${b.esq.trim() || '—'}`, `   Pé direito: ${b.dir.trim() || '—'}`));
        }
        if (r.pr.desconto) L.push('', `Produtos (${paresTxt(r.pr.pares)}): ${money(r.pr.bruto)}`, `${PROMO.titulo}: -${money(r.pr.desconto)}`);
        if (r.pr.brinde) L.push(`Brinde: ${r.pr.brinde}`);
        L.push('', `Subtotal: ${money(r.sub)}`);
        L.push(`Frete (${r.op ? `${r.op.nome}, ${r.op.prazo}` : 'a calcular'}): ${r.op ? (r.op.preco ? money(r.op.preco) : 'grátis') : 'a calcular'}`);
        if (r.desc) L.push(`Desconto Pix (${PIX_PCT}%): -${money(r.desc)}`);
        L.push(`*Total: ${money(r.total)}*`);
        L.push(`Pagamento: ${pg === 'pix' ? 'Pix' : `Cartão de crédito${r.parc.n > 1 ? ` (até ${r.parc.n}x de ${money(r.parc.valor)} sem juros)` : ''}`}`);
        L.push('', '*Entrega*', val('nome'), `${val('rua')}, ${val('numero')}${val('compl') ? ` - ${val('compl')}` : ''}`, `${val('bairro')} - ${val('cidade')}/${val('uf')}`, `CEP ${fmtCEP(val('cep'))}`);
        L.push('', '*Contato*', `WhatsApp: ${val('whats')}`, `CPF: ${val('cpf')}`);
        if (val('email')) L.push(`E-mail: ${val('email')}`);
        if (val('obs')) L.push('', `Obs.: ${val('obs')}`);
        return L.join('\n');
      };

      const enviar = $('#co-enviar');
      /* ---------- Pix real (VenoPag via funções Netlify em /api) ---------- */
      const PIXKEY = 'sc:pix:v1';
      const apiBase = String((CFG.checkout || {}).apiUrl || '/api').replace(/\/$/, '');
      const painel = $('[data-ckp]');
      let pollT = null; let tickT = null;
      const pararTimers = () => { clearInterval(pollT); clearInterval(tickT); pollT = null; tickT = null; };
      const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
      const estadoPix = () => local.get(PIXKEY, null);
      const gravaPix = (o) => local.set(PIXKEY, o);

      const montarPedido = () => {
        const r = resumoHTML('pix');
        return {
          cliente: { nome: val('nome'), cpf: digits(val('cpf')), email: val('email'), whats: digits(val('whats')) },
          entrega: { cep: digits(val('cep')), rua: val('rua'), numero: val('numero'), compl: val('compl'), bairro: val('bairro'), cidade: val('cidade'), uf: val('uf'), obs: val('obs') },
          frete: r.op ? r.op.id : 'economico',
          itens: r.linhas.map((l) => ({ id: l.p.id, tam: l.tam, qtd: Math.min(l.qtd, l.max) })),
          personalizacao: Bump.itens().length ? Bump.estado.pares.map((x) => ({ on: x.on, esq: x.esq, dir: x.dir })) : []
        };
      };

      const telaAprovado = (d) => {
        pararTimers();
        if (!d.notificado) {
          Track.ev('purchase', { transaction_id: d.order_id, value: d.total, currency: 'BRL', items: d.itens || [] });
          d.notificado = true; d.aprovado = true; gravaPix(d);
        }
        Carrinho.clear(); Bump.estado.on = false; Bump.save();
        const aside = $('.ck__aside'); if (aside) aside.hidden = true;
        const st = $('.ck-steps'); if (st) st.hidden = true;
        $$('.ck__sum, .ck__help').forEach((x) => { x.hidden = true; });
        painel.innerHTML = `<div class="ckp__ok" role="status">
          <span class="ckp__okic">${icon('check')}</span>
          <p class="ckp__chip ckp__chip--ok">Pagamento aprovado</p>
          <h2 class="ck__h">PAGAMENTO APROVADO</h2>
          <p class="ckp__lead">Recebemos o seu Pix de <b>${money(d.total)}</b>. Seu pedido <b>${esc(d.order_id)}</b> já está sendo preparado.</p>
          <p class="ckp__lead">Você recebe o código de rastreio pelo WhatsApp informado na compra.</p>
          <a class="ck__btn" href="#inicio" data-fim-pix>Voltar para a loja</a>
          <p class="ck__fine"><span>Dúvidas sobre o pedido? <a class="link" href="${esc(waLink(`Olá! Fiz o pedido ${d.order_id} e tenho uma dúvida.`))}" target="_blank" rel="noopener">Falar com o suporte</a></span></p>
        </div>`;
        const fim = $('[data-fim-pix]', painel);
        if (fim) fim.addEventListener('click', () => { local.set(PIXKEY, null); });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      };

      const telaExpirado = (d, msg) => {
        pararTimers();
        gravaPix(null);
        painel.innerHTML = `<div class="ckp__exp" role="alert">
          <p class="ckp__chip ckp__chip--exp">${esc(msg || 'Pix expirado')}</p>
          <h2 class="ck__h">Esse Pix não vale mais</h2>
          <p class="ckp__lead">Nenhum valor foi cobrado. Gere um novo Pix para concluir o pedido.</p>
          <button class="ck__btn" type="button" data-novo-pix>Gerar novo Pix</button>
        </div>`;
        $('[data-novo-pix]', painel).addEventListener('click', () => { ir(2); });
      };

      const verStatus = async (d) => {
        try {
          const rr = await fetch(`${apiBase}/status?rn=${encodeURIComponent(d.request_number)}`, { cache: 'no-store' });
          const s = await rr.json();
          if (!s || !s.ok) return;
          if (s.status === 'confirmed') telaAprovado(d);
          else if (['expired', 'canceled'].includes(s.status)) telaExpirado(d, s.status === 'canceled' ? 'Pix cancelado' : 'Pix expirado');
        } catch (er) { /* sem rede por um instante: tenta de novo no próximo ciclo */ }
      };

      // QR Code desenhado aqui a partir do próprio código copia e cola (sem depender da imagem do gateway)
      const qrLocal = (txt) => {
        try {
          if (typeof qrcode !== 'function' || !txt) return '';
          const q = qrcode(0, 'M'); q.addData(String(txt)); q.make();
          return q.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
        } catch (er) { return ''; }
      };

      const mostrarPix = (d) => {
        pararTimers();
        gravaPix(d);
        const expira = new Date(d.expires_at).getTime();
        painel.innerHTML = `
          <p class="ckp__chip" data-ckp-st><i></i>Aguardando pagamento</p>
          <h2 class="ck__h">Pague com Pix</h2>
          <p class="ckp__val">Valor total<b>${money(d.total)}</b></p>
          ${qrLocal(d.copyPaste) ? `<div class="ckp__qr" role="img" aria-label="QR Code do Pix">${qrLocal(d.copyPaste)}</div>` : (d.qr_img ? `<div class="ckp__qr"><img src="data:image/png;base64,${esc(d.qr_img)}" alt="QR Code do Pix" width="220" height="220"></div>` : '')}
          <p class="ckp__timer">${icon('clock')}<span>O código expira em <b data-ckp-t>--:--</b></span></p>
          <label class="ckp__code"><span>Pix copia e cola</span><textarea readonly rows="3" data-ckp-code>${esc(d.copyPaste)}</textarea></label>
          <button class="ck__btn" type="button" data-copiar-pix>Copiar código Pix</button>
          <ol class="ckp__how">
            <li>Abra o app do seu banco e escolha pagar com Pix.</li>
            <li>Escaneie o QR Code ou use o código copia e cola.</li>
            <li>Confirme o pagamento. A aprovação aparece aqui automaticamente.</li>
          </ol>
          <p class="ck__fine">${icon('lock')}<span>Pedido ${esc(d.order_id)} · não feche esta página até a confirmação.</span></p>`;
        const cp = $('[data-copiar-pix]', painel);
        cp.addEventListener('click', async () => {
          try { await navigator.clipboard.writeText(d.copyPaste); cp.textContent = 'Código copiado'; }
          catch (er) { const t = $('[data-ckp-code]', painel); t.focus(); t.select(); cp.textContent = 'Selecione e copie o código'; }
          setTimeout(() => { cp.textContent = 'Copiar código Pix'; }, 2500);
        });
        const tEl = $('[data-ckp-t]', painel);
        const tick = () => {
          const resta = Math.round((expira - Date.now()) / 1000);
          if (resta <= 0) { tEl.textContent = '00:00'; return; }
          tEl.textContent = mmss(resta);
        };
        tick();
        tickT = setInterval(tick, 1000);
        let ciclos = 0;
        pollT = setInterval(async () => {
          if (!document.body.contains(painel)) { pararTimers(); return; }
          ciclos++;
          await verStatus(d);
          // depois de expirar, ainda confere por alguns minutos (um pagamento no último segundo pode confirmar com atraso)
          if (Date.now() > expira + 180000 || ciclos > 900) { pararTimers(); if (document.body.contains(painel) && !d.aprovado) telaExpirado(d); }
        }, 4000);
        ir(3);
      };

      const pagarPix = async () => {
        const done = $('[data-co-done]');
        const r = resumoHTML('pix');
        const rotulo = enviar.textContent;
        enviar.setAttribute('aria-disabled', 'true'); enviar.style.pointerEvents = 'none'; enviar.textContent = 'Gerando o Pix…';
        done.innerHTML = '';
        let resp = null;
        try {
          const rr = await fetch(`${apiBase}/pix`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(montarPedido()) });
          resp = await rr.json();
        } catch (er) { resp = null; }
        enviar.removeAttribute('aria-disabled'); enviar.style.pointerEvents = ''; enviar.textContent = rotulo;
        if (!resp || !resp.ok) {
          done.innerHTML = `<div class="co__done" role="alert"><h3 class="display">Não foi possível gerar o Pix</h3><p>${esc((resp && resp.error) || 'Verifique sua conexão e tente de novo em instantes.')}</p></div>`;
          return;
        }
        Track.ev('generate_lead', { value: resp.total, items: r.linhas.map((l) => Track.item(l.p, l.qtd, l.tam)) });
        mostrarPix(Object.assign({}, resp, { itens: r.linhas.map((l) => Track.item(l.p, l.qtd, l.tam)) }));
      };

      // volta ao Pix pendente se a página for recarregada (ex.: cliente voltou do app do banco)
      (() => {
        const sv = estadoPix();
        if (!VP || !sv || !sv.request_number || sv.aprovado) return;
        if (new Date(sv.expires_at).getTime() + 180000 < Date.now()) { gravaPix(null); return; }
        mostrarPix(sv);
        window.scrollTo({ top: 0 });
      })();

      enviar.addEventListener('click', (e) => {
        const erro = validar();
        if (erro) { e.preventDefault(); erro.focus(); toast(`${icon('close')}<span>Confira os campos destacados.</span>`); return; }
        salvarRascunho();
        if (VP) { e.preventDefault(); pagarPix(); return; }
        const msg = montarMensagem();
        enviar.href = waLink(msg);
        Track.ev('generate_lead', { value: resumoHTML(pagamentoAtual()).total, items: Carrinho.linhas().map((l) => Track.item(l.p, l.qtd, l.tam)) });
        const done = $('[data-co-done]');
        done.innerHTML = `<div class="co__done" role="status">
          <h3 class="display">Falta só enviar a mensagem</h3>
          <p>Abrimos o WhatsApp da loja com o seu pedido. Envie a mensagem para a gente confirmar estoque, frete e pagamento.</p>
          <div class="row">
            <a class="btn btn--primary btn--sm" href="${esc(waLink(msg))}" target="_blank" rel="noopener">${icon('chat')}Abrir o WhatsApp de novo</a>
            <button class="btn btn--ghost btn--sm" type="button" data-copiar>Copiar pedido</button>
            <button class="btn btn--ghost btn--sm" type="button" data-esvaziar>Esvaziar carrinho</button>
          </div>
          <p class="co__note">WhatsApp da loja: ${esc(LOJA.whatsappExibicao || LOJA.whatsapp)}</p>
        </div>`;
        $('[data-copiar]', done).addEventListener('click', async (ev) => {
          try { await navigator.clipboard.writeText(msg); ev.target.textContent = 'Pedido copiado'; }
          catch (er) { ev.target.textContent = 'Não foi possível copiar'; }
        });
        $('[data-esvaziar]', done).addEventListener('click', () => { Carrinho.clear(); go('#inicio'); toast(`${icon('check')}<span>Carrinho esvaziado.</span>`); });
      });
    }
    return { titulo: 'Finalizar compra', html, montar };
  }

  /* ---------- Minha conta ---------- */
  function paginaConta() {
    const d = local.get(CLIENTE_KEY, null);
    return {
      titulo: 'Minha conta',
      html: `<div class="wrap page">
        <div class="acct">
          <a class="acct__back" href="#inicio">${icon('left')}Voltar para a loja</a>
          <h1 id="h1" tabindex="-1">Acompanhar meus pedidos</h1>
          <p>Digite o CPF usado na compra ou o número do pedido. A nossa equipe responde com o status pelo WhatsApp.</p>
          <div>
            <label class="sr" for="acct-doc">CPF ou número do pedido</label>
            <div class="acct__field">${icon('card')}<input class="input" id="acct-doc" inputmode="numeric" placeholder="000.000.000-00 ou nº do pedido" autocomplete="off" maxlength="20"></div>
            <p class="field__err mt-8" data-acct-err hidden>Digite um CPF com 11 números ou o número do pedido.</p>
          </div>
          <a class="btn btn--ghost btn--block" data-acct-go href="#" target="_blank" rel="noopener">${icon('chat')}Consultar pelo WhatsApp</a>
          <p class="acct__or">Atalhos</p>
          <div class="tiles" style="margin-top:0;grid-template-columns:1fr">
            <a class="tile" href="#rastreamento">${icon('box')}<div><b>Rastrear pedido</b><span>Com o código enviado por WhatsApp ou e-mail</span></div>${icon('right')}</a>
            <a class="tile" href="#trocas">${icon('return')}<div><b>Trocas e devoluções</b><span>Prazos e como solicitar</span></div>${icon('right')}</a>
          </div>
        </div>
        <div class="saved" style="margin:24px auto 0;max-width:480px">
          <b>Dados salvos neste aparelho</b>
          ${d ? `<p>${esc(d.nome || '')}${d.whats ? ` · ${esc(d.whats)}` : ''}<br>${esc([d.rua, d.numero].filter(Boolean).join(', '))}${d.bairro ? ` · ${esc(d.bairro)}` : ''}${d.cidade ? ` · ${esc(d.cidade)}/${esc(d.uf || '')}` : ''}</p>
          <p><button class="btn btn--ghost btn--sm" type="button" data-apagar>Apagar meus dados deste aparelho</button></p>`
          : '<p>Nenhum dado salvo. Ao finalizar uma compra, você pode guardar nome e endereço neste aparelho para a próxima vez.</p>'}
        </div>
      </div>`,
      montar() {
        const inp = $('#acct-doc');
        const err = $('[data-acct-err]');
        inp.addEventListener('input', () => {
          const dg = digits(inp.value);
          if (/^\d[\d.\-]*$/.test(inp.value) && dg.length === 11) inp.value = `${dg.slice(0, 3)}.${dg.slice(3, 6)}.${dg.slice(6, 9)}-${dg.slice(9)}`;
          err.hidden = true; inp.removeAttribute('aria-invalid');
        });
        $('[data-acct-go]').addEventListener('click', (e) => {
          const v = inp.value.trim();
          const dg = digits(v);
          const valido = dg.length === 11 || v.length >= 4;
          if (!v || !valido) { e.preventDefault(); err.hidden = false; inp.setAttribute('aria-invalid', 'true'); inp.focus(); return; }
          e.currentTarget.href = waLink(`Olá! Quero saber o status do meu pedido. ${dg.length === 11 ? 'CPF' : 'Pedido'}: ${v}`);
        });
        const b = $('[data-apagar]');
        if (b) b.addEventListener('click', () => { local.del(CLIENTE_KEY); session.del(CLIENTE_KEY); rota(); toast(`${icon('check')}<span>Dados apagados deste aparelho.</span>`); });
      }
    };
  }

  /* ---------- Institucionais ---------- */
  function tabelaFreteHTML() {
    const t = (FRETE_CFG.tabela || {}).BR || Object.values(FRETE_CFG.tabela || {})[0];
    if (!t) return '';
    return `<div class="scroll" style="overflow-x:auto"><table class="sizetable"><thead><tr><th scope="col">Opção</th><th scope="col">Valor</th><th scope="col">Prazo</th></tr></thead><tbody>
      <tr><th scope="row" style="background:none;text-align:left">Frete grátis</th><td>${t.economico[0] ? money(t.economico[0]) : 'Grátis'}</td><td>${esc(t.economico[1])}</td></tr>
      <tr><th scope="row" style="background:none;text-align:left">Frete expresso</th><td>${money(t.expresso[0])}</td><td>${esc(t.expresso[1])}</td></tr>
    </tbody></table></div>`;
  }

  const INFO = {
    sobre: () => ({
      titulo: 'Sobre a loja', lead: 'Uma loja focada em uma coisa só: chuteiras.',
      corpo: `<p>A ${esc(LOJA.nome)} é uma loja online especializada em chuteiras de campo, society, trava mista e futsal. Trabalhamos com linhas próprias, com visual moderno e preço acessível, e organizamos tudo pelo tipo de trava, para você chegar mais rápido na chuteira certa para o piso onde joga.</p>
        <h2>Como trabalhamos</h2>
        <ul><li>Fotos, medidas e informações de solado em todas as páginas de produto.</li><li>Estoque por tamanho atualizado: o que aparece disponível está pronto para envio.</li><li>Troca de tamanho em até ${TROCAS.prazoTroca} dias e atendimento pelo WhatsApp.</li><li>${PIX_PCT}% de desconto no Pix e parcelamento em até ${PAG.parcelasMax}x sem juros.</li></ul>
        <h2>Fale com a gente</h2>
        <p>WhatsApp ${esc(LOJA.whatsappExibicao || '')} · ${esc(LOJA.email || '')}<br>${esc(LOJA.horario || '')}</p>`
    }),
    atendimento: () => ({
      titulo: 'Central de atendimento', lead: 'Respostas rápidas para as dúvidas mais comuns.',
      corpo: `<div class="tiles" style="margin-top:0">
          <a class="tile" href="${esc(waLink('Olá! Preciso de ajuda.'))}" target="_blank" rel="noopener">${icon('chat')}<div><b>WhatsApp</b><span>${esc(LOJA.whatsappExibicao || '')}</span></div>${icon('right')}</a>
          <a class="tile" href="mailto:${esc(LOJA.email || '')}">${icon('mail')}<div><b>E-mail</b><span>${esc(LOJA.email || '')}</span></div>${icon('right')}</a>
        </div>
        <p>${icon('clock')} ${esc(LOJA.horario || '')}</p>
        <div class="acc faq">
          ${[
            ['Qual a diferença entre chuteira de campo, society e futsal?', `<p><b>Campo:</b> ${esc(CAT.campo.guia)}</p><p><b>Society:</b> ${esc(CAT.society.guia)}</p><p><b>Futsal:</b> ${esc(CAT.futsal.guia)}</p>`],
            ['Como escolho o tamanho certo?', '<p>Meça o pé do calcanhar até a ponta do dedo mais comprido, no fim do dia, e compare com o <button class="link" type="button" data-action="sizeguide">guia de tamanhos</button>. Se ficar entre dois números, escolha o maior.</p>'],
            ['Qual o prazo de entrega?', `<p>${esc(FRETE_CFG.postagem || '')} O prazo de transporte depende da região e da modalidade escolhida. Veja a <a class="link" href="#entrega">tabela de prazos</a>.</p>`],
            ...(PROMO.ativa ? [['Como funciona a promoção?', `<p>${PROMO.pacotes.map((k) => `${paresTxt(k.pares)} por ${money(k.total)}`).join(', ')}. Vale para qualquer combinação de modelos, cores e tamanhos, e o desconto é calculado sozinho no carrinho.${PROMO.brindes.length ? ` Brindes: ${esc(brindesTxt())}.` : ''}</p>`]] : []),
            ...(TEM_PIX ? [['Como funciona o desconto no Pix?', `<p>Pagando no Pix, você tem ${PIX_PCT}% de desconto sobre o valor dos produtos. O desconto aparece no resumo do pedido quando você escolhe Pix.</p>`]] : []),
            ...(PAG.somentePix ? [] : [['Em quantas vezes posso parcelar?', `<p>Em até ${PAG.parcelasMax}x sem juros no cartão de crédito, com parcela mínima de ${money(PAG.parcelaMinima)}.</p>`]]),
            ['A chuteira não serviu. Posso trocar?', `<p>Sim. Você tem até ${TROCAS.prazoTroca} dias após o recebimento para trocar o tamanho, desde que a chuteira esteja sem uso e na caixa original. Veja a <a class="link" href="#trocas">política de trocas</a>.</p>`],
            ['Como acompanho meu pedido?', '<p>Assim que o pedido for postado, enviamos o código de rastreamento por WhatsApp e e-mail. Você também pode usar a página de <a class="link" href="#rastreamento">rastreamento</a>.</p>']
          ].map(([q, a]) => `<details><summary>${q}${icon('down')}</summary><div class="acc__body">${a}</div></details>`).join('')}
        </div>`
    }),
    privacidade: () => ({
      titulo: 'Política de privacidade', lead: 'Como tratamos os seus dados pessoais, de acordo com a Lei Geral de Proteção de Dados (Lei 13.709/2018).',
      corpo: `<h2>Dados que coletamos</h2>
        <ul><li>Dados que você informa ao finalizar a compra: nome, WhatsApp, e-mail e endereço de entrega.</li><li>Dados de navegação, como páginas visitadas e produtos adicionados ao carrinho, quando você aceita os cookies de medição.</li></ul>
        <h2>Para que usamos</h2>
        <ul><li>Processar, entregar e dar suporte ao seu pedido.</li><li>Responder às suas mensagens e solicitações de troca.</li><li>Medir o desempenho das nossas campanhas, somente com o seu consentimento.</li></ul>
        <h2>Com quem compartilhamos</h2>
        <p>Somente com quem precisa dos dados para concluir o seu pedido: transportadoras e intermediadores de pagamento. Não vendemos dados pessoais.</p>
        <h2>Dados salvos no seu aparelho</h2>
        <p>O carrinho e, se você escolher, os dados de entrega ficam salvos apenas no navegador deste aparelho. Você pode apagá-los em <a href="#conta">Minha conta</a>.</p>
        <h2>Seus direitos</h2>
        <p>Você pode pedir acesso, correção, portabilidade ou exclusão dos seus dados a qualquer momento pelo e-mail ${esc(LOJA.email || '')}.</p>
        <p class="note">${esc(LOJA.razaoSocial || LOJA.nome)}</p>`
    }),
    trocas: () => ({
      titulo: 'Trocas e devoluções', lead: `Troca de tamanho em até ${TROCAS.prazoTroca} dias e desistência em até ${TROCAS.prazoArrependimento} dias após o recebimento.`,
      corpo: `<h2>Troca de tamanho ou modelo</h2>
        <ul><li>Prazo de até ${TROCAS.prazoTroca} dias corridos após o recebimento.</li>${TROCAS.primeiraTrocaGratis ? '<li>A primeira troca é por nossa conta: enviamos o código de postagem sem custo.</li>' : ''}<li>A nova numeração é enviada depois que recebermos e conferirmos o produto.</li></ul>
        <h2>Desistência da compra</h2>
        <p>Você pode desistir da compra em até ${TROCAS.prazoArrependimento} dias corridos após o recebimento, conforme o artigo 49 do Código de Defesa do Consumidor. O valor é devolvido integralmente, inclusive o frete.</p>
        <h2>Condições</h2>
        <ul><li>Chuteira sem uso, sem marcas no solado ou nas travas.</li><li>Na caixa original, com etiquetas e acessórios.</li><li>Acompanhada do número do pedido.</li></ul>
        <h2>Produto com defeito</h2>
        <p>Defeitos de fabricação são cobertos pela garantia legal de 90 dias (art. 26 do CDC). Fale com a gente com fotos do problema para iniciar a análise.</p>
        <h2>Como solicitar</h2>
        <ol><li>Chame no <a href="${esc(waLink('Olá! Quero solicitar uma troca. Número do pedido: '))}" target="_blank" rel="noopener">WhatsApp</a> ou escreva para ${esc(LOJA.email || '')} com o número do pedido.</li><li>Enviamos as instruções e o código de postagem.</li><li>Leve a chuteira embalada até uma agência dos Correios.</li></ol>
        <h2>Reembolso</h2>
        <p>O valor é devolvido por Pix em até 5 dias úteis após a conferência.</p>`
    }),
    entrega: () => ({
      titulo: 'Entrega', lead: 'Enviamos para todo o Brasil.',
      corpo: `<p>${esc(FRETE_CFG.postagem || '')} O prazo de transporte começa a contar depois da postagem.</p>
        ${FRETE_CFG.gratisAcima === 0 ? '<p class="note">Frete grátis para todo o Brasil.</p>' : FRETE_CFG.gratisAcima != null ? `<p class="note">Frete grátis  para compras a partir de ${money(FRETE_CFG.gratisAcima)}.</p>` : ''}
        <h2>Valores e prazos estimados</h2>
        ${tabelaFreteHTML()}
        <p>O valor exato aparece quando você informa o CEP no produto, no carrinho ou na finalização da compra.</p>
        <h2>Rastreamento</h2>
        <p>Assim que o pedido for postado, você recebe o código de rastreamento por WhatsApp e e-mail. Acompanhe em <a href="#rastreamento">Rastreamento</a>.</p>
        <h2>Ausência no endereço</h2>
        <p>A transportadora faz novas tentativas de entrega. Se o pedido voltar para a loja, entramos em contato para combinar o reenvio.</p>`
    }),
    pagamento: () => {
      const ck = (CFG.checkout || {}).modo || 'whatsapp';
      const ex = PROMO.pacotes.find((k) => k.pares === 3) || PROMO.maior;
      const pr = ex ? parcelas(ex.total) : null;
      return {
        titulo: 'Formas de pagamento', lead: PAG.somentePix ? 'Aceitamos somente Pix, com aprovação na hora.' : `Pix ou cartão de crédito em até ${PAG.parcelasMax}x sem juros.`,
        corpo: `<h2>Pix</h2>
          <p>Pagamento à vista, com aprovação na hora.${TEM_PIX ? ` Pagando no Pix você tem ${PIX_PCT}% de desconto sobre os produtos.` : ''}</p>
          ${PAG.somentePix ? '' : `<h2>Cartão de crédito</h2>
          <p>Em até ${PAG.parcelasMax}x sem juros, com parcela mínima de ${money(PAG.parcelaMinima)}.${pr && pr.n > 1 ? ` Exemplo: ${paresTxt(ex.pares)} por ${money(ex.total)} saem em ${pr.n}x de ${money(pr.valor)} sem juros.` : ''}</p>`}
          ${PROMO.ativa ? `<h2>${esc(PROMO.titulo)}</h2><p>${PROMO.pacotes.map((k) => `${paresTxt(k.pares)} por ${money(k.total)}`).join(' · ')}. O desconto é calculado sozinho no carrinho, em qualquer combinação de modelos, cores e tamanhos.${PROMO.brindes.length ? ` ${esc(brindesTxt())}.` : ''}</p>` : ''}
          <h2>Como o pagamento acontece</h2>
          ${ck === 'whatsapp' ? `<ol><li>Você monta o carrinho e finaliza o pedido no site.</li><li>O pedido chega pronto no nosso WhatsApp, com itens, tamanhos, frete e total.</li><li>${PAG.somentePix ? 'Confirmamos tudo com você e enviamos a chave Pix.' : 'Confirmamos tudo com você e enviamos a chave Pix ou o link de pagamento do cartão.'}</li><li>Com o pagamento aprovado, o pedido é postado (${esc((FRETE_CFG.postagem || '').toLowerCase().replace(/\.$/, ''))}).</li></ol>
          <p class="note">Nenhum dado de cartão é digitado no site. Desconfie de qualquer pessoa que peça pagamento fora do nosso WhatsApp oficial: ${esc(LOJA.whatsappExibicao || '')}.</p>` : '<p>O pagamento é concluído no checkout seguro do intermediador.</p>'}`
      };
    },
    rastreamento: () => ({
      titulo: 'Rastreamento', lead: 'Acompanhe a entrega com o código que enviamos por WhatsApp e e-mail.',
      corpo: `<form class="track-form" data-track novalidate>
          <label class="field"><span>Código de rastreamento</span><div class="row"><input class="input" id="trk" placeholder="Ex.: AA123456789BR" autocomplete="off" maxlength="20" style="text-transform:uppercase"><button class="btn btn--primary" type="submit">Rastrear</button></div></label>
          <p class="field__err" data-trk-err hidden>Digite o código de rastreamento.</p>
        </form>
        <div data-trk-res class="mt-16"></div>
        <p>Não recebeu o código? <a href="${esc(waLink('Olá! Quero o código de rastreamento do meu pedido. Número do pedido: '))}" target="_blank" rel="noopener">Fale com a gente no WhatsApp</a>.</p>`,
      montar() {
        const f = $('[data-track]');
        f.addEventListener('submit', (e) => {
          e.preventDefault();
          const code = $('#trk').value.trim().toUpperCase().replace(/\s+/g, '');
          const errEl = $('[data-trk-err]');
          if (code.length < 8) { errEl.hidden = false; $('#trk').setAttribute('aria-invalid', 'true'); return; }
          errEl.hidden = true; $('#trk').removeAttribute('aria-invalid');
          $('[data-trk-res]').innerHTML = `<div class="saved" style="margin-top:0">
            <b>Código ${esc(code)}</b>
            <p>Consulte o andamento no site dos Correios ou peça a atualização para a nossa equipe.</p>
            <p style="display:flex;gap:8px;flex-wrap:wrap">
              <a class="btn btn--primary btn--sm" href="https://rastreamento.correios.com.br/app/index.php" target="_blank" rel="noopener">Abrir site dos Correios</a>
              <button class="btn btn--ghost btn--sm" type="button" data-cp>Copiar código</button>
              <a class="btn btn--ghost btn--sm" href="${esc(waLink(`Olá! Quero saber do meu pedido. Código de rastreamento: ${code}`))}" target="_blank" rel="noopener">Perguntar no WhatsApp</a>
            </p></div>`;
          $('[data-cp]').addEventListener('click', async (ev) => { try { await navigator.clipboard.writeText(code); ev.target.textContent = 'Código copiado'; } catch (er) { ev.target.textContent = 'Copie manualmente'; } });
        });
      }
    })
  };
  function paginaInfo(nome) {
    const d = INFO[nome]();
    return {
      titulo: d.titulo,
      descricao: d.lead,
      html: `<div class="wrap page">${trilhaHTML([['Início', '#inicio'], [d.titulo, `#${nome}`]])}
        <h1 class="page__title display" id="h1" tabindex="-1">${esc(d.titulo)}</h1>
        <p class="page__lead">${esc(d.lead)}</p>
        <div class="prose">${d.corpo}</div></div>`,
      montar: d.montar
    };
  }

  function naoEncontrada(t = 'Página não encontrada', s = 'O endereço pode estar errado ou a página foi removida.') {
    return {
      titulo: t,
      html: `<div class="wrap"><div class="notfound"><h1 class="display" id="h1" tabindex="-1">${esc(t)}</h1><p>${esc(s)}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn--primary" href="#inicio">Ir para o início</a><a class="btn btn--ghost" href="#society">Society</a><a class="btn btn--ghost" href="#campo">Campo</a><a class="btn btn--ghost" href="#futsal">Futsal</a></div></div></div>`
    };
  }

  /* ---------- Guia de tamanhos e compra rápida ---------- */
  function abrirGuia(opener) {
    const body = $('#sizeguide-body');
    if (!body.innerHTML) {
      const linhas = [36, 37, 38, 39, 40, 41, 42, 43, 44].map((br) => `<tr><td>${br}</td><td>${br + 1}</td><td>${(((br + 1) * 2) / 3 - 1.5).toFixed(1).replace('.', ',')} cm</td></tr>`).join('');
      body.innerHTML = `<table class="sizetable"><caption class="sr">Equivalência de tamanhos</caption><thead><tr><th scope="col">Brasil</th><th scope="col">Europa</th><th scope="col">Comprimento do pé</th></tr></thead><tbody>${linhas}</tbody></table>
        <div class="sg-tip"><p><b>Como medir:</b> no fim do dia, apoie o pé descalço sobre uma folha encostada na parede, marque a ponta do dedo mais comprido e meça do calcanhar até a marca.</p>
        <p>As medidas são aproximadas e variam entre marcas e linhas. Se ficar entre dois números, escolha o maior. A troca de tamanho é feita em até ${TROCAS.prazoTroca} dias.</p></div>`;
    }
    Camadas.open($('#sizeguide'), { opener, foco: '[data-close]' });
  }
  $('#sizeguide').addEventListener('click', (e) => { if (e.target === e.currentTarget || e.target.closest('[data-close]')) Camadas.close($('#sizeguide')); });

  const quickEl = $('#quick');
  function abrirCompraRapida(id, opener) {
    const p = porId.get(id);
    if (!p) return;
    let tam = null;
    const disp = tamanhosDisp(p);
    if (disp.length === 1) tam = disp[0];
    const panel = $('#quick-panel');
    panel.innerHTML = `<div class="quick">
      <div class="quick__head">
        <a class="quick__img" href="#produto-${p.slug}" tabindex="-1" aria-hidden="true"><img src="${esc(p.imagens[0])}" alt="" width="300" height="300"></a>
        <div class="quick__info"><p class="quick__brand">${esc(p.marca)}</p><h2 class="quick__name" id="quick-title">${esc(p.nome)}</h2>${precoHTML(p)}</div>
        <button class="icon-btn quick__close" type="button" data-close aria-label="Fechar compra rápida">${icon('close')}</button>
      </div>
      <div data-qsizes>
        <div class="buy__label"><b>Tamanho: <span data-ql>${tam || 'selecione'}</span></b><button class="buy__guide" type="button" data-action="sizeguide">${icon('ruler')}Guia de tamanhos</button></div>
        ${tamanhosHTML(p, { selecionado: tam, nome: 'qt' })}
        <p class="buy__stock" data-qs aria-live="polite"></p>
        <p class="buy__err" data-qe hidden>Selecione um tamanho.</p>
      </div>
      <div class="quick__foot">${qtdHTML(1, tam ? estoque(p, tam) : 10, 'data-qq')}<button class="btn btn--primary" type="button" data-qadd>${icon('bag')}Adicionar ao carrinho</button></div>
      <a class="quick__more link" href="#produto-${p.slug}">Ver detalhes do produto</a>
    </div>`;
    const qs = $('[data-qs]', panel), ql = $('[data-ql]', panel), qe = $('[data-qe]', panel), qq = $('[data-qq]', panel), qi = $('input', qq);
    const lim = () => { const max = tam ? estoque(p, tam) : 10; const v = Math.max(1, Math.min(max, Number(qi.value) || 1)); qi.value = v; $('[data-q="-1"]', qq).disabled = v <= 1; $('[data-q="1"]', qq).disabled = v >= max; };
    const info = () => { if (!tam) { qs.textContent = ''; return; } const s = estoque(p, tam); qs.textContent = s <= 3 ? `Últimas ${plural(s, 'unidade', 'unidades')} no tamanho ${tam}.` : `Em estoque no tamanho ${tam}.`; qs.classList.toggle('is-low', s <= 3); };
    info();
    panel.onclick = (e) => {
      const b = e.target.closest('[data-qt]');
      if (b && !b.disabled) {
        tam = Number(b.dataset.qt);
        $$('[data-qt]', panel).forEach((x) => x.setAttribute('aria-checked', String(x === b)));
        ql.textContent = tam; qe.hidden = true; info(); lim();
        return;
      }
      const q = e.target.closest('[data-q]');
      if (q) { qi.value = (Number(qi.value) || 1) + Number(q.dataset.q); lim(); return; }
      if (e.target.closest('[data-qadd]')) {
        if (!tam) { qe.hidden = false; const f = $('[data-qt]:not(:disabled)', panel); if (f) f.focus(); return; }
        feedbackAdicionado(p, tam, Carrinho.add(p.id, tam, Number(qi.value) || 1), opener);
        return;
      }
      if (e.target.closest('[data-close]')) Camadas.close(quickEl);
      if (e.target.closest('a[href^="#produto-"]')) Camadas.close(quickEl, { restaurar: false });
    };
    qi.onchange = lim;
    Camadas.open(quickEl, { opener, foco: tam ? '[data-qadd]' : '[data-qt]:not(:disabled)' });
  }
  quickEl.addEventListener('click', (e) => { if (e.target === quickEl) Camadas.close(quickEl); });

  /* ---------- Lightbox com zoom ---------- */
  const Lightbox = {
    el: $('#lightbox'), img: $('#lb-img'), stage: $('#lb-stage'), cont: $('#lb-count'),
    lista: [], rotulos: [], i: 0, z: 1, x: 0, y: 0, arrasto: null,
    abrir(lista, i, opener, rotulos = []) {
      this.lista = lista; this.rotulos = rotulos || []; this.i = i;
      this.mostrar();
      Camadas.open(this.el, { opener, semScrim: true, foco: '[data-close]' });
    },
    mostrar() {
      this.reset();
      this.img.src = this.lista[this.i];
      const r = this.rotulos[this.i];
      this.img.alt = r ? `${r} (imagem ${this.i + 1} de ${this.lista.length})` : `Imagem ${this.i + 1} de ${this.lista.length}`;
      this.cont.textContent = (r ? `${r} · ` : '') + `${this.i + 1} / ${this.lista.length}`;
    },
    reset() { this.z = 1; this.x = 0; this.y = 0; this.aplicar(); this.stage.classList.remove('is-zoom'); },
    aplicar() { this.img.style.transform = `translate(${this.x}px, ${this.y}px) scale(${this.z})`; },
    limitar() {
      const w = this.stage.clientWidth, h = this.stage.clientHeight;
      this.x = Math.min(0, Math.max(w - w * this.z, this.x));
      this.y = Math.min(0, Math.max(h - h * this.z, this.y));
    },
    zoomEm(cx, cy) {
      const r = this.stage.getBoundingClientRect();
      if (this.z > 1) { this.reset(); return; }
      this.z = 2.5;
      this.x = -(cx - r.left) * (this.z - 1);
      this.y = -(cy - r.top) * (this.z - 1);
      this.limitar(); this.aplicar(); this.stage.classList.add('is-zoom');
    },
    passo(d) { this.i = (this.i + d + this.lista.length) % this.lista.length; this.mostrar(); },
    init() {
      this.el.addEventListener('click', (e) => {
        if (e.target.closest('[data-close]')) { Camadas.close(this.el); return; }
        const n = e.target.closest('[data-lb]');
        if (n) this.passo(n.dataset.lb === 'next' ? 1 : -1);
      });
      this.stage.addEventListener('pointerdown', (e) => {
        this.arrasto = { x: e.clientX, y: e.clientY, ox: this.x, oy: this.y, moveu: false };
        this.stage.setPointerCapture(e.pointerId);
      });
      this.stage.addEventListener('pointermove', (e) => {
        if (!this.arrasto) return;
        const dx = e.clientX - this.arrasto.x, dy = e.clientY - this.arrasto.y;
        if (Math.abs(dx) + Math.abs(dy) > 6) this.arrasto.moveu = true;
        if (this.z > 1) { this.x = this.arrasto.ox + dx; this.y = this.arrasto.oy + dy; this.limitar(); this.aplicar(); }
      });
      this.stage.addEventListener('pointerup', (e) => {
        const a = this.arrasto; this.arrasto = null;
        if (!a) return;
        const dx = e.clientX - a.x;
        if (!a.moveu) this.zoomEm(e.clientX, e.clientY);
        else if (this.z === 1 && Math.abs(dx) > 50) this.passo(dx < 0 ? 1 : -1);
      });
      this.stage.addEventListener('pointercancel', () => { this.arrasto = null; });
      document.addEventListener('keydown', (e) => {
        if (this.el.hidden || !this.el.classList.contains('is-open')) return;
        if (e.key === 'ArrowRight') this.passo(1);
        if (e.key === 'ArrowLeft') this.passo(-1);
      });
    }
  };

  /* =========================================================
     Rotas (hash): #inicio, #society, #society-pagina-2,
     #produto-<slug>, #marca-<slug>, #busca, #checkout, #conta...
     ========================================================= */
  let intencao = false;
  const posicoes = new Map();
  let hashAnterior = null;
  function go(hash) {
    intencao = true;
    if (location.hash === hash) rota(); else location.hash = hash;
  }

  function resolver(h) {
    let m;
    if (!h || h === 'inicio') return { pg: paginaInicio(), nav: '' };
    if ((m = h.match(/^([a-z0-9-]+?)(?:-pagina-(\d+))?$/)) && COLECOES[m[1]]) return { pg: colecao(m[1], Number(m[2]) || 1), nav: m[1] };
    if ((m = h.match(/^marca-([a-z0-9-]+?)(?:-pagina-(\d+))?$/))) return { pg: marca(m[1], Number(m[2]) || 1), nav: '' };
    if ((m = h.match(/^produto-([a-z0-9-]+)$/))) { const p = porSlug.get(m[1]); return { pg: paginaProduto(m[1]), nav: p ? p.categoria : '' }; }
    if ((m = h.match(/^busca(?:-pagina-(\d+))?$/))) return { pg: busca(Number(m[1]) || 1), nav: '' };
    if (h === 'checkout') return { pg: paginaCheckout(), nav: '' };
    if (h === 'conta') return { pg: paginaConta(), nav: '' };
    if (h === 'carrinho') { setTimeout(() => abrirCarrinho(), 50); return { pg: paginaInicio(), nav: '' }; }
    if (INFO[h]) return { pg: paginaInfo(h), nav: '' };
    return { pg: naoEncontrada(), nav: '' };
  }

  function rota() {
    const h = decodeURIComponent(location.hash.replace(/^#/, ''));
    if (h === 'conteudo') { $('#conteudo').focus(); return; }
    const voltando = !intencao;
    intencao = false;
    limpezaPagina.forEach((fn) => { try { fn(); } catch (e) { /* ignore */ } });
    limpezaPagina = [];
    Camadas.closeAll();
    Cabecalho.fecharBusca();
    Sugestoes.fechar();

    const { pg, nav } = resolver(h);
    app.setAttribute('aria-busy', 'true');
    app.innerHTML = pg.html;
    document.title = h && h !== 'inicio' ? `${pg.titulo} | ${LOJA.nome}` : `${LOJA.nome} | Chuteiras de campo, society e futsal`;
    const md = document.querySelector('meta[name="description"]');
    if (md && pg.descricao) md.setAttribute('content', String(pg.descricao).slice(0, 160));
    $$('.cats [data-nav]').forEach((a) => { if (a.dataset.nav === nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (pg.montar) pg.montar();
    initRails();
    Movimento.iniciar();
    app.setAttribute('aria-busy', 'false');

    const ehPaginacao = /-pagina-\d+$/.test(h) || (hashAnterior && hashAnterior.replace(/-pagina-\d+$/, '') === h.replace(/-pagina-\d+$/, '') && hashAnterior !== h);
    if (voltando && posicoes.has(h)) {
      const y = posicoes.get(h);
      requestAnimationFrame(() => window.scrollTo(0, y));
    } else if (ehPaginacao && $('#lista-topo')) {
      const topo = $('#lista-topo');
      window.scrollTo(0, Math.max(0, topo.getBoundingClientRect().top + window.scrollY - Cabecalho.hdr.offsetHeight - 8));
    } else {
      window.scrollTo(0, 0);
    }
    if (hashAnterior !== null && !voltando) {
      const alvo = $('#h1');
      if (alvo) alvo.focus({ preventScroll: true });
    }
    hashAnterior = h;
    Track.ev('page_view', {});
  }

  window.addEventListener('hashchange', () => {
    if (hashAnterior !== null) posicoes.set(hashAnterior, window.scrollY);
    rota();
  });
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  /* trilhos horizontais (vitrines) */
  function initRails() {
    $$('.rail__track').forEach((t) => {
      const btns = $$(`[data-rail="${t.id}"]`);
      const upd = () => {
        const max = t.scrollWidth - t.clientWidth - 2;
        btns.forEach((b) => { b.disabled = Number(b.dataset.dir) < 0 ? t.scrollLeft <= 2 : t.scrollLeft >= max; });
      };
      t.addEventListener('scroll', debounce(upd, 60), { passive: true });
      upd();
    });
  }

  /* =========================================================
     Cabeçalho, barra de anúncios e rodapé
     ========================================================= */
  const Cabecalho = {
    hdr: $('#hdr'),
    init() {
      const t = $('#search-toggle');
      t.addEventListener('click', () => {
        fecharMenu();
        const aberto = this.hdr.classList.toggle('is-search');
        t.setAttribute('aria-expanded', String(aberto));
        if (aberto) $('#q').focus(); else Sugestoes.fechar();
      });
      const mede = () => document.documentElement.style.setProperty('--sticky-top', `${this.hdr.offsetHeight}px`);
      if (typeof ResizeObserver === 'function') new ResizeObserver(mede).observe(this.hdr); else window.addEventListener('resize', mede);
      mede();
      let tick = false;
      window.addEventListener('scroll', () => {
        if (tick) return;
        tick = true;
        requestAnimationFrame(() => {
          // histerese: evita o cabeçalho ficar alternando de altura perto do limite
          const y = window.scrollY;
          const compacto = this.hdr.classList.contains('is-compact');
          if (!compacto && y > 160) this.hdr.classList.add('is-compact');
          else if (compacto && y < 40) this.hdr.classList.remove('is-compact');
          tick = false;
        });
      }, { passive: true });
    },
    fecharBusca() {
      if (!this.hdr.classList.contains('is-search')) return;
      this.hdr.classList.remove('is-search');
      $('#search-toggle').setAttribute('aria-expanded', 'false');
    }
  };

  function initAvisos() {
    const box = $('#announce');
    const lista = (CFG.avisos || []).filter((a) => a && a.texto);
    if (!lista.length) { box.closest('.announce').hidden = true; return; }
    const IC = {
      tag: ['#ffffff', '#0b0d12', '<path d="M3.5 12.2V4.5h7.7l9 9-7.7 7.7z"/><circle cx="8" cy="9" r="1.2"/>'],
      frete: ['#1f6fff', '#fff', '<path d="M2.5 6.5h11v9h-11zM13.5 9.5h4l3 3v3h-7"/><circle cx="6.5" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/>'],
      seguro: ['#1b9a4a', '#fff', '<path d="M12 2.8l7.5 2.7v6c0 4.6-3.1 8.1-7.5 9.7-4.4-1.6-7.5-5.1-7.5-9.7v-6z"/><path d="M8.6 12l2.5 2.5 4.4-4.8"/>'],
      pix: ['#13a89a', '#fff', '<path d="M12 2.8l4.2 4.2-4.2 4.2L7.8 7zM12 12.8l4.2 4.2-4.2 4.2L7.8 17zM2.8 12l3.4-3.4M2.8 12l3.4 3.4M21.2 12l-3.4-3.4M21.2 12l-3.4 3.4"/>'],
      brinde: ['#e0a100', '#fff', '<rect x="3.5" y="8.5" width="17" height="4" rx="1"/><path d="M5 12.5v7.5h14v-7.5M12 8.5v11.5M12 8.5C10 8.5 8 7.6 8 6a2 2 0 013.2-1.4L12 5.5l.8-.9A2 2 0 0116 6c0 1.6-2 2.5-4 2.5z"/>'],
      novo: ['#ffffff', '#0b0d12', '<path d="M12 3l2.4 5.6 6.1.5-4.6 4 1.4 6-5.3-3.2-5.3 3.2 1.4-6-4.6-4 6.1-.5z"/>']
    };
    const selo = (n) => { const d = IC[n]; return d ? `<i class="aviso__ic" style="background:${d[0]};color:${d[1]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d[2]}</svg></i>` : ''; };
    const conteudo = (a, foco) => { const t = `${selo(a.icone)}<span>${esc(a.texto)}</span>`; return a.link ? `<a class="aviso" href="${esc(a.link)}"${foco ? '' : ' tabindex="-1"'}>${t}</a>` : `<span class="aviso">${t}</span>`; };
    if (false) {
      box.innerHTML = `<div class="announce__rot">${lista.map((a, i) => `<p class="announce__msg${i ? '' : ' is-on'}"${i ? ' aria-hidden="true"' : ''}>${conteudo(a, !i)}</p>`).join('')}</div>`;
      const msgs = $$('.announce__msg', box);
      let i = 0;
      if (msgs.length > 1) setInterval(() => {
        if (document.hidden || box.matches(':hover, :focus-within')) return;
        msgs[i].classList.remove('is-on'); msgs[i].setAttribute('aria-hidden', 'true'); const a1 = $('a', msgs[i]); if (a1) a1.tabIndex = -1;
        i = (i + 1) % msgs.length;
        msgs[i].classList.add('is-on'); msgs[i].removeAttribute('aria-hidden'); const a2 = $('a', msgs[i]); if (a2) a2.tabIndex = 0;
      }, 4500);
      return;
    }
    const linha = (reps, visivel) => `<div class="marquee__row"${visivel ? '' : ' aria-hidden="true"'}>${Array.from({ length: reps }, (_, r) => lista.map((a) => `<span class="marquee__item">${conteudo(a, visivel && r === 0)}</span><span class="marquee__sep" aria-hidden="true">/</span>`).join('')).join('')}</div>`;
    box.innerHTML = `<div class="marquee">${linha(1, true)}${linha(1, false)}</div>`;
    const w = $('.marquee__row', box).scrollWidth || 1;
    const reps = Math.max(1, Math.ceil((window.innerWidth * 1.1) / w));
    if (reps > 1) box.innerHTML = `<div class="marquee">${linha(reps, true)}${linha(reps, false)}</div>`;
    const largura = $('.marquee__row', box).scrollWidth;
    const mq = $('.marquee', box), rows = $$('.marquee__row', box);
    mq.style.animation = 'none';
    let x = 0, ult = performance.now(), pausa = false, W = largura;
    box.addEventListener('pointerenter', () => { pausa = true; });
    box.addEventListener('pointerleave', () => { pausa = false; });
    box.addEventListener('touchstart', () => { pausa = true; }, { passive: true });
    box.addEventListener('touchend', () => { setTimeout(() => { pausa = false; }, 1200); }, { passive: true });
    const passo = (t) => {
      if (!document.body.contains(box)) return;
      const dt = Math.min(0.1, (t - ult) / 1000); ult = t;
      if (!pausa && W) x = (x + 46 * dt) % W;
      mq.style.transform = `translate3d(${-x}px,0,0)`;
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }

  function initRodape() {
    const btns = $$('.ftr__btn');
    const mq = window.matchMedia('(min-width: 800px)');
    const sync = () => btns.forEach((b) => {
      const acc = b.closest('.ftr__acc');
      if (mq.matches) { b.disabled = true; b.setAttribute('aria-expanded', 'true'); }
      else { b.disabled = false; b.setAttribute('aria-expanded', String(acc.classList.contains('is-open'))); }
    });
    btns.forEach((b) => b.addEventListener('click', () => {
      const acc = b.closest('.ftr__acc');
      acc.classList.toggle('is-open');
      b.setAttribute('aria-expanded', String(acc.classList.contains('is-open')));
    }));
    if (mq.addEventListener) mq.addEventListener('change', sync); else mq.addListener(sync);
    sync();
  }

  function logoHTML(nome) {
    const partes = String(nome || '').trim().split(/\s+/);
    const primeira = partes.shift() || '';
    return `<span class="logo__box">${esc(primeira)}</span>${partes.length ? `<span class="logo__word">${esc(partes.join(' '))}</span>` : ''}`;
  }

  function preencherRodape() {
    $$('[data-logo]').forEach((a) => {
      if (a.dataset.logo === 'img' ) return;
      if (LOJA.logo) { a.innerHTML = `<img class="logo__img" src="${esc(LOJA.logo)}" alt="${esc(LOJA.nome)}">`; return; }
      a.innerHTML = logoHTML(LOJA.nome);
      a.setAttribute('aria-label', `${LOJA.nome}, página inicial`);
    });
    const wa = document.createElement('a');
    wa.className = 'wa-float';
    wa.href = waLink('Olá! Vim pelo site e quero tirar uma dúvida.');
    wa.target = '_blank';
    wa.rel = 'noopener';
    wa.setAttribute('aria-label', 'Falar com a loja no WhatsApp');
    wa.innerHTML = icon('chat');
    document.body.appendChild(wa);
    const fill = (k, v) => $$(`[data-fill="${k}"]`).forEach((el) => { el.textContent = v; });
    fill('whatsapp', LOJA.whatsappExibicao || '');
    fill('email', LOJA.email || '');
    fill('horario', LOJA.horario || '');
    fill('instagram', LOJA.instagram ? `@${LOJA.instagram}` : '');
    fill('ano', `© ${new Date().getFullYear()}`);
    fill('razao', LOJA.razaoSocial || LOJA.nome);
    fill('cnpj', LOJA.cnpj || '');
    fill('endereco', LOJA.endereco ? ` · ${LOJA.endereco}` : '');
    $$('[data-fill="wa-link"]').forEach((a) => { a.href = waLink('Olá! Vim pelo site da loja.'); });
    $$('[data-fill="mail-link"]').forEach((a) => { a.href = `mailto:${LOJA.email || ''}`; });
    $$('[data-fill="instagram-link"]').forEach((a) => { if (LOJA.instagram) a.href = `https://www.instagram.com/${encodeURIComponent(LOJA.instagram)}/`; else a.hidden = true; });
    const demo = $('[data-fill="demo"]');
    if (demo) demo.hidden = !CFG.modoDemonstracao;
  }

  /* =========================================================
     Eventos globais
     ========================================================= */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (a && !e.defaultPrevented) {
      const href = a.getAttribute('href');
      if (href === '#conteudo') { e.preventDefault(); $('#conteudo').focus(); return; }
      if (href === '#') return;
      intencao = true;
      if (href === location.hash || (href === '#inicio' && !location.hash)) {
        e.preventDefault();
        Camadas.closeAll();
        rota();
        window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
      }
      return;
    }
    const abre = e.target.closest('[data-open]');
    if (abre) {
      if (abre.dataset.open === 'cart') abrirCarrinho(abre);
      if (abre.dataset.open === 'menu') alternarMenu(abre);
      return;
    }
    const fecha = e.target.closest('[data-close]');
    if (fecha) {
      const camada = fecha.closest('.drawer, .sheet, .lightbox');
      if (camada && Camadas.pilha.some((c) => c.el === camada)) Camadas.close(camada);
      return;
    }
    const act = e.target.closest('[data-action]');
    if (act) {
      const id = act.dataset.id;
      switch (act.dataset.action) {
        case 'quick': abrirCompraRapida(id, act); break;
        case 'add-size': {
          const p = porId.get(id); const t = Number(act.dataset.size);
          feedbackAdicionado(p, t, Carrinho.add(id, t, 1), act);
          break;
        }
        case 'sizeguide': abrirGuia(act); break;
        case 'checkout': Checkout.iniciar(); break;
        default: break;
      }
      return;
    }
    const chip = e.target.closest('[data-busca]');
    if (chip) { $('#q').value = chip.dataset.busca; Busca.ir(chip.dataset.busca); return; }
    const rb = e.target.closest('[data-rail]');
    if (rb) {
      const t = document.getElementById(rb.dataset.rail);
      if (t) t.scrollBy({ left: Number(rb.dataset.dir) * t.clientWidth * 0.9, behavior: reduceMotion() ? 'auto' : 'smooth' });
    }
  });
  // imagens quebradas mostram só o fundo cinza
  document.addEventListener('error', (e) => { if (e.target && e.target.tagName === 'IMG') e.target.style.visibility = 'hidden'; }, true);
  // carrinho sincronizado entre abas
  document.addEventListener('touchstart', () => {}, { passive: true }); // ativa :active no iOS
  window.addEventListener('storage', (e) => { if (e.key === Carrinho.KEY) { Carrinho.load(); renderCarrinho(); } if (e.key === Frete.KEY) { Frete.load(); renderCarrinho(); } });

  /* =========================================================
     Inicialização
     ========================================================= */
  function iniciar() {
    if (!PRODUTOS.length) {
      app.innerHTML = '<div class="wrap notfound"><h1 class="display">Catálogo indisponível</h1><p>Não foi possível carregar os produtos. Confira o arquivo assets/data/produtos.js.</p></div>';
      return;
    }
    Carrinho.load();
    Frete.load();
    Bump.load();
    Carrinho.on(() => { renderCarrinho(); renderResumoCheckout(); });
    Track.init();
    initAvisos();
    preencherRodape();
    initRodape();
    Cabecalho.init();
    Sugestoes.init();
    Lightbox.init();
    renderCarrinho();
    rota();
  }
  iniciar();
})();
