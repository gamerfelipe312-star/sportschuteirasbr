# Pix real (VenoPag) — como ativar na Netlify

O checkout gera o Pix pela API da **VenoPag** (https://venopagments.com/docs/). Nada secreto fica no navegador:
as credenciais ficam só nas **variáveis de ambiente da Netlify** e são usadas pelas funções em `netlify/functions`.

## 1. Subir o site (GitHub + Netlify)
1. Envie esta pasta inteira para um repositório no GitHub (na raiz: `index.html`, `netlify.toml`, `package.json`, `netlify/`, `assets/`...).
2. Na Netlify: **Add new site → Import an existing project → GitHub** e escolha o repositório.
3. Build command: deixe vazio. Publish directory: `.` (já está no `netlify.toml`). Clique em Deploy.
   - Importante: o deploy por GitHub é o que instala `@netlify/blobs` e publica as funções. Arrastar a pasta no painel (drag and drop) **não** publica as funções.

## 2. Variáveis de ambiente
Netlify → **Site configuration → Environment variables → Add a variable** (marque "Functions"/"Runtime"):

| Variável | Valor | Para que serve |
|---|---|---|
| `VENOPAG_CLIENT_ID` | Client ID da sua chave de API VenoPag (permissão `cashin`) | autentica a criação do Pix |
| `VENOPAG_CLIENT_SECRET` | Client Secret da mesma chave | autentica a criação do Pix |
| `VENOPAG_WEBHOOK_SECRET` | Segredo de webhook (começa com `whsec_`) | confere a assinatura das notificações |
| `ADMIN_TOKEN` | uma senha longa inventada por você | libera `/api/pedidos` (lista de pedidos) |
| `SITE_URL` *(opcional)* | `https://seudominio.com.br` | endereço usado no webhook; se vazio usa o endereço da Netlify |

Depois de cadastrar, faça **Deploys → Trigger deploy → Deploy site** para as funções lerem os valores.

## 3. Webhook
Não precisa cadastrar URL no painel: a loja envia `https://SEU-SITE/api/webhook` junto de cada cobrança (campo `webhook_url`).
A assinatura (`X-Veno-Signature`, HMAC-SHA256 de `t.corpo`, janela de 5 min) é conferida antes de qualquer alteração, e o status é reconfirmado na API (`/api/consult-transaction`).
Mesmo sem o webhook, a página consulta o status a cada 4 segundos e aprova sozinha.

## 4. O que cada função faz
- `POST /api/pix` — valida os dados, **recalcula o valor no servidor** (preço do `produtos.js`, combo de pares, frete, personalização; o valor enviado pelo navegador é ignorado), cria a cobrança real e grava o pedido.
- `GET /api/status?rn=` — status do pedido (consulta o gateway enquanto não aprovado).
- `POST /api/webhook` — recebe a confirmação do gateway e muda o pedido para **PAGAMENTO APROVADO**.
- `GET /api/pedidos` — lista os pedidos gravados (cabeçalho `Authorization: Bearer <ADMIN_TOKEN>`).

Pedidos ficam no **Netlify Blobs** (loja "pedidos"): cliente, endereço, itens, tamanhos, quantidades, personalização, frete, valor, `request_number`/`transaction_id` da cobrança, status e datas.
Para ver: `curl -H "Authorization: Bearer SEU_ADMIN_TOKEN" https://SEU-SITE/api/pedidos`

## 5. Teste antes de divulgar
1. Faça um pedido de valor baixo no site em produção, pague o Pix de verdade e confira: tela "PAGAMENTO APROVADO", pedido em `/api/pedidos` com status aprovado.
2. Confira no Gerenciador de Eventos da Meta se o evento **Purchase** chegou.
3. Os preços/estoque/frete/promoção vêm de `assets/data/produtos.js` e `config.js`. Se alterar esses arquivos, faça novo deploy (o servidor usa os mesmos arquivos).
