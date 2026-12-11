/*
 * SPORTS CHUTEIRAS — ponte entre a loja e o painel (modo demonstração)
 * ---------------------------------------------------------------
 * O painel (admin.html) guarda as alterações no navegador (localStorage).
 * Este arquivo roda depois de config.js e produtos.js e aplica essas
 * alterações à vitrine. Sem alterações salvas, a loja usa os arquivos padrão.
 *
 * Numa operação real, este papel é de uma API/banco de dados.
 */
(function () {
  'use strict';
  var K = { produtos: 'sc:demo:produtos', config: 'sc:demo:config' };
  function ler(k) {
    try { var v = window.localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; }
  }

  // Cópia intacta dos padrões, para o painel poder restaurar
  try {
    window.SC_PADRAO = {
      produtos: JSON.parse(JSON.stringify(window.SC_PRODUTOS || [])),
      config: JSON.parse(JSON.stringify(window.SC_CONFIG || {}))
    };
  } catch (e) { window.SC_PADRAO = { produtos: [], config: {} }; }

  var produtos = ler(K.produtos);
  if (Array.isArray(produtos) && produtos.length) {
    // Produtos pausados no painel não aparecem na vitrine
    window.SC_PRODUTOS = produtos.filter(function (p) { return p && p.ativo !== false; });
  }

  var cfg = ler(K.config);
  if (cfg && typeof cfg === 'object' && window.SC_CONFIG) {
    var C = window.SC_CONFIG;
    if (cfg.loja) {
      // O WhatsApp da loja vem sempre do config.js: um número salvo no navegador não substitui o oficial
      var loja = Object.assign({}, cfg.loja);
      delete loja.whatsapp;
      delete loja.whatsappExibicao;
      C.loja = Object.assign({}, C.loja, loja);
    }
    if (cfg.promocao) C.promocao = Object.assign({}, C.promocao, cfg.promocao);
    if (Array.isArray(cfg.avisos)) C.avisos = cfg.avisos;
    if (cfg.frete) C.frete = Object.assign({}, C.frete, cfg.frete);
  }
})();
