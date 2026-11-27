/* SPORTS CHUTEIRAS — troca de fotos por produto (sem mexer no layout)
 *
 * Como usar:
 * 1. Coloque as fotos na pasta  assets/img/fotos/  (ex.: sc-001-1.jpg, sc-001-2.jpg ...)
 * 2. Adicione uma linha abaixo com o id do produto e a lista de fotos (a 1ª é a principal).
 *    "recorte" (opcional) = foto sem fundo usada nos banners; se faltar, o banner continua com o desenho atual.
 * 3. Produto sem linha aqui continua com o desenho provisório (placeholder).
 *
 * Fotos EXTRAS de um produto que já tem foto: liste só as novas (ângulo, solado, detalhe). Elas entram
 * DEPOIS das atuais, na galeria da página do produto. Cada foto precisa ser do MESMO modelo e da MESMA cor.
 *
 * Exemplo:
 *   'sc-001': { imagens: ['assets/img/fotos/sc-001-1.jpg','assets/img/fotos/sc-001-2.jpg'], recorte: 'assets/img/fotos/sc-001-recorte.png' },
 *
 * Use somente fotos próprias ou de produtos SEM logos de terceiros.
 */
window.SC_FOTOS = {
};
