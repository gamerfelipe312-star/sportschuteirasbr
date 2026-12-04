# Finalização do pedido pelo WhatsApp

O site não tem nenhuma função ou informação de pagamento na tela: sem QR Code, chave, gateway nem envio de comprovante. Não há funções de servidor, variáveis de ambiente nem dependências a instalar: é um site estático, basta publicar a pasta.

## Fluxo do cliente
1. Escolhe as chuteiras (promoções de 1, 2 e 3 pares, brindes), adiciona a personalização se quiser e preenche o checkout.
2. Clica em **Finalizar pedido**. O site valida os campos e abre o WhatsApp da loja com a mensagem pronta: itens, tamanhos, quantidades, promoção, brinde, personalização, frete, **valor total**, dados de entrega e contato.
3. O cliente só precisa enviar a mensagem. Você combina e confirma o pagamento direto na conversa.

O valor da mensagem é o mesmo total exibido no resumo do checkout (promoção + frete + personalização).

## Onde editar (`assets/data/config.js`)
- `loja.whatsapp` / `loja.whatsappExibicao` — número que recebe os pedidos.
- `checkout.modo: 'whatsapp'` — mantém esse fluxo.
