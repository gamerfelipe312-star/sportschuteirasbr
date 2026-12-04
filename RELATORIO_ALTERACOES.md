# SPORTS CHUTEIRAS — Relatório da versão FINAL (checkout pelo WhatsApp)

Base: `SPORTS_CHUTEIRAS_TAM32_FONE.zip` (seu arquivo antigo, com tamanhos 32/33, CNAME e gerador de QR). O arquivo antigo não foi alterado; esta pasta é uma cópia independente.

## 1. Arquivos CRIADOS
- `LEIA-ME-WHATSAPP.md` — explica o novo fluxo (substitui o `LEIA-ME-PIX.md`).
- `RELATORIO_ALTERACOES.md` — este relatório (não precisa subir para o site).

## 2. Arquivos MODIFICADOS (substituir no repositório)
| Arquivo | O que mudou |
|---|---|
| `script.js` | Removido todo o Pix do checkout (gateway, geração de Pix, QR, copia e cola, comprovante, mensagem de erro do Pix, tela de pagamento, desconto Pix, ícones/etiquetas "Pix"). O botão agora é **Finalizar pedido** e redireciona o cliente, na mesma aba, para `https://wa.me/<número>?text=<mensagem codificada>`. Textos de pagamento (FAQ, página "Formas de pagamento", trocas, rodapé, produto) trocados por "pagamento combinado pelo WhatsApp". Mensagem: cliente, itens, modelo, tamanho, SKU, quantidade, personalização, promoção, brinde, subtotal, frete, personalização, total, entrega e contato. |
| `assets/data/config.js` | `checkout.modo = 'whatsapp'`; removidos o bloco `pagamento` (desconto Pix, somente Pix, parcelas) e o aviso "Pix com aprovação na hora" (agora "Pagamento combinado pelo WhatsApp"). WhatsApp configurado: 5574999857529. |
| `index.html` | Removido o script do gerador de QR; selo do rodapé e meta description sem Pix; versão (`?v=`) do CSS/JS atualizada para o navegador não usar o arquivo antigo em cache. |
| `style.css` | Removidas só as regras de Pix (tela de pagamento, " no Pix" nos preços, ícone Pix); `--pix` renomeada para `--eco` (mesma cor). |
| `netlify.toml` | Removido o bloco de funções (`[functions]`). Cabeçalhos e redirecionamentos mantidos. |
| `package.json` | Removida a dependência da gateway (`@netlify/blobs`). |
| `assets/img/banner-black-friday.webp` | Apagado só o trecho "· Somente Pix" escrito na imagem. |
| `assets/img/banner-black-friday-celular.webp` | Idem. |

## 3. Arquivos REMOVIDOS (apagar do repositório)
- Pasta inteira `netlify/` (functions `pix`, `status`, `webhook`, `pedidos` e libs da gateway).
- `assets/vendor/qrcode.js` (gerador de QR, só servia ao Pix).
- `LEIA-ME-PIX.md` (substituído por `LEIA-ME-WHATSAPP.md`).

## 4. Arquivos que permanecem INTACTOS (não mexer)
`CNAME`, `robots.txt`, `home.css`, `assets/data/produtos.js`, `assets/data/fotos.js`, `assets/data/demo-store.js`, `assets/fonts/*` e todas as imagens em `assets/img/` (fotos, recortes, destaques, clientes, travas, favicons, og-image, apple-touch-icon), exceto os dois banners acima. Nenhum produto, preço, combo, brinde, tamanho ou frete foi alterado.

## 5. Como substituir (sem publicar nada automaticamente)
No repositório do GitHub existente:
1. Crie uma branch nova (ex.: `whatsapp-checkout`) — assim o Netlify só gera uma pré-visualização, sem alterar o site no ar.
2. Substitua os 8 arquivos da tabela da seção 2 pelos desta pasta (mantendo os mesmos caminhos).
3. Adicione `LEIA-ME-WHATSAPP.md`.
4. Apague `netlify/`, `assets/vendor/qrcode.js` e `LEIA-ME-PIX.md`.
5. Abra a pré-visualização do Netlify (Deploy Preview), faça um pedido de teste e confira a mensagem e o total no WhatsApp.
6. Só depois faça o merge na branch principal (isso publica o site).

Opcional no Netlify: em *Site configuration → Environment variables*, as variáveis da gateway (VENOPAG_*, tokens) deixaram de ser usadas e podem ser apagadas.

## 6. Testes feitos (ambiente de teste, não na hospedagem)
- 8 cenários de compra (1, 2, 3 e 4 pares; com e sem personalização; frete expresso; tamanho 32): total da mensagem do WhatsApp = total do resumo do checkout em todos.
- Fluxo real com 2 produtos pelos botões do site: carrinho, promoção de 2 pares (R$ 249,99), brinde e mensagem corretos.
- Campos vazios bloqueiam a finalização.
- 17 telas varridas: nenhuma menção a Pix, QR ou comprovante. Busca em todos os arquivos de texto: zero ocorrências.
- Sem erros de JavaScript; o único erro de rede no teste é o script do Meta Pixel, bloqueado no ambiente de teste.
