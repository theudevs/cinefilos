# Cinéfilos Mobile Design

**Spec**: `.specs/features/mobile-app/spec.md`  
**Status**: Approved

## Baseline Findings

| Evidência no commit `7c780ba` | Consequência |
| --- | --- |
| [Sessões](../../../backend/src/sessoes/sessoes.service.ts) listam horários passados por padrão. O [checkout](../../../backend/src/pedidos/pedidos.service.ts) verifica a existência da sessão e a sala da poltrona, sem verificar o início. | A regra confirmada de corte no horário de início exige validação no backend para clientes web e mobile. |
| O [detalhe web](../../../frontend/src/pages/public/FilmeDetalhe.jsx) agrupa por data UTC e exibe a hora local. O filtro `data` da API converte para Date e calcula o dia no fuso do processo. | O modo mobile usa o dia do cinema em todo o fluxo. A consulta legada continua utilizável pelo site. |
| [Produtos](../../../backend/src/produtos/produtos.service.ts) lista inclusive inativos. A [tela web](../../../frontend/src/pages/public/CheckoutProdutos.jsx) filtra os ativos e o serviço de pedidos recusa inativos. | Um filtro opt-in centraliza a visibilidade mobile e preserva a listagem administrativa. |
| O [DTO de pedido](../../../backend/src/pedidos/dto/create-pedido.dto.ts) exige pelo menos um ingresso. O método é opcional no DTO, mas a [web](../../../frontend/src/pages/public/Checkout.jsx) sempre envia a escolha. | O app exige seleção para suas duas ações de finalização e mantém o contrato vigente. Combos são itens de um pedido de ingresso. |
| `GET /pedidos/:id` é restrito a ADMIN. O filtro de `GET /pedidos?filmeId=` está disponível para USER com escopo do próprio comprador, embora MEMORY descreva o filtro ao tratar de ADMIN. | A listagem mobile usa `GET /pedidos` sem filtro. A confirmação usa a resposta da mutação. A política existente permanece aplicável. |
| A [web](../../../frontend/src/contexts/CheckoutContext.jsx) calcula uma estimativa no cliente, e a API recalcula valores na criação. Não há cotação dedicada. | Uma cotação sem efeito colateral é proposta para manter o resumo com total prévio e uma única implementação de cálculo. |
| [Cadastro de filme](../../../backend/src/filmes/filmes.service.ts) grava diretamente com Prisma. O backend não contém Kafka, outbox ou API de novidades. | O evento passa a ser registrado junto da criação. Atualizações, exclusões e consulta de filmes seguem suas rotas atuais. |

## Architecture Overview

React Native com Expo e React Navigation consome REST JSON do NestJS. O app usa dois estados locais. Sessão autenticada pertence ao provedor de autenticação. Rascunho do checkout pertence ao provedor de checkout. API/Prisma/PostgreSQL concentram regras, preços, disponibilidade, transações e persistência. O backend mantém módulos atuais e ganha um módulo de novidades. O app e a API executam como projetos independentes.

~~~mermaid
sequenceDiagram
  actor C as Cliente
  participant M as Mobile
  participant A as API NestJS
  participant D as PostgreSQL
  C->>M: Escolhe sessão, poltronas e combo
  M->>A: GET /sessoes/:id/poltronas + GET /produtos?ativo=true
  A->>D: Consulta ocupações ativas e produtos
  A-->>M: Mapa e catálogo
  M->>A: POST /pedidos/cotacao
  A-->>M: Totais estimados pelo servidor
  C->>M: Finaliza ou salva em aberto
  M->>A: POST /pedidos/finalizar ou POST /pedidos
  A->>D: Validação e transação de criação
  alt Reserva confirmada
    A-->>M: 201 com pedido e valores persistidos
  else Conflito
    A-->>M: 409
    M->>A: Atualiza dados da sessão
  end
~~~

## Code Reuse Analysis

| Origem | Reuso |
| --- | --- |
| `AuthModule`, `UsersModule`, JWT e guards | Contratos de login, cadastro, perfil e autorização. O app nunca escolhe perfil no cadastro. |
| `FilmesModule`, `SessoesModule` e `ProdutosModule` | Catálogo, detalhe, preços publicados, mapa e produtos existentes. API ganha parâmetros opcionais onde indicado. |
| `PedidosModule` e `OcupacaoPoltrona` | Pedido com itens, total persistido, reserva e unicidade transacional, listagem e transições. Cotação reutiliza preparação de itens, validações aplicáveis e cálculo. |
| `frontend/src/api`, `AuthContext`, `CheckoutContext` e telas de compra | Referência de contratos, navegação e experiência. O mobile tem cliente HTTP, componentes e estilos nativos próprios. |
| `frontend/src/App.css`, `index.css`, `Navbar.jsx` | Referência da marca Cinéfilos, fundo branco `#FFFFFF`, vermelho `#D71920`, texto `#1F1F26`, cabeçalho `#121216`. Inter no corpo e Oswald na marca são as famílias declaradas; o carregamento real na web precisa ser conferido antes de fixar a fonte nativa. |

## Integration Points

Rotas relativas à origem da API. Swagger fica em `/api` e expõe a documentação. Os contratos abaixo são sínteses do código e devem ser testados com respostas reais, incluindo campos Decimal serializados. O app não depende da forma interna do cliente Prisma.

| Método e rota existentes | Acesso e uso | Contrato relevante |
| --- | --- | --- |
| `POST /users` | Público, cadastro | `{name,email,password}` → 201 com usuário USER sem senha. Duplicata 409. |
| `POST /auth/login` | Público, login | `{email,password}` → 200 com `{access_token,user}`. Credencial inválida 401. |
| `GET /filmes`, `GET /filmes/:id` | Público | Lista por título, detalhe com ID, título, cartaz, duração, gênero, classificação, sinopse e datas de exibição. |
| `GET /sessoes?filmeId=ID&data=YYYY-MM-DD`, `GET /sessoes/:id` | Público | Lista (ambos filtros legados opcionais) e detalhe com `horarioExibicao`, filme, sala e `valorInteira`/`valorMeia`. |
| `GET /sessoes/:id/poltronas` | Público | `[{id,codigo,salaId,disponivel,...}]`. A disponibilidade vem da ocupação ativa. |
| `GET /produtos` | Público | Lista ordenada por nome com `id,nome,tipo,ativo,imagemUrl,valorUnitario`. Tipos ALIMENTO, BEBIDA, COMBO. |
| `POST /pedidos`, `POST /pedidos/finalizar` | Bearer JWT | Envia `{ingressos:[{sessaoId,poltronaId,tipo}],produtos?:[{produtoId,quantidade}],metodoPagamento}`. Retorna 201 com pedido ABERTO/PAGO, itens e `valorTotal`. O comprador vem do JWT. |
| `GET /pedidos` | Bearer JWT | USER recebe os próprios pedidos, mais recentes primeiro. ADMIN recebe todos. O app apresenta somente a área de cliente. |
| `PATCH /pedidos/:id/pagar`, `DELETE /pedidos/:id` | Bearer JWT, titular ou ADMIN | Resposta com estado persistido. Pagamento usa o método já registrado. 403 alheio, 404 ausente, 409 transição perdida. |
| `POST /filmes` | Bearer JWT e ADMIN, somente usado na web administrativa | Mesmo contrato de cadastro. Ponto de entrada do evento. |

### Proposed API Changes

| Alteração | Contrato e necessidade |
| --- | --- |
| Disponibilidade de sessões | `GET /sessoes?filmeId=ID&disponiveis=true` retorna horários estritamente maiores que o instante da API em ordem cronológica. Nesse modo o servidor acrescenta `diaExibicao` (`YYYY-MM-DD`) no fuso do cinema. Uma sessão futura lotada pode aparecer na programação, com ausência de poltronas selecionáveis no mapa. O app envia apenas `filmeId` e o novo filtro. |
| Guarda de início | Na cotação e na criação de novos pedidos, rejeitar sessão com `horarioExibicao <= now` e responder 409 com `code: "SESSAO_INICIADA"`. Na criação, aplicar o relógio do servidor dentro da transação antes de gravar, usando o mesmo instante para todos os ingressos. O pedido já salvo segue a matriz atual. |
| Produtos vendáveis | `GET /produtos?ativo=true` retorna ativos, preservando a resposta histórica quando o parâmetro é omitido. O DTO interpreta `true` explicitamente. O aplicativo identifica COMBO pelo tipo retornado. |
| Estimativa de pedido | `POST /pedidos/cotacao`, JWT, recebe os mesmos itens da criação sem exigir método. Devolve `{ingressos:[{sessaoId,poltronaId,tipo,valor}],produtos:[{produtoId,quantidade,valorUnitario,subtotal}],valorTotal}`. Valores decimais em string. Lê dados e não reserva nem cria pedido. A criação refaz as validações e o cálculo. Preço no resumo é estimativa e o comprovante usa a resposta persistida. |
| Leitura de novidades | `GET /notificacoes/filmes`, JWT. Retorna itens projetados do Kafka com `eventId,filmeId,titulo,ocorridoEm,cursor`. O cursor opaco é o offset da partição única representado de forma segura como string. A carga inicial devolve os 20 mais recentes por offset decrescente, `maisAntigos` e `ultimoCursor`. `antesDe=CURSOR` busca histórico, e `depoisDe=CURSOR` devolve os próximos 20 em ordem crescente com `temMais` para recuperação sem perda. Marcador inicial vazio permite consultar a partir do começo. Cursores inválidos, ou ambos presentes, devolvem 400. |

Para o modo disponível, a proposta de fuso é `America/Sao_Paulo` em configuração do backend. A API devolve o horário como instante ISO e o dia como data civil. O mobile formata horários no mesmo fuso. Um teste fixa o relógio antes, exatamente no início e depois, incluindo horário cujo dia UTC difere do dia do cinema.

## Components

| Local proposto | Responsabilidade e interface |
| --- | --- |
| `mobile/App.tsx`, `src/navigation/` | Um NavigationContainer, pilha de catálogo e detalhe, rotas Login/Cadastro, checkout protegido e abas Filmes, Pedidos, Novidades e Conta. Solicitação de rota protegida guarda o destino e IDs. |
| `mobile/src/api/` | `request(path, options)`, adaptadores de auth, catálogo, sessões, pedidos e notificações. Normaliza `HttpError` com status, código e mensagem. Converter apenas para exibição quando necessário. |
| `mobile/src/auth/` | `AuthProvider` e `sessionStore` restauram credenciais, expiração e dados mínimos. Expiração vem do JWT e a autorização é decidida pela API. Carregamento inicial precede a montagem das rotas protegidas. |
| `mobile/src/checkout/` | `CheckoutProvider` com reducer testável, contexto persistente durante a pilha e reconciliação do mapa. API executa cotação e mutações. |
| `mobile/src/screens/` | Login, Cadastro, Catálogo, FilmeDetalhe, Ingressos, Produtos, Resumo, Confirmação, Pedidos, Novidades e Conta. Trabalham com estados locais de apresentação e chamam serviços. |
| `mobile/src/components/`, `src/theme/`, `assets/` | Botões, campos, cartaz com substituto, cartões, mapa e indicadores nativos. Tokens de marca e estilos `StyleSheet.create` com Flexbox, áreas seguras e ajuste de fonte. |
| `backend/src/notificacoes/` | Contrato do evento, relé produtor, consumidor, consulta do feed e métricas. Usa PrismaService e cliente Kafka no servidor. |
| `infra/` | Configuração futura de broker para demonstração, com volume persistente, health check e inicialização de tópico explícita. |

Projeto independente em `mobile/`, um manifesto próprio e TypeScript. A opção `blank-typescript` integra a família blank e aparece no tutorial. Comandos de bootstrap, dependências e escolha de SDK correspondente ao Expo Go ficam para implementação. Telas usam `View`, `Text`, `Image`, `Pressable`, `FlatList` e `ScrollView` conforme o tutorial. Os parâmetros de rota são apenas IDs e destinos conhecidos.

### Session and Checkout

- `expo-secure-store` armazena o JWT e a identificação mínima vinculada à sessão. Login com retorno válido popula o contexto. Dados de login e senha ficam somente no formulário em memória. Em logout ou expiração, remover chaves, invalidar requisições antigas e limpar cache e rascunho associados à conta. Um 401 do login recebe mensagem de credenciais, e um 401 de rota protegida dispara a saída uma vez.
- Catálogo e detalhe são públicos. Login após a seleção de sessão retoma o destino quando o ID segue válido. Decodificação de `exp` serve à experiência de sessão. A API valida assinatura, expiração e identidade.
- O rascunho contém `sessaoId`, IDs de poltronas com tipo, produtos com quantidades, método selecionado e estado de envio. É mantido ao voltar entre etapas e ao alternar para segundo plano enquanto o processo vive. Troca de sessão com seleção pede confirmação e inicia outro rascunho. Logout elimina rascunho e estado de conta.
- Poltronas recebem rótulo e estado, com mapa separado da área de ações. O mapa mantém todas as fileiras visíveis e rolagem horizontal própria, preferência confirmada no Android; a tela de checkout não rola horizontalmente. Se não houver poltronas livres, a tela informa a lotação e permite voltar às sessões. Tipos `INTEIRA` e `MEIA` são escolhas por assento. Produtos são opcionais; o card mostra `imagemUrl` da API ou substituto de marca e usa `− quantidade +` com alvos de toque e rótulos acessíveis. A cotação é atualizada ao entrar no resumo após mudança do rascunho.
- O resumo identifica pagamento simulado e lista PIX, crédito, débito e dinheiro. Ações Salvar em aberto e Finalizar ficam desabilitadas durante a mutação. Com 201, limpar rascunho e mostrar identificação, status e total persistido. Em Pedidos, Pagar aparece para ABERTO e Cancelar pede confirmação. Conflito de estado refaz `GET /pedidos`.
- Uma expiração de rede após envio não identifica se houve commit. A ação de recuperação abre `GET /pedidos` e mostra a última lista ao cliente. A API atual não tem chave de idempotência para identificar inequivocamente a tentativa. Não inferir sucesso por semelhança de itens, nem repetir a mutação em segundo plano.
- Endereço via `EXPO_PUBLIC_API_URL`, apenas origem pública. Android emulador usa `http://10.0.2.2:3000` se o backend está no host. Aparelho físico usa IP LAN alcançável do computador e porta 3000, ou uma origem HTTPS aprovada. Backend deve escutar na interface de desenvolvimento. Usar HTTP somente em rede de laboratório e com dados de teste. Fora do laboratório, usar HTTPS. `expo start --tunnel` dá acesso ao Metro. A API precisa de conectividade própria.

### Screen Behavior

| Tela | Ações e estados |
| --- | --- |
| Login / Cadastro | Campos com teclado apropriado e rótulos, erro de validação ou rede junto do formulário, envio único durante carregamento. Cadastro bem-sucedido segue a autenticação automática do site. Se ela falhar, abrir Login com e-mail preenchido. Voltar respeita a pilha pública. |
| Catálogo / Filme | Abrir cartão, escolher dia, tocar em horário. Indicador de carregamento, estados vazio e de erro com tentativa de leitura. Filme sem cartaz usa substituto. Filme removido informa indisponibilidade. |
| Ingressos / Produtos / Resumo | Seleção por toque, avanço e retorno preservam rascunho. Mapa amplo pode rolar dentro de sua própria área. Produtos vazios permitem seguir. Resumo sem cotação vigente informa indisponibilidade e permite recalcular. |
| Confirmação / Pedidos | A confirmação abre Pedidos. A listagem exibe vazio, carregamento ou erro, com recarga. Áreas protegidas passam pelo login com sessão ausente ou expirada. |
| Novidades / Conta | Novidade abre detalhe pelo ID. Lista vazia convida a voltar ao catálogo. Falha preserva a última lista da sessão, com opção de tentar de novo. Em Conta, Sair remove acesso às áreas protegidas. |

## Data Models

| Modelo | Campos e invariantes |
| --- | --- |
| Rascunho local | `sessaoId`, `ingressos[{poltronaId,tipo}]`, `produtos[{produtoId,quantidade}]`, `metodoPagamento`. Valores exibidos vêm da API. Sem persistência de ocupações locais. |
| Outbox de catálogo | `eventId UUID PK`, `filmeId`, `tipo`, `versao`, `payload JSON`, `criadoEm`, `publicadoEm?`, `tentativas`, `proximaTentativaEm`, `leaseAte?`, `leaseId?`. Índice de pendências. Sem deleção em cascata por filme. |
| Projeção de novidade | `eventId UUID PK`, `filmeId`, `titulo`, `ocorridoEm`, `projetadoEm`, `offset BigInt UNIQUE`. Registro histórico pode existir se o filme for removido. O detalhe trata 404. |
| Rejeição de evento | `topico`, `particao`, `offset`, `motivo`, `recebidoEm`. Chave composta evita rejeição duplicada. Payload bruto fica fora do log e do feed. |

## Kafka Delivery

~~~mermaid
flowchart LR
  W[Admin cadastra filme na web] --> F[FilmesService.create]
  F --> O[(PostgreSQL: filme e outbox)]
  O --> R[Relé produtor]
  R --> K[Kafka: cinefilos.filmes.v1]
  K --> C[Consumidor novidades-v1]
  C --> P[(PostgreSQL: projeção)]
  C --> Q[(PostgreSQL: rejeições)]
  P --> A[GET /notificacoes/filmes]
  A --> M[Android: Novidades e aviso interno]
~~~

**Contrato.** Um cadastro que confirma a transação gera um evento. Edição, exclusão, backfill do catálogo e cadastro revertido não publicam. Tópico `cinefilos.filmes.v1`, uma partição na entrega acadêmica. Chave Kafka `String(filmeId)`, valor JSON UTF-8. IDs positivos, título obrigatório, data ISO UTC e tipo/versão explícitos. Exemplo fictício:

~~~json
{
  "eventId": "9fc0e83f-31b3-4c5a-95ad-c38800448abc",
  "type": "filme.cadastrado",
  "version": 1,
  "occurredAt": "2026-11-17T20:00:00.000Z",
  "data": { "filmeId": 42, "titulo": "Filme de demonstração" }
}
~~~

**Produção.** O módulo de filmes grava filme e outbox numa única transação Prisma. Relé NestJS consulta pendências a cada segundo no ambiente de demonstração e usa lease limitado com token de posse. Só marca publicação depois do ACK do broker (`acks=all`). Se falhar, persiste a próxima tentativa com backoff exponencial limitado a 30 s e jitter. Recolhe leases expirados após reinício. Se cair entre ACK e atualização da outbox, pode repetir a publicação com o mesmo `eventId`. Conexão e falhas do produtor ficam isoladas da resposta HTTP de cadastro.

**Consumo.** Grupo estável `cinefilos-notificacoes-v1`, processamento sequencial na partição e commit manual após transação no banco. Consumidor valida tipo, versão, identificadores e estrutura. Faz inserção idempotente pela chave `eventId`. Uma reentrega confirma o offset sem criar outro item. Evento inválido vai para registro de rejeição idempotente e então tem offset confirmado. Indisponibilidade do banco pausa/reconecta e impede commit prematuro. Processar offsets em ordem torna o cursor de feed recuperável. Mudança para múltiplas partições exigiria redesenhar o cursor; recriação do tópico requer ambiente isolado e reset coordenado da projeção. A semântica do transporte é pelo menos uma vez. A unicidade do efeito vem do banco. [Apache Kafka Design](https://kafka.apache.org/43/design/design/) e [NestJS Kafka](https://docs.nestjs.com/microservices/kafka).

**Entrega mobile.** Em primeiro plano e autenticado, carrega novidades e consulta incrementos a cada 5 s com uma leitura por vez. Ao abrir, voltar ao primeiro plano, entrar na tela ou recuperar rede, tenta imediatamente. O retorno da conexão é observado por `expo-network`, inclusive em LAN sem internet pública. Com falhas repetidas, aplica backoff até 30 s, reiniciado em retorno ao app ou após uma leitura bem-sucedida. Ao reconectar, drena páginas novas em lotes limitados; só avança o cursor após cada lote lido com sucesso e continua do mesmo ponto no ciclo seguinte, evitando bloqueio permanente em históricos extensos. Intercala pelo offset e faz deduplicação visual por `eventId`. Carregamento inicial apresenta histórico sem interromper o usuário com alertas acumulados. Em sessão conectada, evento novo gera aviso interno, acessível e não bloqueante, com ação para o detalhe. Com app fechado, o evento fica no feed e aparece na próxima consulta. Informação de catálogo e novidades são independentes: o aviso só surge após consumo Kafka.

**Alternativas.** SSE com feed persistido atenderia ao mesmo aviso interno e diminuiria o tempo de entrega, mas acrescentaria conexão autenticada de longa duração e recuperação do stream em dispositivos. A proposta usa HTTP incremental e tolerância de 15 s, preservando o Expo Go. Push remoto poderia acordar ou notificar o aparelho fora do app e exigiria development build, tokens e permissões, serviço Expo Push ou integração FCM/APNs, mais tratamento de recibos e tokens inválidos. O canal aprovado é aviso interno. [Expo Notifications](https://docs.expo.dev/versions/latest/sdk/notifications/).

**Infraestrutura.** Proposta de Apache Kafka oficial em Docker Compose com KRaft, um broker, um tópico de uma partição e fator de replicação 1 no laboratório, versão fixada na implementação e volume persistente. A aplicação configura `KAFKA_BROKERS` e o grupo no ambiente do servidor. Listeners anunciados devem ser alcançáveis por quem executa o backend, no host ou na rede do Compose. Broker indisponível não derruba a API HTTP. Expor o broker apenas a clientes de servidor e ambiente de teste. Em infraestrutura compartilhada, usar autenticação, ACLs e TLS administrados fora do app. [Apache Kafka Quickstart](https://kafka.apache.org/quickstart/).

## Error Handling Strategy

| Falha | Ação |
| --- | --- |
| 400 ou 409 no cadastro | Mostrar erros de campos ou duplicidade. Preservar formulário sem repetir envio automaticamente. |
| 401 | Credenciais inválidas em Login. Em requisição protegida, invalidar sessão e abrir Login. |
| 403 ou 404 | Mostrar acesso negado ou recurso indisponível. Para recurso removido, retornar ao catálogo, às sessões ou aos pedidos conforme o contexto. |
| 409 de poltrona | Atualizar mapa, retirar apenas seleções indisponíveis, voltar à etapa de ingressos e manter produtos. |
| 409 `SESSAO_INICIADA` | Encerrar edição da sessão e voltar aos horários com aviso explícito. Não repetir compra automaticamente. |
| 409 de transição | Recarregar lista e exibir o status confirmado. |
| 400 de produto inativo ou 404 de item | Reconsultar sessão, mapa ou produtos conforme o erro. Revisar itens do carrinho antes de nova cotação. |
| Timeout, sem rede ou 5xx | Leitura permite tentar de novo. Mutação com resultado ambíguo orienta conferir Pedidos e suprime retry automático. |
| Broker, consumidor ou projeção indisponível | Outbox retém pendências e grupo retoma offsets. Último feed exibido permanece acessível enquanto a sessão vive. |

## Validation Strategy

- Backend preserva Jest e Supertest atuais. Cobrir retornos dos contratos, fuso e corte temporal, valores de cotação contra pedido, JWT, concorrência em PostgreSQL isolado e transições. Reutilizar o cenário existente de corrida conforme o manifesto de testes.
- Mobile propõe `jest-expo` e React Native Testing Library para chamadas, navegação, armazenamento mockado, timers do feed, checkout e interação. Verificar manualmente Android físico no Expo Go e emulador. Exercitar 320 e 414 dp, fonte ampliada, modo TalkBack e fluxo com teclado. Prova visual de marca compara referência web e captura mobile futura.
- Mensageria usa Kafka e PostgreSQL reais e isolados para prova integrada. Registrar `eventId`, offset, tentativa e idade da pendência sem incluir credenciais. Medir atraso da propagação. Logs correlacionam relé, consumidor e consulta HTTP. Logs e foto da tela servem à demonstração, e os comandos verificáveis ficam em Tasks.
- **Prova técnica inicial (T36).** Antes das etapas de desenvolvimento mobile, acionar o cadastro de um filme em ambiente de teste com Kafka e PostgreSQL reais. Verificar o ACK do relé da outbox e a projeção pelo consumidor a partir do mesmo `eventId`. O caso de integração verifica o transporte antes do feed HTTP e do Android. O roteiro final valida a entrega ao usuário.
- **Roteiro Kafka, 20% da nota.** Abrir app autenticado com feed vazio de teste. Cadastrar filme na web ADMIN. Mostrar ACK e registro no tópico com `eventId` e offset. Mostrar projeção e aviso no Android. Abrir o detalhe pelo aviso. Reentregar o evento pelo teste e comprovar uma só novidade. Depois interromper broker e cadastrar outro filme, conferir outbox pendente, restabelecer broker e verificar recuperação. Fechar e reabrir o app para recuperar a novidade. Mostrar uma mensagem inválida sendo rejeitada e a próxima válida seguindo normalmente.

## Risks & Concerns

| Risco e evidência | Mitigação |
| --- | --- |
| Sessões que começam durante o checkout e agrupamento UTC divergente na web. | Corte na API, teste no limite temporal, dia do cinema devolvido pelo servidor e tratamento distinto de conflito. |
| Preço ou produto pode mudar entre a cotação e o pedido. `PedidosService` hoje consulta valores antes das gravações. | Exibir estimativa identificada, recalcular na API e mostrar o total persistido. Avaliar proteção de preço como decisão futura se a revisão exigir confirmação do valor exato antes da compra. |
| Sem identificador de tentativa em compras, ocorrer timeout depois do commit pode deixar o resultado ambíguo para o cliente. | Trava de submissão, nenhuma repetição automática e consulta da lista autorizada. Idempotência HTTP exigiria contrato novo próprio. |
| Atraso, repetição ou ordem após queda de Kafka. | Outbox, partição única, commit após persistência, unicidade em banco e prova com interrupção e replay. Fator 1 é adequado ao laboratório e depende do volume local para sobreviver ao reinício. |
| Schemas de teste e rede do laboratório podem impedir demonstração. | Preparar DB e broker descartáveis, conferir listeners, portas, SDK, aparelho e API antes da aula. Manter plano de laboratório com emulador e API em origem alcançável. |
| Parte dos testes de serviços atuais só verifica instanciação. | Adicionar testes comportamentais co-localizados e provas por critério durante a futura implementação. |
| Oswald e Inter são referências declaradas no CSS. A origem de fonte usada pela web não foi validada em execução. | Verificar a fonte efetiva e selecionar arquivos licenciados para a marca e o texto antes de fechar a revisão visual. |

## Tech Decisions

| Decisão | Proposta e justificativa |
| --- | --- |
| Expo blank TypeScript e React Navigation | Segue o tutorial com tipos para rotas e contratos. Validação acadêmica no Expo Go em Android. |
| Sessão e estado | SecureStore para credencial, Context/reducer para sessão e checkout. A escala atual dispensa uma biblioteca global adicional. [Expo SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/). |
| Fuso e ambiente | Dia do cinema centralizado na API. URL pública configurada em build/Metro. [Variáveis no Expo](https://docs.expo.dev/guides/environment-variables/) e [rede do Android Emulator](https://developer.android.com/studio/run/emulator-networking-address). |
| KafkaJS como adaptador no NestJS | Proposta de cliente servidor com ACK, ciclo de vida e confirmação manual após projeção. Relé e consumidor como providers com erros isolados da API. |
| Feed consultado e aviso interno | Mantém a demonstração em Expo Go, persistência entre sessões e instrumentação ponta a ponta. |
| Compatibilidade | Filtros opt-in para sessões e produtos. A guarda de vendas de sessão iniciada é mudança de regra compartilhada e deve ser registrada em MEMORY.md após aprovação e implementação futura. |

