# Demonstração da mensageria de novos filmes

Roteiro para avaliação acadêmica. A aplicação mostra avisos **dentro do app** enquanto está aberta; Kafka não se conecta ao celular. O backend grava filme e outbox na mesma transação, publica no tópico `cinefilos.filmes.v1` e projeta novidades após consumir o evento. O app lê `GET /notificacoes/filmes` com JWT.

## Preparação

1. Use um PostgreSQL de desenvolvimento com as migrations aditivas Kafka já aplicadas. Confira o destino de `DATABASE_URL` antes de executar qualquer migration. Não use banco de produção.
2. Na raiz, execute `docker --context desktop-linux compose -f infra/compose.kafka.yml up -d`. O serviço `kafka-init` cria explicitamente o tópico de uma partição. Abra o Kafbat UI em `http://localhost:8088`; o painel é local e somente leitura. Preserve o volume entre reinícios.
3. Configure `KAFKA_BROKERS=127.0.0.1:9092` no processo NestJS quando o backend roda no host. Inicie o backend na porta configurada e verifique os logs do relé e consumidor.
4. Em `mobile/`, configure `EXPO_PUBLIC_API_URL` com a origem do backend alcançável pelo Android. Emulador Android usa `http://10.0.2.2:3000`; dispositivo físico usa o IP LAN do computador. Inicie o Expo e abra no Expo Go compatível com SDK 58.
5. Entre no app com uma conta `USER`. Abra a aba Novidades e registre o último item visível antes da demonstração.

## Sequência observável

1. Cadastre um filme novo pela interface administrativa web. Uma edição de filme existente não deve gerar evento.
2. No painel, abra `cinefilos` → Topics → `cinefilos.filmes.v1` → Messages. Confira a nova mensagem com `eventId`, título e offset; nos logs do backend, confira o ACK do relé. Não publique diretamente no app.
3. Em Consumer Groups → `cinefilos-notificacoes-v1`, confira que o lag volta a zero. Confira também que o consumidor projetou o mesmo `eventId` antes de confirmar o offset Kafka. Lag zero, por si só, não comprova que o Android exibiu o aviso.
4. Com o app em primeiro plano e autenticado, aguarde a leitura incremental de até cinco segundos em condições saudáveis. O novo filme deve aparecer uma vez na aba Novidades e produzir um aviso interno acessível. Toque no aviso para abrir o detalhe.
5. Feche ou desconecte o app, cadastre outro filme e reabra. O histórico deve recuperar o item sem gerar uma sequência de avisos antigos.
6. Reentregue uma mensagem de teste com o mesmo `eventId` apenas no ambiente isolado. O feed deve continuar com uma única entrada.

## Falhas e evidências

- Broker indisponível: o cadastro HTTP continua, o evento fica pendente na outbox e o relé tenta novamente. Ao recuperar o broker, o mesmo evento é publicado e projetado.
- Banco indisponível ao consumidor: o offset não é confirmado antes da gravação. Após reconexão, o consumidor retoma e a unicidade por `eventId` evita duplicação visível.
- Mensagem inválida: a rejeição é persistida por tópico, partição e offset; mensagens seguintes continuam.
- Prova automatizada da fase 1: `backend/test/notificacoes-kafka.e2e-spec.ts` passou 9/9 com Kafka e PostgreSQL isolados. Feed autenticado e replay real: `backend/test/notificacoes-feed.e2e-spec.ts` passou 1/1 no mesmo ambiente isolado.

Registre na avaliação os horários do cadastro, ACK, projeção e aviso, além de uma captura do Android. Os testes de broker e banco isolados não substituem a demonstração visual no Expo Go.

## Execução observada em 2026-11-19

No ambiente isolado já migrado, com Expo Go em um Android físico e API NestJS acessível pela LAN, um filme fictício de id 25 foi cadastrado pela API administrativa. O outbox marcou publicação e o consumidor gravou uma única projeção em `FilmeNotificacao`; os logs do backend registraram ACK no offset 43 e confirmação da projeção. O usuário confirmou que o aviso interno apareceu no aparelho e que o toque abriu os detalhes do filme. A latência até a apresentação no Android não foi cronometrada. A recuperação após fechar o app e a reentrega duplicada foram cobertas em testes, mas não repetidas no aparelho nessa sessão. Backend, Metro e contêineres de Kafka e PostgreSQL foram parados ao final, com volumes preservados.

## Ensaio no DBdev em 2026-11-20

Com o backend ligado ao `DBdev`, Kafka do projeto em `127.0.0.1:9092`, frontend web e Expo Go no Android, o usuário cadastrou um filme novo pela página administrativa. O backend registrou a publicação no tópico `cinefilos.filmes.v1` e a projeção do mesmo `eventId` no offset 0; as idades registradas foram 970 ms no ACK do produtor e 1616 ms na projeção. O usuário confirmou que o aviso apareceu no Android em até 15 segundos e que o toque abriu os detalhes do filme. Esse tempo no aparelho foi estimado pelo usuário, sem cronômetro sincronizado com os logs. Após fechar e reabrir o Expo Go, o filme continuou em **Novidades** sem avisos repetidos. O caso de cadastrar um evento novo enquanto o app está fechado ainda não foi observado no aparelho.
