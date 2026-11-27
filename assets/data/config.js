/*
 * SPORTS CHUTEIRAS — configurações da loja
 * ---------------------------------------------------------------
 * Edite os valores abaixo. Não é preciso mexer no script.js.
 */
window.SC_CONFIG = {
  loja: {
    nome: 'SPORTS CHUTEIRAS',
    // Logo em imagem (PNG/SVG com fundo transparente ou preto). Vazio = logo em texto a partir do nome.
    logo: '',
    // WhatsApp: DDI + DDD + número, só dígitos (ex.: 5585999990000).
    // Enquanto estiver com zeros, o botão de finalizar abre um número inválido.
    whatsapp: '5574999857529',
    whatsappExibicao: '(74) 99985-7529',
    email: 'atendimento@sportschuteiras.com.br', // confirme o e-mail da loja
    instagram: '', // sem @ — preencher quando o perfil estiver pronto (era: sportschuteiras)
    horario: 'Segunda a sexta, das 9h às 18h. Sábado, das 9h às 13h.',
    razaoSocial: '', // preencha com a razão social real
    cnpj: '00.000.000/0001-00',
    endereco: '' // opcional, aparece no rodapé
  },

  // Mensagens da barra superior (rolam continuamente; com "reduzir movimento" ativado, alternam)
  avisos: [
    { icone: 'tag', texto: 'Black Friday: 3 pares por R$ 329,99', link: '#promocoes' },
    { icone: 'frete', texto: 'Frete grátis para todo o Brasil', link: '#entrega' },
    { icone: 'seguro', texto: 'Compra 100% segura', link: '#privacidade' },
    { icone: 'pix', texto: 'Pix com aprovação na hora', link: '#pagamento' },
    { icone: 'brinde', texto: 'Bolsa e meião de brinde em toda compra', link: '#promocoes' },
    { icone: 'novo', texto: 'Lançamentos de campo e futsal: Nike, Adidas, Joma e mais', link: '#lancamentos' }
  ],


  // Banners da página inicial.
  // Para usar uma foto/arte própria, preencha "imagem" (e "imagemCelular", opcional):
  // o banner vira só a imagem com link. Sem imagem, a loja monta o banner com os produtos.
  banners: {
    principal: {
      ativa: false, // false = esconde o banner principal da home (volte para true para exibir)
      etiqueta: 'Lançamento',
      linhas: ['Linha Mercurial', 'Campo'],
      texto: 'Velocidade total: cabedal leve e travas FG para dominar a grama natural.',
      botao: 'Veja os detalhes',
      link: '#produto-chuteira-campo-nike-air-zoom-mercurial-superfly-iix-azul-rosa-023',
      produtos: ['sc-023', 'sc-025', 'sc-085'], // até 3 recortes à direita (com 1 só, aparece o par)
      imagem: '',
      imagemCelular: '',
      alt: ''
    },
    campanha: {
      ativa: true,
      titulo: 'Black Friday',
      texto: 'Chuteiras em oferta',
      botao: 'Aproveite agora',
      link: '#promocoes',
      // Data e hora reais de término (fuso de Brasília). A contagem regressiva
      // e o banner somem sozinhos depois desse horário.
      fim: '2026-11-30T23:59:59-03:00',
      tituloContagem: 'Ofertas por tempo limitado',
      produtos: ['sc-028', 'sc-080'],
      imagem: 'assets/img/banner-black-friday.webp',
      imagemCelular: 'assets/img/banner-black-friday-celular.webp',
      alt: 'Black Friday Sports Chuteiras: 1 par R$ 149,99, 2 pares R$ 249,99, 3 pares R$ 329,99. Ganhe uma bolsa e um meião de brinde. Frete grátis para todo o Brasil.'
    }
  },

  // Seções da página inicial
  home: {
    // Linhas da loja mostradas em "Nossas coleções" (cada uma vira uma página com os produtos da linha)
    colecoes: {
      titulo: 'Nossas coleções',
      itens: [
        { linha: 'Mercurial', texto: 'Velocidade total' },
        { linha: 'Phantom', texto: 'Controle e precisão', categorias: ['campo'], produto: 'sc-179' },
        { linha: 'F50', texto: 'Leveza e explosão', produto: 'sc-242' },
        { linha: 'Predator', texto: 'Chute e toque', produto: 'sc-268' }
      ]
    },
    // Fotos REAIS de clientes, com autorização. Coloque os arquivos em assets/img/clientes/.
    // Ex.: { src: 'assets/img/clientes/joao.jpg', nome: 'João, Fortaleza/CE', produto: 'SPORTS Veloz Elite SG' }
    // Sem fotos: a seção só aparece no modo demonstração, com espaços vazios indicados.
    // Feedback em formato de comentário: todas as fotos estão em UMA imagem (sprite), em grade de 5 colunas x 3 linhas,
    // na mesma ordem da lista "itens". Para trocar uma foto, edite assets/img/clientes/cliente-NN.webp e gere o sprite de novo.
    // "nota" (1 a 5) e "texto" são opcionais; só use o que o cliente realmente disse ou avaliou.
    clientes: {
      ativo: false, // troque para true para mostrar a seção de feedback na home
      titulo: 'Feedback dos clientes',
      sprite: 'assets/img/clientes/sprite.webp',
      colunas: 5,
      linhas: 3,
      nota: 5,
      itens: [
        { nome: '' },
        { nome: '@_mateus.rodriigues01' },
        { nome: '@gabriel_barao' },
        { nome: '' },
        { nome: '@cvitor_00', texto: 'Entrega segura!' },
        { nome: '@_oligui' },
        { nome: '@carlospatrik10' },
        { nome: '@d.weiss07 e @eduardo.2804' },
        { nome: '@davvizz09' },
        { nome: '@ryan.antony02' },
        { nome: '@rubensreis26' },
        { nome: '' },
        { nome: '@ryann09' },
        { nome: '@joao_trombinii' },
        { nome: '' }
      ],
      fotos: []
    },
    // Registros REAIS de pedidos enviados. "total" é o número real de pedidos enviados (0 = não mostra o número).
    // Ex.: { src: 'assets/img/envios/pedido-1234.jpg', legenda: 'Saindo para Recife/PE' }
    envios: {
      total: 0,
      titulo: 'Mais de {total} pedidos enviados',
      tituloSemTotal: 'Pedidos saindo todos os dias',
      fotos: []
    },
    // Newsletter. Sem "urlEnvio", o formulário funciona em modo demonstração (guarda só neste navegador).
    newsletter: {
      titulo: 'Receba novidades e ofertas exclusivas',
      texto: 'Lançamentos, reposições e cupons primeiro para quem está na lista.',
      urlEnvio: ''
    }
  },

  // Promoção "leve mais, pague menos": vale para todas as chuteiras.
  // O carrinho soma os pares e cobra a combinação mais barata dos pacotes abaixo
  // (ex.: 4 pares = 3 por R$ 329,99 + 1 por R$ 149,99).
  // O preço de 1 par vem do campo "preco" de cada produto no produtos.js.
  promocao: {
    ativa: true,
    titulo: 'Leve mais, pague menos',
    pacotes: [
      { pares: 1, total: 149.99 },
      { pares: 2, total: 249.99 },
      { pares: 3, total: 329.99 }
    ],
    // Brindes por quantidade de chuteiras no pedido (vale a maior faixa atingida). [] = sem brinde.
    brindes: [
      { pares: 1, brinde: 'Bolsa + meião' }
    ]
  },

  // Order Bump: oferta complementar exibida no checkout (personalização da chuteira).
  orderBump: {
    ativo: true,           // false = não mostra a oferta
    preco: 29.90,          // valor adicional POR PAR personalizado, em reais (troque pelo valor real do serviço)
    maxCaracteres: 15,     // limite de caracteres por pé
    titulo: 'Personalize sua chuteira',
    texto: 'Escreva um nome, número ou frase em cada pé (até 15 caracteres).',
    prazoExtra: '' // ex.: 'Adiciona 1 a 2 dias úteis ao prazo de envio.'
  },

  pagamento: {
    descontoPix: 0,      // 0 = sem desconto extra no Pix (a promoção já é o preço final). Ex.: 0.05 = 5%
    somentePix: true,    // true = só aceita Pix (esconde cartão e parcelamento)
    parcelasMax: 10,     // até 10x sem juros
    parcelaMinima: 30    // valor mínimo de cada parcela, em reais
  },

  frete: {
    gratisAcima: 0,      // 0 = frete Econômico grátis em todo pedido, para todo o Brasil (ex.: 299 = grátis a partir de R$ 299; null desativa)
    // Valores e prazos por região de destino (estimativa exibida ao cliente)
    // Duas opções, iguais para todo o Brasil: [valor, prazo]
    tabela: {
      BR: { economico: [0, 'até 10 dias'], expresso: [30, 'até 3 dias'] }
    },
    postagem: 'Postagem em até 1 dia útil após a confirmação do pagamento.'
  },

  trocas: {
    prazoArrependimento: 7, // dias (art. 49 do Código de Defesa do Consumidor)
    prazoTroca: 30,         // dias para trocar tamanho ou modelo
    primeiraTrocaGratis: true
  },

  checkout: {
    // 'venopag'  -> Pix real: o checkout gera o QR Code pela função /api/pix (Netlify) e confirma o pagamento sozinho
    // 'whatsapp' -> envia o pedido completo para o WhatsApp da loja (modo antigo, só como reserva)
    // 'shopify'  -> monta o link de carrinho da Shopify (precisa de shopifyVariantId em cada tamanho)
    // 'url'      -> envia para urlBase?itens=SKU:QTD,SKU:QTD (checkout próprio ou de terceiros)
    modo: 'venopag',
    apiUrl: '/api',      // funções do Pix (netlify/functions). Credenciais ficam só nas variáveis de ambiente da Netlify
    shopifyDominio: '', // ex.: 'sua-loja.myshopify.com'
    urlBase: ''
  },

  // IDs de rastreamento para tráfego pago. Deixe vazio para não carregar.
  pixels: {
    metaPixelId: '1137916125832835',
    ga4Id: '',
    tiktokPixelId: ''
  },

  carrinho: { abrirAoAdicionar: false }, // false = só mostra o aviso "Adicionado ao carrinho" (não abre a gaveta); true = abre o carrinho
  produtosPorPagina: 12,

  // Mostra no rodapé o aviso de que produtos e preços são de demonstração
  modoDemonstracao: false
};
