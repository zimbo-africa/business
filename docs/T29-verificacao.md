# T29 — Bloqueio de segunda venda em andamento

## Causa encontrada na dev recebida

A checagem antiga acontecia somente em “Pagar com Zimbo” e só mostrava o aviso se o pagamento fosse de outra venda. O checkout persistido reutilizava a mesma venda, impedindo chegar ao cenário pelo fluxo normal. Além disso, “Ver pagamento em andamento” e “Cancelar a anterior” apontavam para `/pagamento/:id`, enquanto a tela existente fica em `/dashboard/checkout/pagamento/:id`. Cancelar apenas navegava, sem chamar a API.

## Correção

Ao entrar no PDV (`/dashboard/pos`), a interface consulta pagamentos registrados para o usuário na sessão atual. Se houver um pagamento pendente, apresenta o aviso antes de montar os controles do carrinho. O mesmo vale ao retornar o foco à janela.

- **Ver pagamento em andamento:** abre a rota existente do QR, preservando a venda e o pagamento.
- **Cancelar a anterior:** chama `PATCH /api/payments/:id`. Só libera após confirmar o cancelamento ou que o pagamento deixou de estar pendente.
- Consulta indisponível ou cancelamento com falha: mantém o bloqueio e informa o erro.
- Pagamento pago, recusado, cancelado ou não encontrado/expirado: limpa a referência e o checkout correspondente. Preserva o carrinho, os produtos, outros usuários e checkouts de outras vendas.
- Retornar à forma de pagamento da mesma venda continua reutilizando o pagamento pendente, sem outro POST.
- Se a consulta encerrar o checkout de um pagamento expirado ou já processado, a tela volta ao PDV antes de criar qualquer outro pedido. Os itens devem ser conferidos e a nova venda finalizada novamente. Isso evita criar pagamento sem os dados necessários à tela de QR.

## Como reproduzir após aplicar a correção

1. Rodar a dev com as variáveis Privy já utilizadas pelo projeto e entrar no PDV. Ter o cadastro do negócio concluído e um produto com estoque.
2. Adicionar o produto, ir ao checkout, finalizar e clicar em **Pagar com Zimbo**.
3. Manter o pagamento pendente. Fazer os passos seguintes antes de seus cinco minutos de expiração.
4. Clicar em **PDV** no menu lateral para voltar a `/dashboard/pos`, na mesma aba e com o mesmo usuário.
5. O aviso **Há uma venda aguardando pagamento neste PDV** deve aparecer, sem os controles para iniciar outra venda.
6. Clicar em **Ver pagamento em andamento**. O QR e o ID devem ser os mesmos, sem novo pedido de pagamento.
7. Voltar ao PDV e clicar em **Cancelar a anterior**. Conferir o PATCH na aba Network: o retorno deve ter `status: cancelled`. O aviso desaparece e o carrinho volta a ficar disponível.
8. Alterar os itens e finalizar novamente: a nova venda deve receber outro ID.

Para expiração, deixar passar os cinco minutos e retornar/recarregar o PDV. A API retorna 404 para o pagamento expirado e a referência antiga deixa de bloquear. Não reiniciar o servidor durante o teste de pendência: o store da API é em memória.

Para falhas, bloquear a consulta GET ou o cancelamento PATCH nas ferramentas de desenvolvimento. A interface deve informar o erro e manter o bloqueio; com a consulta restabelecida, **Tentar novamente** recupera o estado.

## Validação realizada

- `npm test`: 70 testes aprovados, incluindo pendência, estados terminais, expiração, isolamento por usuário, cancelamento, preservação do carrinho e falhas de API.
- TypeScript e ESLint dos arquivos alterados aprovados.
- Interação dos componentes React verificada em DOM simulado com a implementação real do store e dos handlers da API mock: bloqueio do PDV; rota de visualização; falha e sucesso no cancelamento; mesma venda sem outro POST; expiração; falha de consulta e recuperação. Autenticação, navegação e o componente visual Button foram substituídos por adaptadores de teste.
- O build compilou o código e concluiu o TypeScript, mas parou na geração das páginas porque este ambiente não possui App ID válido do Privy.
- Auditoria adicional: expiração durante a tentativa de pagamento volta ao PDV sem novo POST; finalizar novamente gera outra venda com checkout disponível à tela de QR.
- Comparação visual com o bloco “Já existe venda aguardando” do mockup original: texto, medidas dos botões, fonte, cores, bordas, espaçamentos e área do aviso conferidos em largura de 540 px. A altura automática dos botões HeroUI preserva as medidas da referência. O layout externo do PDV continua sendo o da dev.
- A navegação completa com login Privy real ainda precisa ser conferida na aplicação.

## Limites do protótipo

Mantém o `sessionStorage` já utilizado pela T23: o bloqueio vale para o usuário na mesma aba. Não garante exclusão entre abas, dispositivos ou usuários, nem substitui controle no servidor. A API mock expira em cinco minutos e perde os pagamentos ao reiniciar o processo. Esta correção não altera estoque, confirmação financeira, autenticação da API nem o histórico de vendas.
