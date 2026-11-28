# Cinéfilos Mobile Specification

**Status**: Approved  
**Approved**: 2026-11-17 - user: "As especificações estão revisadas e aprovadas."

## Problem Statement

O cliente do Cinéfilos precisa consultar a programação e comprar ingressos e combos no celular. O aplicativo consome a API do cinema já usada pelo site. A entrega acadêmica inclui a notificação de novos filmes com Apache Kafka, que vale 20% da nota.

## Goals

- [ ] Cadastrar e autenticar clientes, listar filmes e sessões, comprar ingressos e incluir combos.
- [ ] Demonstrar no celular que um cadastro administrativo gera um evento Kafka e que seu consumo torna o aviso visível.
- [ ] Preservar a identidade visual e a sequência de compra do site, com interação nativa e regras de negócio na API.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Administração no celular, múltiplos cinemas e novos perfis | O aplicativo atende ao cliente de um único cinema. O cadastro de filme continua na web administrativa. |
| Gateway financeiro, dados de cartão, Pix real e reembolsos | A regra vigente é pagamento simulado com registro do método. |
| Expiração automática de pedidos abertos | Política ainda indefinida em MEMORY.md. |
| Implementação e alterações no projeto, banco ou infraestrutura | Esta entrega cobre documentos de Specify, Design e Tasks. O projeto Expo será criado em `mobile/` em uma etapa futura. |
| Compra independente de lanches e push em segundo plano | As decisões Q1 e Q2 fixam o aviso interno e o combo junto do ingresso. |

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Conta, perfis e pagamento | JWT de 8 horas, cadastro USER e simulação com os métodos existentes | Regras estabelecidas em MEMORY.md e verificadas no código. | y |
| Persistência do checkout | Rascunho da sessão de uso em memória, resistente à navegação e à ida ao fundo enquanto o processo vive | Equivalente móvel conservador ao rascunho temporário da web. Uma reserva só existe após resposta da API. | n |
| Q1. Canal | Notificação dentro do app, com feed e recuperação ao retornar | Escolha do usuário em 17/11/2026. | y |
| Q2. Compra de combos | Combos opcionais no mesmo pedido, com pelo menos um ingresso | Decisão confirmada pelo usuário em 17/11/2026, conforme context.md. Preserva o contrato atual e o fluxo web. | y |
| Q3. Dispositivo de avaliação | Android com Expo Go | Escolha do usuário em 17/11/2026. | y |
| Q4. Limite de venda | Bloquear novos pedidos no horário de início. Listar horários futuros pelo relógio da API e verificar lotação no mapa. | Escolha do usuário em 17/11/2026. | y |

**Open questions:** none. As decisões de produto estão registradas. A aprovação da especificação está registrada acima. Ver [context.md](context.md).

## User Stories

### P1: Cadastro e login (AUTH-01)

**User Story**: Como cliente, quero criar uma conta e entrar para acessar minhas compras.

**Acceptance Criteria**:

1. WHEN o visitante envia nome não vazio, e-mail inédito válido e senha de pelo menos seis caracteres THEN a API SHALL responder 201 com perfil USER e sem a senha.
2. IF o visitante envia e-mail já cadastrado THEN o aplicativo SHALL apresentar o conflito de cadastro e manter o formulário editável.
3. WHEN o visitante informa credenciais válidas THEN o aplicativo SHALL abrir o destino protegido pretendido ou o catálogo quando não há destino pendente.
4. IF o login recebe 401 THEN o aplicativo SHALL informar credenciais inválidas no formulário.
5. WHEN o cadastro é confirmado THEN o aplicativo SHALL tentar autenticar o cliente com as credenciais recém-informadas.

**Independent Test**: Criar uma conta, repetir o cadastro, tentar uma senha incorreta e entrar com a senha correta.

### P1: Sessão autenticada (AUTH-02)

**User Story**: Como cliente, quero retomar minha sessão enquanto ela estiver válida e sair da conta quando desejar.

**Acceptance Criteria**:

1. WHEN o login retorna um JWT THEN o aplicativo SHALL gravá-lo no armazenamento seguro do dispositivo.
2. WHEN o aplicativo é reaberto com JWT ainda válido THEN o aplicativo SHALL restaurar a sessão do cliente.
3. IF uma requisição protegida recebe 401 THEN o aplicativo SHALL encerrar a sessão local e encaminhar ao login.
4. WHEN o cliente aciona Sair THEN o aplicativo SHALL apagar a sessão local e impedir que Voltar abra telas protegidas.

**Independent Test**: Entrar, relançar o app, provocar 401 com uma sessão de teste e verificar saída e navegação.

### P1: Filmes e sessões (CAT-01)

**User Story**: Como visitante, quero ver filmes e seus horários para escolher uma sessão.

**Acceptance Criteria**:

1. WHEN o visitante abre o catálogo THEN o aplicativo SHALL exibir os filmes retornados pela API em ordem de título, com nomes e cartazes ou substitutos.
2. WHEN o visitante toca em um filme THEN o aplicativo SHALL mostrar seu detalhe com horários do filme agrupados pelo dia do cinema, em ordem cronológica.
3. IF a API retorna zero horários futuros para o filme THEN o aplicativo SHALL exibir “Não há sessões disponíveis”.
4. IF uma consulta do catálogo falha por rede THEN o aplicativo SHALL mostrar uma ação que repete a leitura.

**Independent Test**: Usar filmes com e sem sessões, incluindo sessão antes e depois da meia-noite, e religar a rede após uma falha.

### P1: Poltronas e ingressos (BUY-01)

**User Story**: Como cliente, quero escolher poltronas e o tipo de cada ingresso.

**Acceptance Criteria**:

1. WHEN o cliente abre uma sessão THEN o aplicativo SHALL identificar cada poltrona pelo código e disponibilizar para seleção somente as que a API marca como disponíveis.
2. WHEN o cliente escolhe INTEIRA ou MEIA para uma poltrona selecionada THEN o aplicativo SHALL guardar o tipo para aquela poltrona durante a navegação do checkout.
3. IF a criação do pedido de uma sessão iniciada é solicitada THEN a API SHALL rejeitar o pedido com 409 e código `SESSAO_INICIADA`, sem criar ocupações.
4. IF dois clientes tentam reservar a mesma poltrona da sessão THEN a API SHALL aceitar uma compra ou reserva e rejeitar a outra com 409, revertendo todo o pedido perdedor.
5. IF o checkout recebe 409 de ocupação THEN o aplicativo SHALL recarregar o mapa, remover somente as poltronas agora indisponíveis e preservar os produtos.

**Independent Test**: Disputar a mesma poltrona em dois clientes e observar o carrinho do perdedor. Tentar a compra após o início do horário.

### P1: Combos (BUY-02)

**User Story**: Como cliente, quero adicionar combos de lanches à compra de ingressos.

**Acceptance Criteria**:

1. WHEN o cliente abre a etapa de produtos THEN o aplicativo SHALL oferecer somente itens ativos retornados pela API, identificar os do tipo COMBO e mostrar a imagem cadastrada ou um substituto quando ausente ou inválida.
2. WHEN o cliente ajusta a quantidade de um combo pelos controles compactos `−` e `+` THEN o aplicativo SHALL manter o contador visível e refletir a seleção no resumo, inclusive quando removida.
3. WHEN o cliente conclui um checkout com ingresso e combo THEN a API SHALL persistir o combo com quantidade, valor unitário e subtotal do servidor no mesmo pedido.

**Independent Test**: Usar um combo ativo e outro desativado, alterar a quantidade do ativo e conferir os itens no pedido retornado.

### P1: Valores e pedidos (BUY-03)

**User Story**: Como cliente, quero revisar valores e salvar, pagar ou cancelar meu pedido conforme o fluxo atual.

**Acceptance Criteria**:

1. WHEN o cliente chega ao resumo THEN o aplicativo SHALL apresentar a estimativa produzida pela API para os itens selecionados.
2. WHEN o cliente finaliza com um método existente THEN a API SHALL retornar o pedido PAGO com o total persistido e sem processamento financeiro externo.
3. WHEN o cliente aciona Salvar em aberto THEN a API SHALL retornar o pedido ABERTO com as poltronas ocupadas.
4. WHEN o cliente solicita seus pedidos THEN a API SHALL retornar somente pedidos do comprador autenticado com perfil USER.
5. WHEN o titular paga um pedido ABERTO THEN a API SHALL alterar o estado para PAGO e manter suas ocupações.
6. WHEN o titular confirma o cancelamento de um pedido ABERTO THEN a API SHALL retornar CANCELADO, liberar ocupações e preservar ingressos históricos.
7. IF uma mudança de estado concorrente já venceu THEN a API SHALL devolver 409 e preservar o estado vencedor.
8. IF uma mutação expira sem resposta conclusiva THEN o aplicativo SHALL orientar a consulta em Pedidos e suspender o reenvio automático.

**Independent Test**: Conferir resumo e preços persistidos, comprar diretamente, salvar outro pedido e pagar ou cancelar pela listagem. Simular perda de resposta após o envio.

### P1: Notificações de novos filmes (KAF-01)

**User Story**: Como cliente autenticado, quero receber avisos de novos filmes para poder abrir seus detalhes.

**Why P1**: Esta funcionalidade vale 20% da nota. A prova integra cadastro administrativo, broker Kafka, consumidor e aplicativo.

**Acceptance Criteria**:

1. WHEN o administrador cadastra um filme com sucesso THEN a API SHALL registrar um evento `filme.cadastrado` na mesma transação que grava o filme.
2. WHILE o Kafka está indisponível após um cadastro bem-sucedido the produtor SHALL manter o evento pendente e publicá-lo quando a conexão retornar.
3. WHEN o consumidor recebe um evento válido de novo filme THEN o consumidor SHALL persistir uma novidade consultável antes de confirmar o offset.
4. WHEN o mesmo `eventId` é consumido novamente THEN a API SHALL continuar expondo uma única novidade para aquele evento.
5. WHEN o cliente autenticado tem o app aberto em primeiro plano e surge uma novidade depois da carga inicial THEN o aplicativo SHALL exibir um aviso interno em até 15 segundos com backend e rede saudáveis.
6. WHEN o cliente reabre o app ou recupera a conexão THEN o aplicativo SHALL recuperar as novidades persistidas no feed.
7. WHEN o cliente toca em uma novidade de filme existente THEN o aplicativo SHALL abrir o detalhe desse filme.
8. IF um evento tem contrato inválido THEN o consumidor SHALL registrar sua rejeição de forma durável e manter o processamento da partição.

**Independent Test**: Cadastrar um filme na interface web com o mobile autenticado, correlacionar o mesmo ID no log Kafka e no feed, repetir o evento e verificar apenas um item. Repetir com o broker pausado e com o app fechado.

### P1: Interface móvel (UX-01)

**User Story**: Como cliente em um celular, quero completar as ações com toque e recursos de acessibilidade.

**Acceptance Criteria**:

1. The aplicativo SHALL usar componentes nativos e preservar a paleta, a hierarquia tipográfica e a marca Cinéfilos.
2. WHILE a interface está em 320 dp ou 414 dp de largura the aplicativo SHALL manter as ações do checkout acessíveis sem rolagem horizontal da tela, com rolagem própria no mapa quando necessário.
3. WHEN um leitor de tela foca uma poltrona THEN o aplicativo SHALL anunciar código e estado de seleção ou disponibilidade.

**Independent Test**: Percorrer o checkout em larguras compacta e ampla com fonte ampliada, e percorrer o mapa com TalkBack.

## Edge Cases

| Dimension | Treatment |
| --- | --- |
| Validação de entradas | AUTH-01 e BUY-01/02. DTOs e consistência de sessão, poltrona e produto ficam no NestJS. |
| Falhas parciais e dependências externas | BUY-01/03 e KAF-01 cobrem rollback, resposta perdida, rede e broker indisponível. |
| Retry e idempotência | KAF-01 cobre reentrega. BUY-03 cobre reconciliação sem repetição automática. A API atual não oferece chave de idempotência para compra. |
| Autorização e limites | AUTH-01/02 e BUY-03 cobrem JWT, comprador e escopo. Limites novos de taxa ficam fora do escopo acadêmico. |
| Concorrência, ordenação e transições | BUY-01/03 cobrem disputa e estados terminais. CAT-01 cobre ordem das sessões. |
| Ciclo de vida | Rascunho local temporário. Pedido aberto vigente até ação explícita. Feed persistente e paginado; política de expurgo é futura. |
| Observabilidade | KAF-01 usa `eventId`, estágio, tentativa e atraso. Logs excluem senha, JWT e dados do comprador. |
| Filme indisponível | Detalhe com 404 orienta voltar ao catálogo ou às novidades. Nenhum pedido é criado ao apenas consultar ou sair do checkout. |

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| AUTH-01 | P1 Cadastro e login | Tasks | In Tasks |
| AUTH-02 | P1 Sessão autenticada | Tasks | In Tasks |
| CAT-01 | P1 Filmes e sessões | Tasks | In Tasks |
| BUY-01 | P1 Poltronas e ingressos | Tasks | In Tasks |
| BUY-02 | P1 Combos | Tasks | In Tasks |
| BUY-03 | P1 Valores e pedidos | Tasks | In Tasks |
| KAF-01 | P1 Notificações de novos filmes | Tasks | In Tasks |
| UX-01 | P1 Interface móvel | Tasks | In Tasks |

**Coverage:** 8 requisitos e 40 critérios mapeados a tarefas e provas planejadas.

## Sources

- Solicitação de 17/11/2026. Seis funcionalidades e peso de 20% para Kafka.
- [Tutorial React Native do professor](../../../material/Tutorial%20React%20Native%20Componentes%2C%20Flexbox%20e%20Navega%C3%A7%C3%A3o.md). Referência para o template blank, alternativa TypeScript, componentes nativos, Flexbox, React Navigation e Expo Go.
- [MEMORY.md](../../../MEMORY.md) e [AGENTS.md](../../../AGENTS.md). Regras, arquitetura e limites de mudança.
- [Rotas web](../../../frontend/src/App.jsx), [estilos da marca](../../../frontend/src/App.css) e [checkout web](../../../frontend/src/pages/public/Checkout.jsx). Referência visual e de experiência para adaptar ao mobile.
- [Schema Prisma](../../../backend/prisma/schema.prisma), [serviço de pedidos](../../../backend/src/pedidos/pedidos.service.ts) e [testes concorrentes](../../../backend/test/pedidos-concorrencia.e2e-spec.ts). Regras e evidência do código existente.

## Success Criteria

- [ ] Uma sessão demonstrável no Expo Go realiza cadastro, consulta, compra simulada e compra de combo.
- [ ] Um conflito real de poltrona preserva um único vencedor e o perdedor consegue ajustar a seleção.
- [ ] O mesmo `eventId` é observável da criação do filme até a consulta mobile, inclusive após falha e reentrega.

