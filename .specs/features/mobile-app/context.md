# Cinéfilos Mobile Context

**Gathered**: 2026-11-17  
**Spec**: `.specs/features/mobile-app/spec.md`  
**Status**: Draft para revisão integrada

## Feature Boundary

Cliente mobile de um único cinema. Catálogo, sessões, autenticação, checkouts com ingressos e combos e notificação de novos filmes via Kafka. O cadastro administrativo já existe no site.

## Implementation Decisions

### Confirmed in the request

- “Não duplique regras de negócio no aplicativo mobile.” A API centraliza validações, valores, ocupação e estados.
- “A funcionalidade de mensageria com Kafka representa 20% da nota”. A demonstração precisa deixar a passagem pelo broker observável.
- A versão mobile preserva a identidade do site e usa componentes nativos. Expo, família blank, React Navigation e Expo Go são referências do tutorial.
- A revisão ocorre com Specify, Design e Tasks juntos. Aprovação para revisão, futura implementação e commits são decisões distintas.

### Product decisions confirmed on 2026-11-17

| ID | Decisão do usuário | Implicação |
| --- | --- | --- |
| Q1 | “Notificação dentro do app” | Feed persistente, aviso em primeiro plano e recuperação ao retornar. |
| Q2 | “Combos junto do ingresso” | Compra usa o contrato de pedidos com pelo menos um ingresso. |
| Q3 | “Android com Expo Go” | Validação da entrega em Android físico e uso do emulador para verificações repetíveis. |
| Q4 | “Bloquear no horário de início” | Novas compras e reservas são bloqueadas se o relógio da API atingir a hora da sessão. Aplica-se à criação de pedidos. |

### Interface confirmada no Android em 2026-11-20

| ID | Decisão do usuário | Implicação |
| --- | --- | --- |
| Q5 | O mapa original de poltronas, com todas as fileiras visíveis e rolagem horizontal própria, ficou melhor que a alternativa por fileiras expansíveis. | Preservar o mapa original e seus rótulos/estados acessíveis, sem rolagem horizontal da tela inteira. |
| Q6 | Mostrar a imagem cadastrada do combo e usar controles compactos `− quantidade +` no lugar dos dois botões grandes. | Renderizar `imagemUrl` da API com substituto quando faltar ou falhar; manter contador, ação de adicionar/remover e alvo de toque acessível. |

### Agent's Discretion

Escolhas técnicas constam como propostas em [design.md](design.md), sujeitas à revisão pedida. A seleção de provas e comandos futuros está em [tasks.md](tasks.md).

## Specific References

O tutorial mostra controles e telas de exemplo. O frontend do Cinéfilos define a marca e o fluxo de compra a adaptar. A solicitação não forneceu capturas de telas mobile.

## Deferred Ideas

Gateway real, recuperação de senha, política de expiração de pedidos abertos, administração móvel e notificações segmentadas ficam fora desta entrega.

