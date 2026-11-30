# Validação Android em andamento

O bundle Android exportou com Expo SDK 58, e TypeScript e Jest passaram. Em 2026-11-19, o usuário abriu o aplicativo em um Android com Expo Go pelo endereço LAN `exp://192.168.0.114:8081`. Após ativar o backend isolado em `192.168.0.114:3000`, confirmou que o catálogo carregou, avançou até o resumo da compra, concluiu o pedido e viu a confirmação e o registro em **Meus Pedidos**. A consulta ao banco isolado mostrou o pedido fictício 36 com status `PAGO`, um ingresso e dois itens do tipo `COMBO`. Isso valida a conexão do aparelho com Metro e API e o percurso básico da compra; não comprova, por si só, os critérios visuais ou de acessibilidade.

Na mesma demonstração, o filme fictício de id 25 foi cadastrado via API de administrador no banco isolado. A consulta ao banco confirmou publicação no outbox e projeção pelo consumidor Kafka (`publicadoEm` preenchido e um registro em `FilmeNotificacao`). O usuário confirmou que o aviso surgiu no Android e que o toque abriu os detalhes do filme. Assim, o fluxo de notificação dentro do aplicativo foi observado de ponta a ponta em um aparelho físico. Não foi medida a latência nem testada a reconexão do aparelho nessa sessão.

Em 2026-11-20, o usuário repetiu a demonstração com o backend ligado ao `DBdev` e cadastrou um filme novo pela interface web administrativa. O backend registrou ACK no Kafka e projeção do mesmo evento; o usuário observou o aviso no Android em até 15 segundos e abriu o detalhe pelo toque. Isso fornece evidência física para C34 e C36 no banco de desenvolvimento normal, com tempo aproximado informado pelo usuário. Após fechar e reabrir o Expo Go, o mesmo filme continuou em **Novidades** sem repetir avisos. Essa observação cobre a persistência do feed, mas não prova o subcaso de um evento ocorrido enquanto o app estava fechado, ainda pendente para C35.

No mesmo ensaio, o usuário cadastrou uma sessão futura pelo web e confirmou que avançou no Android por seleção de sessão, poltrona e combo até o resumo da compra. A API confirmou uma sessão futura disponível no `DBdev`. O pedido não precisou ser finalizado para esse ensaio; a finalização com ingresso e combo já havia sido observada no banco isolado em 2026-11-19. A legibilidade em tamanhos de tela específicos, fonte ampliada e TalkBack ainda precisa de avaliação própria.

O teste físico identificou que a alternativa de mapa por fileiras expansíveis era menos confortável que o mapa original. O mapa horizontal com todas as fileiras visíveis foi restaurado; o alvo mínimo das poltronas passou a 44 dp. A tela de produtos passou a mostrar a imagem cadastrada do combo e controles compactos `− quantidade +`, com substituto visual para imagens ausentes ou falhas. Após recarregar o Expo Go, o usuário confirmou que o mapa voltou ao formato preferido e que os controles e a imagem do combo ficaram bons. Essa aprovação qualitativa ocorreu em um aparelho; não substitui os ensaios em 320/414 dp, fonte ampliada e TalkBack.

Os critérios visuais e de TalkBack abaixo **não foram executados**; preencher esta folha durante a demonstração, sem atribuir aprovação antecipada.

| Verificação | 320 dp | 414 dp | Evidência |
| --- | --- | --- | --- |
| Catálogo, detalhe e sessões sem corte ou sobreposição | Pendente | Pendente | Captura |
| Mapa de poltronas com rolagem e alvo de toque | Pendente | Pendente | Captura e toque |
| Produtos, resumo, confirmação e pedidos legíveis | Pendente | Pendente | Captura |
| Escala de fonte ampliada sem ocultar ações | Pendente | Pendente | Captura |
| TalkBack anuncia código e disponibilidade da poltrona | Pendente | Pendente | Gravação ou roteiro observado |
| Aviso interno de filme novo não bloqueia a compra | Pendente | Pendente | Captura e tempo |

Registre o aparelho, versão Android, versão Expo Go, escala de fonte e a origem da API usada. Compare paleta, marca e hierarquia com o frontend web do repositório. Se uma verificação falhar, anote tela, tamanho, passos de reprodução e correção antes de marcar C38, C39 ou C40 como concluídos.
