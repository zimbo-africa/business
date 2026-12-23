# T31: concluir venda, estoque e histórico

Base da implementação: `dev` no commit `9e18b2ce169827be55fb23f93a2e5ebec60eead2`, com a T28 integrada pelo PR #24.

## Comportamento

Na tela de pagamento concluído da T28, **Nova venda** consulta novamente o pagamento na API mock. A conclusão exige status `paid`, ID vinculado ao checkout, mesma venda, moeda e total. Só então aplica a baixa de estoque, grava a venda no histórico e limpa o carrinho comprado e suas referências de sessão. O botão apresenta andamento e permite tentar novamente quando ocorre uma falha.

O histórico mantém os dados e preços da venda paga, mesmo que o catálogo tenha sido editado depois do checkout. A baixa usa IDs dos produtos e o estoque atual; quantidade insuficiente ou produto removido impedem a conclusão, sem estoque negativo. Um pagamento não pode concluir duas vendas, e repetir a mesma conclusão retorna o registro já salvo.

O retorno direto ao PDV também conclui um pagamento pago antes de a T29 liberar suas referências. Uma gravação interrompida pode ser retomada pelo PDV, inclusive quando o checkout já tiver sido limpo. Pagamentos pendentes, cancelados, recusados ou expirados não entram no histórico de vendas pagas e não baixam o estoque.

## Referência visual

A área de pagamento concluído segue a tela **8. Pagamento concluído** do HTML de mockups fornecido. O ajuste aplica título de 28 px, tipografia Inter com base de 14 px/1,45, cores da referência, padding de 22 px/26 px, espaçamentos de 16 px, indicador de sucesso de 76 px, tabela de até 560 px e botões com as medidas e bordas do modelo. A tabela mantém cabeçalhos acessíveis e alinha quantidades e totais à direita.

O CSS de `src/components/checkout/sale-completed.css` usa seletores limitados a essa área. A barra lateral e as outras telas mantêm sua implementação existente. Nome, valor, horário, transação e produtos continuam dinâmicos; os valores fictícios do desenho não são gravados na aplicação. Os estados de conclusão e erro permanecem disponíveis.

## Persistência

- Produtos: chave existente `business:products:v1`.
- Carrinho: chave existente `business:cart:v1`.
- Histórico: `business:sales:v1:<userId>`, separado por usuário Privy; consulta pelo utilitário `listCompletedSales(userId)` de `src/lib/sale-completion.ts`.
- Registro temporário de recuperação: `business:sale-completion:v1`. Ele é removido após a conclusão e a limpeza.

Os dados permanecem neste navegador, seguindo a persistência do protótipo. O catálogo continua compartilhado na origem, conforme a T12. O histórico guarda o pagamento como `paid`/`zimbo`, ID, pagador quando disponível, horário de pagamento quando informado pela API e horário local da conclusão. Não copia o token do pagamento. A T31 fornece o armazenamento para o histórico; a página de Vendas existente permanece sob o escopo de sua própria tarefa.

## Falhas e repetição

O registro de recuperação é salvo antes da baixa. Se falhar uma gravação posterior, o PDV retoma as etapas restantes, sem repetir a baixa ou inserir a venda duas vezes. Enquanto existir uma conclusão pendente, alterações no catálogo e no carrinho ficam bloqueadas, evitando reparos automáticos do carrinho durante uma baixa parcial. Os caches da interface são atualizados ao concluir, inclusive nas outras abas.

As conclusões usam uma fila na aba e Web Locks quando disponível para serializar abas da mesma origem. A persistência local não substitui uma transação em banco de dados nem a validação de pagamento, estoque e autorização que um backend de produção deve realizar.

## Reprodução com login real

1. Entrar pelo Privy e concluir o cadastro do estabelecimento.
2. Cadastrar dois produtos, por exemplo: Pão a R$ 0,80 com estoque 10 e Café a R$ 4,50 com estoque 3.
3. Adicionar 2 Pães e 1 Café ao carrinho e finalizar o checkout: total de R$ 6,10.
4. Escolher Zimbo e gerar o pagamento.
5. No ambiente de desenvolvimento, usar o botão existente **Simular confirmação do pagamento**, ou o fluxo mock de confirmação da equipe. Aguardar a tela de pagamento concluído.
6. Clicar em **Nova venda**. Conferir carrinho vazio e estoques 8 e 2.
7. Conferir uma única venda na chave `business:sales:v1:<userId>` do armazenamento local. A tela de Vendas ainda não lista esses registros.
8. Recarregar o PDV e confirmar que estoque, histórico e carrinho continuam corretos.
9. Repetir com retorno direto ao PDV depois da confirmação, antes de clicar em Nova venda. A venda também deve ser registrada uma única vez.

## Validação automatizada

`npm test` usa o runner do Node (22.13+ ou 24), sem dependência nova. Os testes cobrem vinculação ao checkout, status e valores do pagamento, estoque insuficiente, preservação dos preços pagos, isolamento do histórico, concorrência, repetição, gravações interrompidas, retomada, dados corrompidos e integração com a liberação da T29.

O teste de navegador local usa os componentes modificados, as rotas mock reais do projeto e um usuário Privy simulado fora do código entregue. A validação com login real segue o roteiro acima e precisa ser realizada no ambiente da equipe.

### Resultado da conferência local

- 113 testes automatizados aprovados.
- 7 cenários no navegador aprovados, incluindo confirmação pela API mock, retorno direto ao PDV, recuperação de falhas, recarga e conclusão em duas abas sem repetir a baixa.
- A comparação visual do conteúdo da tela 8 foi idêntica ao mockup original, com a mesma fonte, dados e largura de conteúdo de 910 px, sem a moldura ilustrativa de navegador do documento. A autenticação é simulada somente no ambiente de teste, fora dos arquivos entregues.
- Checagem TypeScript aprovada.
- Lint dos arquivos alterados aprovado.
- O lint geral continua apontando `react-hooks/set-state-in-effect` em `src/components/AuthModal.tsx` e `src/app/(protected)/dashboard/checkout/page.tsx`, presentes na base e sem alteração nesta entrega.
- Build de produção executado com um valor fictício em `NEXT_PUBLIC_PRIVY_APP_ID_PVD`, apenas para permitir a prerenderização local. O App ID real deve vir da configuração do ambiente da equipe; não foi alterada a configuração de autenticação do projeto.
- O build emite avisos de parsing do CSS module da sidebar, arquivo que não foi alterado nesta T31.
