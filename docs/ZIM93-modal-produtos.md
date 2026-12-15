# ZIM-93 — Usar o modal proposto em criar/editar produtos

Correção da apresentação da T14 já existente. O formulário era renderizado dentro da página; agora abre em modal HeroUI sobre a lista. A listagem, a busca, a ordenação, o armazenamento e a confirmação de exclusão continuam usando a implementação existente.

## Comportamento

- “Novo produto” abre um formulário vazio; “Editar” abre os dados do produto selecionado.
- Nome em largura inteira; preço e quantidade em estoque lado a lado. Modal de 420 px, limitado à largura disponível. Em telas de até 360 px, os campos ficam em uma coluna.
- Mantém as validações existentes de nome obrigatório e sem duplicidade, preço positivo em centavos e estoque inteiro não negativo. Editar permite manter o nome do próprio produto.
- Erros aparecem ao interagir com o campo; Salvar fica desabilitado enquanto houver erro. A mensagem de nome duplicado usa o texto do mockup.
- Salvar persiste pelo store existente e fecha somente após sucesso. Falha de armazenamento mantém os dados e informa o erro.
- Cancelar, Escape e clique no fundo fecham sem salvar. O foco começa no nome, permanece dentro do modal ao usar Tab e retorna ao botão que o abriu.

## Referência visual

Segue o formulário do mockup fornecido: fundo branco, largura de 420 px, padding de 16 px, raio de 14 px, sombra, fonte e cores da referência, nomes dos campos e botões Cancelar/Salvar. O fundo usa rgba(10,10,60,.35), restrito à área de conteúdo do dashboard. O modal fica centralizado na parte visível dessa área; o menu lateral permanece sem escurecimento. A sobreposição continua bloqueando cliques no restante da página. Estilos limitados ao modal.

Comparação no navegador, com a mesma largura e os valores fictícios do mockup, conferiu largura, altura, padding, borda, raio, fundo, cor e fonte do painel. A posição e a área escurecida foram conferidas em larguras de 320, 800, 1125 e 1760 px, inclusive após redimensionar com o modal aberto. O layout externo da lista permanece o da dev; por isso, a tela inteira não é uma reprodução integral do mockup.

## Validação

- `npm test`: 57 testes da base dev aprovados.
- TypeScript e ESLint dos arquivos alterados aprovados.
- Testes de interação no Chromium com a página e os componentes reais, sem substituir os controles HeroUI: criação, edição, validação, persistência em centavos, preservação do ID, fechamento sem salvar, foco inicial/restauração/contenção, falha de armazenamento, confirmação de exclusão existente e adaptação a 320 px.
- Sem erros JavaScript nos cenários exercitados.
- Os testes e a prévia usam catálogo fictício e não executam o login Privy. A navegação a partir do ambiente autenticado deve ser conferida pelo revisor antes do merge.

## Conferência manual

1. Entrar no ambiente de revisão e abrir Produtos.
2. Clicar em Novo produto: o modal deve aparecer sobre a lista.
3. Informar um nome já cadastrado, preço 4,00 e estoque 30: conferir a mensagem de duplicidade e Salvar desabilitado.
4. Corrigir o nome e testar preço zero e quantidade fracionária ou negativa: conferir os erros.
5. Informar nome único, preço válido e estoque zero ou positivo: salvar e conferir a lista.
6. Editar esse produto: conferir preenchimento dos campos e salvar uma alteração, preservando seu ID.
7. Reabrir e testar Cancelar, Escape e clique no fundo: nenhuma alteração deve ser salva.
8. Conferir a tela estreita e o foco com Tab.

Base de código conferida com a dev em 8e968572f0bbd5145397878ffd2399aec6d07c6c. Entrega separada da correção da T29, para uma branch própria e PR para dev. O build completo e o fluxo com login real não foram validados nesta revisão.
