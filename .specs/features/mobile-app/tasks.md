# Cinéfilos Mobile Tasks

## Execution Protocol

Plano aprovado. Durante a implementação, usar a sequência de tarefas e a rastreabilidade de `tlc-spec-driven` e coordenar os responsáveis técnicos com `development-workflow`. Cada tarefa inclui implementação, testes co-localizados, gate e um commit atômico planejado. Commits dependem de autorização específica do usuário. Fases e tarefas de cada fase seguem a ordem listada.

**Design**: `.specs/features/mobile-app/design.md`  
**Status**: Approved  
**Approved**: 2026-11-17 - user: "As especificações estão revisadas e aprovadas."  
**Build**: `npm --prefix backend run build; npm --prefix backend run lint; npm --prefix frontend run build; npm --prefix frontend run lint`  
**Run api**: `npm --prefix backend run test:e2e -- --runTestsByPath test/mobile-auth.e2e-spec.ts test/mobile-catalogo.e2e-spec.ts test/mobile-pedidos.e2e-spec.ts test/pedidos-concorrencia.e2e-spec.ts --verbose`  
**Run kafka**: `npm --prefix backend run test:e2e -- --runTestsByPath test/notificacoes-kafka.e2e-spec.ts --verbose`  
**Run mobile**: `npm --prefix mobile run test:ci -- --runInBand --verbose`

`Build` usa scripts já declarados no baseline. T1 acrescentará `npm --prefix mobile run check` à verificação final, agregando TypeScript, lint e export Android. As linhas Run para backend usam o manifesto e2e existente e selecionam arquivos previstos. `test:ci` é script futuro do Jest com jest-expo e React Native Testing Library. Os marcadores C são as saídas esperadas do futuro Jest verboso, pendentes de conferência no primeiro run.

## Test Coverage Matrix

| Camada | Teste obrigatório | Cobertura | Local | Comando |
| --- | --- | --- | --- | --- |
| Serviços e codec NestJS | unit | Preços, preparação de itens, contratos de evento e entradas inválidas. | `backend/src/**/*.spec.ts` | `npm --prefix backend test -- --runInBand --verbose` |
| HTTP NestJS e concorrência | e2e | Respostas, valores e autorização, regressão de contratos, estados e concorrência real em PostgreSQL. | `backend/test/mobile-*.e2e-spec.ts` e `pedidos-concorrencia.e2e-spec.ts` | Run api |
| Kafka, outbox e persistência | integration ou e2e, conforme camada | Criação atômica, ACK, recuperação, replay, offsets, rejeição e feed JWT, com serviços reais. | `backend/test/notificacoes-kafka.e2e-spec.ts` | Run kafka |
| Cliente, estado e telas mobile | unit com interação | Contratos, rede simulada, rotas, fluxos, timers e acessibilidade dos controles. | Junto dos arquivos como `*.test.ts(x)` | Run mobile |
| Bootstrap | integration | Projeto exportável e smoke de renderização. | `mobile/` e teste de montagem | `npm --prefix mobile run check` e Run mobile |
| Android e demonstração | manual | 320/414 dp, fonte ampliada, TalkBack, Android físico e prova Kafka ao vivo. | Roteiros T28 e T42 | Expo Go e logs |

Matriz amostrada em `AGENTS.md`, `backend/package.json`, `backend/test/jest-e2e.json`, nas suítes AuthService, UsersService, FilmesService, ProdutosService, SessoesService, PedidosService, PedidosController, concorrência e no manifesto do frontend. Alguns serviços atuais só possuem teste de instanciação. O baseline mobile ainda não existe.

## Gate Check Commands

| Gate | Quando | Verificação |
| --- | --- | --- |
| setup | Scaffold futuro | `npm --prefix mobile run check` e smoke selecionado em Run mobile |
| unit | Serviço ou codec NestJS | `npm --prefix backend test -- --runInBand --verbose` |
| api | Contrato HTTP e pedido | Run api com `--runTestsByPath` restrito aos arquivos já criados |
| kafka | Infra, schema, publicação e consumo | Run kafka com cenário selecionado por tarefa e fixtures que sobem apenas as dependências da entrega |
| mobile | Adaptadores, estado e telas | Run mobile |
| android | Provas visuais e demo | Roteiro no Android com Expo Go e resultado observado por caso |
| build | Verificação geral | Linha Build mais check mobile após T1 |

Em cada tarefa selecionar os arquivos existentes e o caso da entrega por nome com `-t`. O gate deve executar ao menos um caso específico e passar todos os casos obrigatórios identificados. A rodada final usa as linhas Run completas. A suíte concorrente exige `DATABASE_URL`, `E2E_DATABASE_NAME` e `E2E_ALLOW_DATABASE_WRITE=true` em PostgreSQL isolado autorizado. Provas Kafka usam broker e banco descartáveis e independentes. Consultar a configuração da suíte antes de qualquer acesso de escrita.


## Execution Plan


### Phase 1: Initial Kafka transport proof

Ordem de trabalho T29, T30, T31, T32, T33, T34, T35, T36. Dependências:

```
T30 → T31
T31 → T32
T30 → T34
T33 → T34
T29 → T35
T33 → T35
T34 → T35
T29 → T36
T31 → T36
T32 → T36
T33 → T36
T35 → T36
```

A prova T36 deve passar antes de iniciar T1. Usar o produtor da outbox, um broker Kafka real e o consumidor de novidades. A integração HTTP e a demonstração em Android seguem na última fase.

### Phase 2: Mobile foundation

Ordem de trabalho T1, T2, T3, T4, T5, T6, T7. Dependências:

```
T36 → T1
T1 → T2
T1 → T3
T1 → T4
T3 → T5
T4 → T5
T2 → T6
T5 → T6
T6 → T7
```

### Phase 3: NestJS and REST contracts

Ordem de trabalho T8, T9, T10, T11, T12, T13, T14. Dependências:

```
T11 → T12
T11 → T13
T12 → T13
T12 → T14
T13 → T14
```

### Phase 4: Mobile purchase selection

Ordem de trabalho T15, T16, T17, T18, T19, T20, T21, T22. Dependências:

```
T3 → T15
T5 → T15
T6 → T15
T8 → T15
T15 → T16
T2 → T17
T3 → T17
T7 → T17
T9 → T18
T17 → T18
T5 → T19
T6 → T19
T2 → T20
T18 → T21
T19 → T21
T20 → T21
T10 → T22
T19 → T22
T21 → T22
```

### Phase 5: Mobile checkout and orders

Ordem de trabalho T23, T24, T25, T26, T27, T28. Dependências:

```
T13 → T23
T22 → T23
T14 → T24
T21 → T24
T23 → T24
T24 → T25
T14 → T26
T24 → T26
T25 → T26
T5 → T27
T7 → T27
T16 → T28
T23 → T28
T25 → T28
T26 → T28
T27 → T28
```

### Phase 6: Kafka feed on Android and academic demo

Ordem de trabalho T37, T38, T39, T40, T41, T42. Dependências:

```
T36 → T37
T3 → T38
T37 → T38
T5 → T39
T38 → T39
T7 → T40
T18 → T40
T39 → T40
T39 → T41
T40 → T41
T28 → T42
T35 → T42
T36 → T42
T37 → T42
T40 → T42
T41 → T42
```

## Task Breakdown

`Where` identifica a unidade principal. Fiação indispensável, teste e migration incremental acompanham a própria unidade quando necessários para sua verificação.

### T29: Provisionar broker de laboratório

**What**: Provisionar broker de laboratório.
**Where**: `infra/compose.kafka.yml`
**Depends on**: None
**Reuses**: PrismaService e contratos em Kafka Delivery.
**Requirement**: KAF-01
**Owner**: infraestrutura

**Done when**:

- [x] Apache Kafka oficial em KRaft, health check, volume persistente e tópico explícito de uma partição.
- [x] Gate `Run kafka` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: integration
**Gate**: kafka
**Commit**: `feat(infra): provisionar broker de laboratório`

### T30: Persistir outbox de filmes

**What**: Persistir outbox de filmes.
**Where**: `backend/prisma/schema.prisma`
**Depends on**: None
**Reuses**: PrismaService e contratos em Kafka Delivery.
**Requirement**: KAF-01
**Owner**: backend

**Done when**:

- [x] Migration aditiva de chave, lease e índice de pendências testada em banco descartável.
- [x] Gate `Run kafka` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: integration
**Gate**: kafka
**Commit**: `feat(backend): persistir outbox de filmes`

### T31: Persistir projeção de novidades

**What**: Persistir projeção de novidades.
**Where**: `backend/prisma/schema.prisma`
**Depends on**: T30
**Reuses**: PrismaService e contratos em Kafka Delivery.
**Requirement**: KAF-01
**Owner**: backend

**Done when**:

- [x] Migration aditiva com unicidade de eventId e offset e leitura ordenada.
- [x] Gate `Run kafka` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: integration
**Gate**: kafka
**Commit**: `feat(backend): persistir projeção de novidades`

### T32: Persistir rejeições de evento

**What**: Persistir rejeições de evento.
**Where**: `backend/prisma/schema.prisma`
**Depends on**: T31
**Reuses**: PrismaService e contratos em Kafka Delivery.
**Requirement**: KAF-01
**Owner**: backend

**Done when**:

- [x] Migration aditiva de chave de rejeição por tópico, partição e offset.
- [x] Gate `Run kafka` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: integration
**Gate**: kafka
**Commit**: `feat(backend): persistir rejeições de evento`

### T33: Definir codec de evento

**What**: Definir codec de evento.
**Where**: `backend/src/notificacoes/filme-cadastrado.event.ts`
**Depends on**: None
**Reuses**: PrismaService e Jest co-localizado.
**Requirement**: KAF-01
**Owner**: backend

**Done when**:

- [x] Validar campos do evento e rejeitar versão ou identificadores incorretos.
- [x] Gate `npm --prefix backend test -- --runInBand --verbose` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: unit
**Commit**: `feat(backend): definir codec de evento`

### T34: Registrar evento junto ao filme

**What**: Registrar evento junto ao filme.
**Where**: `backend/src/filmes/filmes.service.ts`
**Depends on**: T30, T33
**Reuses**: PrismaService e contratos em Kafka Delivery.
**Requirement**: KAF-01
**Owner**: backend

**Done when**:

- [x] C30. Cadastro confirma filme e outbox na mesma transação. Testar rollback e ausência em edição.
- [x] Gate `Run kafka` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: integration
**Gate**: kafka
**Commit**: `feat(backend): registrar evento junto ao filme`

### T35: Publicar outbox no broker

**What**: Publicar outbox no broker.
**Where**: `backend/src/notificacoes/filmes-outbox-relay.service.ts`
**Depends on**: T29, T33, T34
**Reuses**: PrismaService e contratos em Kafka Delivery.
**Requirement**: KAF-01
**Owner**: backend

**Done when**:

- [x] C31. Queda preserva pendência. Reconexão confirma ACK com mesmo ID. Testar expiração de lease.
- [x] Gate `Run kafka` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: integration
**Gate**: kafka
**Commit**: `feat(backend): publicar outbox no broker`

### T36: Projetar novidades do Kafka

**What**: Projetar novidades do Kafka.
**Where**: `backend/src/notificacoes/filmes-consumer.service.ts`
**Depends on**: T29, T31, T32, T33, T35
**Reuses**: PrismaService e contratos em Kafka Delivery.
**Requirement**: KAF-01
**Owner**: backend

**Done when**:

- [x] C32 e C37. Gravar antes do commit, testar reentrega e projeção única no banco, e continuar após rejeição durável.
- [x] A integração `transporte Kafka inicial` cadastra um filme de teste, verifica o ACK da publicação pelo relé no tópico `cinefilos.filmes.v1` e confirma que o consumidor gravou a projeção com o mesmo `eventId` e offset recebido. O teste usa Kafka e PostgreSQL reais e isolados, com tempo limite. Não depende do feed HTTP nem do app.
- [x] O gate `Run kafka` passa para C32 e C37 e executa o caso inicial com `npm --prefix backend run test:e2e -- --runTestsByPath test/notificacoes-kafka.e2e-spec.ts --verbose -t "transporte Kafka inicial"`. A saída esperada inclui `✓ transporte Kafka inicial`.

**Tests**: integration
**Gate**: kafka
**Commit**: `feat(backend): projetar novidades do kafka`

### T1: Inicializar projeto blank TypeScript

**What**: Inicializar projeto blank TypeScript.
**Where**: `mobile/package.json`
**Depends on**: T36
**Reuses**: tutorial Expo Go e manifests npm.
**Requirement**: UX-01
**Owner**: mobile/infraestrutura

**Done when**:

- [ ] Fixar o SDK compatível com o Expo Go do Android e preparar smoke, Jest, TypeScript e scripts previstos.
- [ ] Gate `check mobile e smoke de montagem` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: integration
**Gate**: setup
**Commit**: `feat(mobile): inicializar projeto blank typescript`

### T2: Definir tema nativo

**What**: Definir tema nativo.
**Where**: `mobile/src/theme/theme.ts`
**Depends on**: T1
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: UX-01
**Owner**: mobile

**Done when**:

- [ ] Os tokens preservam a paleta e a hierarquia especificadas e chegam aos controles de checkout.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): definir tema nativo`

### T3: Normalizar cliente HTTP

**What**: Normalizar cliente HTTP.
**Where**: `mobile/src/api/http.ts`
**Depends on**: T1
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: AUTH-02, CAT-01, BUY-03
**Owner**: mobile

**Done when**:

- [ ] Origem, Bearer e erros HTTP tipados são cobertos. Requisição protegida em 401 sinaliza o provedor.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): normalizar cliente http`

### T4: Persistir credencial de sessão

**What**: Persistir credencial de sessão.
**Where**: `mobile/src/auth/sessionStore.ts`
**Depends on**: T1
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: AUTH-02
**Owner**: mobile

**Done when**:

- [ ] Testar gravar, ler e apagar pelo SecureStore, incluindo falha nativa.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): persistir credencial de sessão`

### T5: Gerenciar sessão autenticada

**What**: Gerenciar sessão autenticada.
**Where**: `mobile/src/auth/AuthProvider.tsx`
**Depends on**: T3, T4
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: AUTH-02
**Owner**: mobile

**Done when**:

- [ ] C06 a C08. Restaurar credencial válida, expirar sessão e ignorar resposta tardia após saída.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): gerenciar sessão autenticada`

### T6: Montar pilha protegida

**What**: Montar pilha protegida.
**Where**: `mobile/src/navigation/AppRoutes.tsx`
**Depends on**: T2, T5
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: AUTH-01, AUTH-02, UX-01
**Owner**: mobile

**Done when**:

- [ ] Catálogo público, destino protegido pendente e reset no logout são verificáveis por navegação.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): montar pilha protegida`

### T7: Montar abas móveis

**What**: Montar abas móveis.
**Where**: `mobile/src/navigation/TabRoutes.tsx`
**Depends on**: T6
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: UX-01, KAF-01
**Owner**: mobile

**Done when**:

- [ ] Filmes, Pedidos, Novidades e Conta têm áreas seguras e rótulos, com leituras privadas somente autenticadas.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): montar abas móveis`

### T8: Cobrir o cadastro público

**What**: Cobrir o cadastro público.
**Where**: `backend/test/mobile-auth.e2e-spec.ts`
**Depends on**: None
**Reuses**: controllers NestJS, fixtures e Jest/Supertest existentes.
**Requirement**: AUTH-01
**Owner**: backend

**Done when**:

- [ ] C01. Observar 201 USER sem senha e 409 para e-mail duplicado.
- [ ] Gate `Run api` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: e2e
**Gate**: api
**Commit**: `feat(backend): cobrir o cadastro público`

### T9: Expor sessões futuras

**What**: Expor sessões futuras.
**Where**: `backend/src/sessoes/sessoes.service.ts`
**Depends on**: None
**Reuses**: controllers NestJS, fixtures e Jest/Supertest existentes.
**Requirement**: CAT-01, BUY-01
**Owner**: backend

**Done when**:

- [ ] O filtro opt-in preserva resposta legada, corta horários e devolve dia do cinema, com caso em que dia UTC difere.
- [ ] Gate `Run api` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: e2e
**Gate**: api
**Commit**: `feat(backend): expor sessões futuras`

### T10: Expor filtro de produtos ativos

**What**: Expor filtro de produtos ativos.
**Where**: `backend/src/produtos/produtos.service.ts`
**Depends on**: None
**Reuses**: controllers NestJS, fixtures e Jest/Supertest existentes.
**Requirement**: BUY-02
**Owner**: backend

**Done when**:

- [ ] O filtro omite inativos e o GET sem parâmetro preserva a resposta corrente.
- [ ] Gate `Run api` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: e2e
**Gate**: api
**Commit**: `feat(backend): expor filtro de produtos ativos`

### T11: Compartilhar preparação e cálculo

**What**: Compartilhar preparação e cálculo.
**Where**: `backend/src/pedidos/pedidos.service.ts`
**Depends on**: None
**Reuses**: PrismaService e Jest co-localizado.
**Requirement**: BUY-02, BUY-03
**Owner**: backend

**Done when**:

- [ ] Preparação devolve preço a partir de sessão e produto e preserva o total do pedido em uma fixture conhecida.
- [ ] Gate `npm --prefix backend test -- --runInBand --verbose` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: unit
**Commit**: `feat(backend): compartilhar preparação e cálculo`

### T12: Bloquear criação após início de sessão

**What**: Bloquear criação após início de sessão.
**Where**: `backend/src/pedidos/pedidos.service.ts`
**Depends on**: T11
**Reuses**: controllers NestJS, fixtures e Jest/Supertest existentes.
**Requirement**: BUY-01
**Owner**: backend

**Done when**:

- [ ] C16. Antes do início é permitido. No limite, as duas rotas de criação retornam 409 SESSAO_INICIADA e não gravam pedido nem ocupações.
- [ ] Gate `Run api` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: e2e
**Gate**: api
**Commit**: `feat(backend): bloquear criação após início de sessão`

### T13: Expor cotação sem gravação

**What**: Expor cotação sem gravação.
**Where**: `backend/src/pedidos/pedidos.controller.ts`
**Depends on**: T11, T12
**Reuses**: controllers NestJS, fixtures e Jest/Supertest existentes.
**Requirement**: BUY-03
**Owner**: backend

**Done when**:

- [ ] JWT e cálculo compartilhado. Cotação e pedido de fixture sem alterações têm o mesmo total. Cotação não reserva.
- [ ] Gate `Run api` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: e2e
**Gate**: api
**Commit**: `feat(backend): expor cotação sem gravação`

### T14: Cobrir contratos de compra e transição

**What**: Cobrir contratos de compra e transição.
**Where**: `backend/test/mobile-pedidos.e2e-spec.ts`
**Depends on**: T12, T13
**Reuses**: controllers NestJS, fixtures e Jest/Supertest existentes.
**Requirement**: BUY-01, BUY-02, BUY-03
**Owner**: backend

**Done when**:

- [ ] C17, C21, C23 a C28. Contrato comprova combo, simulação, titularidade, estados e corrida, reaproveitando testes concorrentes.
- [ ] Gate `Run api` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: e2e
**Gate**: api
**Commit**: `feat(backend): cobrir contratos de compra e transição`

### T15: Construir formulário de login

**What**: Construir formulário de login.
**Where**: `mobile/src/screens/LoginScreen.tsx`
**Depends on**: T3, T5, T6, T8
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: AUTH-01
**Owner**: mobile

**Done when**:

- [ ] C03 e C04. Sucesso abre destino ou catálogo e 401 mantém formulário.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): construir formulário de login`

### T16: Construir formulário de cadastro

**What**: Construir formulário de cadastro.
**Where**: `mobile/src/screens/CadastroScreen.tsx`
**Depends on**: T15
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: AUTH-01
**Owner**: mobile

**Done when**:

- [ ] C02 e C05. Sucesso tenta autenticar e falha 409 mantém formulário editável.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): construir formulário de cadastro`

### T17: Exibir catálogo

**What**: Exibir catálogo.
**Where**: `mobile/src/screens/CatalogoScreen.tsx`
**Depends on**: T2, T3, T7
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: CAT-01, UX-01
**Owner**: mobile

**Done when**:

- [ ] C10 e C13. Manter ordem da API, cartaz opcional e repetição da leitura.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): exibir catálogo`

### T18: Exibir detalhe e sessões

**What**: Exibir detalhe e sessões.
**Where**: `mobile/src/screens/FilmeDetalheScreen.tsx`
**Depends on**: T9, T17
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: CAT-01
**Owner**: mobile

**Done when**:

- [ ] C11 e C12. Agrupar por dia, mostrar vazio e encaminhar o horário escolhido.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): exibir detalhe e sessões`

### T19: Gerenciar rascunho de compra

**What**: Gerenciar rascunho de compra.
**Where**: `mobile/src/checkout/CheckoutProvider.tsx`
**Depends on**: T5, T6
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: BUY-01, BUY-02, BUY-03
**Owner**: mobile

**Done when**:

- [ ] C15 e C20. Manter seleções por assento e produto na navegação e limpar ao encerrar sessão.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): gerenciar rascunho de compra`

### T20: Construir mapa de poltronas

**What**: Construir mapa de poltronas.
**Where**: `mobile/src/components/SeatMap.tsx`
**Depends on**: T2
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: BUY-01, UX-01
**Owner**: mobile

**Done when**:

- [ ] C40. Leitor anuncia código e estado. Assentos indisponíveis não aceitam seleção.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): construir mapa de poltronas`

### T21: Construir etapa de ingressos

**What**: Construir etapa de ingressos.
**Where**: `mobile/src/screens/IngressosScreen.tsx`
**Depends on**: T18, T19, T20
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: BUY-01
**Owner**: mobile

**Done when**:

- [ ] C14. Carregar mapa do servidor, indicar lotação e permitir escolha por assento.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): construir etapa de ingressos`

### T22: Construir etapa de produtos

**What**: Construir etapa de produtos.
**Where**: `mobile/src/screens/ProdutosScreen.tsx`
**Depends on**: T10, T19, T21
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: BUY-02
**Owner**: mobile

**Done when**:

- [ ] C19 e C20. Identificar combos ativos e ajustar quantidade no rascunho.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): construir etapa de produtos`

### T23: Construir resumo com estimativa

**What**: Construir resumo com estimativa.
**Where**: `mobile/src/screens/ResumoScreen.tsx`
**Depends on**: T13, T22
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: BUY-03, UX-01
**Owner**: mobile

**Done when**:

- [ ] C22. Exibir estimativa da API, meios de pagamento simulados e recuperação de falha de cotação.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): construir resumo com estimativa`

### T24: Coordenar envio de checkout

**What**: Coordenar envio de checkout.
**Where**: `mobile/src/checkout/useCheckoutSubmit.ts`
**Depends on**: T14, T21, T23
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: BUY-01, BUY-03
**Owner**: mobile

**Done when**:

- [ ] C18 e C29. Um envio por toque, recuperação de conflito e resultado ambíguo encaminhado a Pedidos.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): coordenar envio de checkout`

### T25: Apresentar confirmação do pedido

**What**: Apresentar confirmação do pedido.
**Where**: `mobile/src/screens/ConfirmacaoScreen.tsx`
**Depends on**: T24
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: BUY-03
**Owner**: mobile

**Done when**:

- [ ] Exibir ID, status e total persistido da resposta.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): apresentar confirmação do pedido`

### T26: Construir listagem e ações de pedidos

**What**: Construir listagem e ações de pedidos.
**Where**: `mobile/src/screens/PedidosScreen.tsx`
**Depends on**: T14, T24, T25
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: BUY-03
**Owner**: mobile

**Done when**:

- [ ] Listar pedidos da API, permitir pagar ou confirmar cancelamento e recarregar no 409.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): construir listagem e ações de pedidos`

### T27: Construir ação Sair

**What**: Construir ação Sair.
**Where**: `mobile/src/screens/ContaScreen.tsx`
**Depends on**: T5, T7
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: AUTH-02
**Owner**: mobile

**Done when**:

- [ ] C09. Apagar credencial e impedir retorno à pilha protegida.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): construir ação sair`

### T28: Verificar identidade e tamanhos em Android

**What**: Verificar identidade e tamanhos em Android.
**Where**: `mobile/docs/validacao-android.md`
**Depends on**: T16, T23, T25, T26, T27
**Reuses**: tutorial e fluxo web de referência.
**Requirement**: UX-01
**Owner**: integração/mobile

**Done when**:

- [ ] C38 e C39. Registrar a fonte efetiva, capturas e experiência em 320/414 dp com escala de fonte e TalkBack.
- [ ] Gate `roteiro no Android com Expo Go` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: manual
**Gate**: android
**Commit**: `docs(integração): verificar identidade e tamanhos em android`

### T37: Expor feed autenticado

**What**: Expor feed autenticado.
**Where**: `backend/src/notificacoes/notificacoes.controller.ts`
**Depends on**: T36
**Reuses**: PrismaService, guards JWT e módulo de filmes.
**Requirement**: KAF-01
**Owner**: backend

**Done when**:

- [ ] C33. Testar JWT, cursores, ordenação, recuperação de mais de 20 eventos e uma única entrada no feed após replay real.
- [ ] Gate `Run kafka` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: e2e
**Gate**: kafka
**Commit**: `feat(backend): expor feed autenticado`

### T38: Consumir feed no mobile

**What**: Consumir feed no mobile.
**Where**: `mobile/src/api/notificacoes.ts`
**Depends on**: T3, T37
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: KAF-01
**Owner**: mobile

**Done when**:

- [ ] Paginação e erros seguem o contrato JWT e o cliente HTTP existente.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): consumir feed no mobile`

### T39: Sincronizar novidades no mobile

**What**: Sincronizar novidades no mobile.
**Where**: `mobile/src/notifications/useMovieNotifications.ts`
**Depends on**: T5, T38
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: KAF-01
**Owner**: mobile

**Done when**:

- [ ] C35. Consulta a cada cinco segundos, pausa fora de foco, drena páginas após retorno e deduplica.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): sincronizar novidades no mobile`

### T40: Construir tela de novidades

**What**: Construir tela de novidades.
**Where**: `mobile/src/screens/NovidadesScreen.tsx`
**Depends on**: T7, T18, T39
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: KAF-01
**Owner**: mobile

**Done when**:

- [ ] C36. Feed abre o detalhe pelo ID, com vazio, erro e tentativa de leitura.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): construir tela de novidades`

### T41: Construir aviso no primeiro plano

**What**: Construir aviso no primeiro plano.
**Where**: `mobile/src/components/MovieNotice.tsx`
**Depends on**: T39, T40
**Reuses**: fluxos e contratos em frontend/src e no Design.
**Requirement**: KAF-01, UX-01
**Owner**: mobile

**Done when**:

- [ ] C34. Evento após carga inicial gera aviso acessível em até 15 segundos saudáveis.
- [ ] Gate `Run mobile` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: unit
**Gate**: mobile
**Commit**: `feat(mobile): construir aviso no primeiro plano`

### T42: Registrar roteiro de avaliação Kafka

**What**: Registrar roteiro de avaliação Kafka.
**Where**: `mobile/docs/demo-kafka.md`
**Depends on**: T28, T35, T36, T37, T40, T41
**Reuses**: tutorial e fluxo web de referência.
**Requirement**: KAF-01
**Owner**: integração/mobile

**Done when**:

- [ ] No Android físico, correlacionar o eventId da web até a tela. Medir a entrega saudável em até 15 s e registrar replay, queda e retomada. Parar o consumidor antes de novo cadastro para demonstrar que a notificação só surge após consumo.
- [ ] Gate `roteiro no Android com Expo Go` passa com ao menos um caso da entrega e os casos citados acima.

**Tests**: manual
**Gate**: android
**Commit**: `docs(integração): registrar roteiro de avaliação kafka`

## Checks

**C1** - Cadastro válido retorna 201 com USER sem senha (AUTH-01, AC 1)
Proof: run api | ✓ C01 Cadastro válido retorna 201 com USER sem senha

**C2** - Duplicata de e-mail mantém cadastro editável (AUTH-01, AC 2)
Proof: run mobile | ✓ C02 Duplicata de e-mail mantém cadastro editável

**C3** - Login válido abre destino de compra pendente ou catálogo (AUTH-01, AC 3)
Proof: run mobile | ✓ C03 Login válido abre destino de compra pendente ou catálogo

**C4** - 401 de credenciais mantém o formulário de login (AUTH-01, AC 4)
Proof: run mobile | ✓ C04 401 de credenciais mantém o formulário de login

**C5** - Cadastro confirmado inicia a autenticação (AUTH-01, AC 5)
Proof: run mobile | ✓ C05 Cadastro confirmado inicia a autenticação

**C6** - JWT fica no armazenamento seguro (AUTH-02, AC 1)
Proof: run mobile | ✓ C06 JWT fica no armazenamento seguro

**C7** - JWT válido restaura sessão ao reabrir (AUTH-02, AC 2)
Proof: run mobile | ✓ C07 JWT válido restaura sessão ao reabrir

**C8** - 401 protegido remove sessão e abre Login (AUTH-02, AC 3)
Proof: run mobile | ✓ C08 401 protegido remove sessão e abre Login

**C9** - Sair limpa sessão e Voltar bloqueia rotas privadas (AUTH-02, AC 4)
Proof: run mobile | ✓ C09 Sair limpa sessão e Voltar bloqueia rotas privadas

**C10** - Catálogo preserva ordem e mostra nome e cartaz (CAT-01, AC 1)
Proof: run mobile | ✓ C10 Catálogo preserva ordem e mostra nome e cartaz

**C11** - Detalhe mostra horários cronológicos pelo dia do cinema (CAT-01, AC 2)
Proof: run mobile | ✓ C11 Detalhe mostra horários cronológicos pelo dia do cinema

**C12** - Sem sessões futuras mostra mensagem de vazio (CAT-01, AC 3)
Proof: run mobile | ✓ C12 Sem sessões futuras mostra mensagem de vazio

**C13** - Erro de rede permite repetir a leitura (CAT-01, AC 4)
Proof: run mobile | ✓ C13 Erro de rede permite repetir a leitura

**C14** - Mapa habilita apenas poltronas disponíveis na resposta (BUY-01, AC 1)
Proof: run mobile | ✓ C14 Mapa habilita apenas poltronas disponíveis na resposta

**C15** - Tipo por poltrona persiste ao navegar entre etapas (BUY-01, AC 2)
Proof: run mobile | ✓ C15 Tipo por poltrona persiste ao navegar entre etapas

**C16** - Sessão no horário de início rejeita novo pedido com 409 SESSAO_INICIADA (BUY-01, AC 3)
Proof: run api | ✓ C16 Sessão no horário de início rejeita novo pedido com 409 SESSAO_INICIADA

**C17** - Corrida pela mesma poltrona deixa um vencedor e reverte o perdedor (BUY-01, AC 4)
Proof: run api | ✓ C17 Corrida pela mesma poltrona deixa um vencedor e reverte o perdedor

**C18** - 409 de poltrona atualiza mapa e preserva produtos (BUY-01, AC 5)
Proof: run mobile | ✓ C18 409 de poltrona atualiza mapa e preserva produtos

**C19** - Produtos ativos de tipo COMBO são identificados e exibem imagem ou substituto (BUY-02, AC 1)
Proof: run mobile | ✓ C19 Produtos ativos de tipo COMBO são identificados e exibem imagem ou substituto

**C20** - Controles compactos de quantidade alteram ou removem o combo e o resumo reflete a seleção (BUY-02, AC 2)
Proof: run mobile | ✓ C20 Controles compactos de quantidade alteram ou removem o combo e o resumo reflete a seleção

**C21** - Compra persiste combo com quantidade e valores da API (BUY-02, AC 3)
Proof: run api | ✓ C21 Compra persiste combo com quantidade e valores da API

**C22** - Resumo mostra a cotação retornada pela API (BUY-03, AC 1)
Proof: run mobile | ✓ C22 Resumo mostra a cotação retornada pela API

**C23** - Finalização devolve PAGO e total calculado sem gateway (BUY-03, AC 2)
Proof: run api | ✓ C23 Finalização devolve PAGO e total calculado sem gateway

**C24** - Salvar em aberto retorna ABERTO e mantém ocupação (BUY-03, AC 3)
Proof: run api | ✓ C24 Salvar em aberto retorna ABERTO e mantém ocupação

**C25** - Listagem USER contém apenas pedidos do titular (BUY-03, AC 4)
Proof: run api | ✓ C25 Listagem USER contém apenas pedidos do titular

**C26** - Titular paga pedido ABERTO sem liberar ocupação (BUY-03, AC 5)
Proof: run api | ✓ C26 Titular paga pedido ABERTO sem liberar ocupação

**C27** - Cancelar pedido libera ocupação e preserva ingressos (BUY-03, AC 6)
Proof: run api | ✓ C27 Cancelar pedido libera ocupação e preserva ingressos

**C28** - Transição concorrente preserva o vencedor e retorna 409 (BUY-03, AC 7)
Proof: run api | ✓ C28 Transição concorrente preserva o vencedor e retorna 409

**C29** - Timeout de mutação bloqueia reenvio e orienta consulta em Pedidos (BUY-03, AC 8)
Proof: run mobile | ✓ C29 Timeout de mutação bloqueia reenvio e orienta consulta em Pedidos

**C30** - Criação grava filme e evento na mesma transação (KAF-01, AC 1)
Proof: run kafka | ✓ C30 Criação grava filme e evento na mesma transação

**C31** - Broker indisponível preserva pendência e recuperação publica (KAF-01, AC 2)
Proof: run kafka | ✓ C31 Broker indisponível preserva pendência e recuperação publica

**C32** - Consumidor confirma offset após persistir a projeção (KAF-01, AC 3)
Proof: run kafka | ✓ C32 Consumidor confirma offset após persistir a projeção

**C33** - Reentrega de eventId deixa uma única novidade na API (KAF-01, AC 4)
Proof: run kafka | ✓ C33 Reentrega de eventId deixa uma única novidade na API

**C34** - Evento novo gera aviso interno em até 15 segundos em primeiro plano saudável (KAF-01, AC 5)
Proof: run mobile | ✓ C34 Evento novo gera aviso interno em até 15 segundos em primeiro plano saudável

**C35** - Retorno ao app recupera novidades persistidas (KAF-01, AC 6)
Proof: run mobile | ✓ C35 Retorno ao app recupera novidades persistidas

**C36** - Toque na novidade abre o filme pelo ID (KAF-01, AC 7)
Proof: run mobile | ✓ C36 Toque na novidade abre o filme pelo ID

**C37** - Evento inválido é registrado e a partição prossegue (KAF-01, AC 8)
Proof: run kafka | ✓ C37 Evento inválido é registrado e a partição prossegue

**C38** - Paleta Cinéfilos, tipografia e componentes nativos aparecem na comparação com a web (UX-01, AC 1)
Proof: walk - registrar no Android a marca Cinéfilos, fundo branco, vermelho #D71920 e a hierarquia de texto. Vincular os controles nativos à inspeção do código e comparar com a referência web.

**C39** - Em 320 e 414 dp com fonte ampliada, ações ficam acessíveis e o mapa tem rolagem própria (UX-01, AC 2)
Proof: walk - percorrer Ingressos, Produtos e Resumo com 320 e 414 dp e fonte ampliada, verificando acesso às ações e rolagem apenas no mapa amplo.

**C40** - Leitor de tela recebe código e estado da poltrona (UX-01, AC 3)
Proof: run mobile | ✓ C40 Leitor de tela recebe código e estado da poltrona

## Handoff

**Settled mid-build:** nenhum. O contexto registra as quatro decisões do usuário.  
**Dispatched:** T29 infraestrutura e teste de topologia, T30–T34 backend e persistência, T35–T36 backend e transporte, extensão da suíte de integração e revisão independente de T29–T36.  
**Walked:** nenhum. A demonstração Android depende da prova inicial.  
**Gate da fase 1:** concluído em 2026-11-17. Build e 51 testes unitários passaram. As 13 migrations foram aplicadas exclusivamente ao PostgreSQL isolado `cinefilos_kafka_e2e`. Após corrigir o observador de offsets, a execução real passou em 9 de 9 casos, incluindo `transporte Kafka inicial`, C30, C31, C32 e C37.
**Revisão independente:** concluída sem achados acionáveis após o gate 9/9. Foram verificados o tratamento de NUL, isolamento do broker, carregamento de metadados do observador de offsets, migrations aditivas, outbox atômica, ACK/lease/retry e consumidor idempotente. Riscos residuais ficam rastreados para as fases seguintes: feed autenticado e notificações in-app, demonstração Android e ensaio de parada física do broker. Preservar os volumes de teste e a implementação local. Commits e push exigem autorizações específicas.

**Pausa em 2026-11-18:** a pedido do usuário, agentes de implementação e revisão foram interrompidos. Na branch `feat/mobile-app`, os três commits autorizados são `8476ab9` (tutorial em `material/`), `1dbefc0` (`AGENTS.md`) e `e5e697e` (fase 1); não houve push nem novos commits. T1–T7 passaram em typecheck, Jest 12/12, `expo install --check` e export Android. T8–T14 passaram em build, 56 unitários e E2E isolado 12/12; T37 passou em E2E isolado 1/1 com Kafka e PostgreSQL. T15–T27 foram implementados em `mobile/`, mas a validação comportamental final estava em curso. T38–T41 estavam em integração e ainda não têm gate concluído. A revisão backend parcial apontou que `GET /produtos?ativo=false` retorna todos os produtos e que faltam provas HTTP E2E específicas para os filtros T9/T10 (incluindo dia UTC diferente e modo legado); verificar e corrigir antes de concluir essas tarefas. A revisão integrada do mobile e os roteiros Android/Kafka permanecem pendentes. Alterações posteriores à fase 1 estão locais e não commitadas. Kafka e PostgreSQL isolados foram parados com volumes preservados; nenhum processo Node ficou ativo.

**Retomada em 2026-11-19:** T9/T10 receberam correção de `ativo=false` (400) e suíte HTTP dedicada `mobile-catalogo.e2e-spec.ts`, aprovada 2/2 no PostgreSQL isolado; contêiner parado e volume preservado. T15–T27 e T38–T41 têm telas, navegação, cliente e polling implementados em `mobile/`. A revisão integrada identificou e verificou correções de cursores/histórico, drenagem após lista inicial vazia, 5xx ambíguo e troca de sessão sem reconciliação prematura. Mobile passou TypeScript, Jest 10 suítes/20 testes e export Android (874 módulos); backend passou build. `mobile/docs/demo-kafka.md` registra a demonstração, e `mobile/docs/validacao-android.md` registra critérios ainda não observados em aparelho. T28, C38/C39, TalkBack e demonstração visual T42 continuam pendentes de Android com Expo Go; não marcar seus gates como concluídos. Nenhum commit ou push adicional foi feito. O trabalho posterior à fase 1 segue local para revisão do usuário.

**Demonstração física em 2026-11-19:** o mobile passou novamente em TypeScript, Jest 11 suítes/21 testes e export Android (874 módulos). Em Android com Expo Go, o usuário confirmou catálogo carregado pela API LAN, compra concluída com confirmação e pedido em **Meus Pedidos**. O pedido fictício 36 no banco isolado ficou `PAGO`, com um ingresso e dois itens `COMBO`. Um filme fictício foi cadastrado via API; o outbox marcou publicação e o consumidor Kafka gravou a projeção. O usuário confirmou que o aviso interno apareceu e abriu os detalhes do filme. A evidência está em `mobile/docs/validacao-android.md`. A latência de C34 não foi cronometrada, e o retorno ao app de C35, os tamanhos de tela de C39 e o TalkBack de C40 ainda requerem observação física específica; não marcar esses critérios como provados apenas pela demonstração. Metro e backend foram encerrados, e Kafka e PostgreSQL isolados confirmados como `exited`, com volumes preservados. Nenhum commit ou push foi feito.

**Preparação do banco normal em 2026-11-19:** após autorização específica, as migrations `20261117000100_create_filme_outbox`, `20261117000200_create_filme_notificacao` e `20261117000300_create_filme_evento_rejeitado` foram aplicadas ao `DBdev` em `localhost:5432` configurado em `backend/.env`. `prisma migrate status` confirmou as 13 migrations em dia. O Kafka do Compose normal foi iniciado em `127.0.0.1:9092`, com tópico `cinefilos.filmes.v1` de uma partição e volume próprio; `KAFKA_BROKERS` foi acrescentado ao `backend/.env` sem alterar `DATABASE_URL`. Um backend temporário consultou quatro filmes do DBdev, e o grupo consumidor apareceu conectado; o backend foi encerrado após a checagem. Não foram criados filmes, usuários nem pedidos no DBdev por essa validação. O broker normal permaneceu em execução.

**Configuração Expo local em 2026-11-19:** após autorização específica, `mobile/.env.local` foi criado com `EXPO_PUBLIC_API_URL=http://192.168.0.114:3000` para o Android físico. O arquivo é ignorado por `mobile/.gitignore`, o IP LAN foi confirmado no computador e `expo config --type public` carregou `.env.local` com sucesso. O backend precisa estar em execução para o aparelho acessar a API; o endereço deve ser atualizado se o IP LAN mudar. Não houve nova gravação no DBdev nessa checagem.

**Ensaio Android com DBdev em 2026-11-20:** Kafka, backend, Expo e frontend web foram iniciados; a API LAN retornou os quatro filmes presentes antes do ensaio. O usuário confirmou o catálogo no Android, entrou com conta de usuário e cadastrou um filme novo pela interface administrativa web. O backend confirmou publicação no Kafka e projeção do mesmo `eventId` no offset 0; o usuário confirmou aviso interno em até 15 segundos e navegação por toque ao detalhe, fornecendo evidência física para C34 e C36. O tempo foi estimado pelo usuário, sem cronômetro sincronizado. Após fechar e reabrir Expo Go, o usuário confirmou que o filme continuou no feed sem avisos repetidos; o subcaso de evento criado enquanto o app está fechado ainda deve ser observado para fechar C35. C38–C40 e demais verificações visuais continuam pendentes. Evidências em `mobile/docs/demo-kafka.md` e `mobile/docs/validacao-android.md`. Nenhum commit ou push adicional foi feito.

**Ensaio do checkout no DBdev em 2026-11-20:** o usuário cadastrou uma sessão futura no web; `GET /sessoes?disponiveis=true` confirmou uma sessão disponível. No Android, o usuário avançou por sessão, poltrona e combo até o resumo. A finalização de pedido com ingresso e combo permanece comprovada pelo ensaio isolado anterior, sem necessidade de gravar outro pedido no DBdev. As verificações visuais de C38–C40 continuam pendentes.

**Correções após retorno visual em 2026-11-20:** o usuário preferiu o mapa original com rolagem horizontal ao experimento por fileiras expansíveis; `SeatMap` foi restaurado com alvos mínimos de 44 dp. `ProdutosScreen` passou a exibir `imagemUrl` ou substituto e controles compactos `− quantidade +`; o usuário recarregou o Expo Go e aprovou mapa, imagem e controles no Android. A revisão independente encontrou e verificou correções de atualização de sessões ao focar o detalhe, avanço incremental de backlog acima de 100 páginas e reconexão imediata de LAN via `expo-network`. `expo-network@~58.0.5` foi instalado com autorização específica. `expo install --check` e export Android passaram após a instalação; após o ajuste visual final, TypeScript e Jest passaram em 13 suítes/30 testes, e o bundle foi carregado no aparelho pelo Metro. A revisão final não encontrou achados acionáveis. Permanecem a observação de evento novo enquanto o app está fechado, os ensaios em 320/414 dp com fonte ampliada e TalkBack. Nenhum commit ou push adicional foi feito.

