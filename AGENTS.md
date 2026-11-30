# Projeto Cinéfilos

## Contexto
- Projeto dividido em backend (NestJS, TypeScript, Prisma e PostgreSQL) e frontend (React, Vite).
- Backend e frontend são projetos independentes.
- Execute comandos no diretório correspondente.

## Convenções
- Respeite a arquitetura e os padrões existentes.
- No backend, mantenha a organização por módulos e utilize PrismaService para acesso ao banco.
- No frontend, centralize chamadas HTTP em src/api.
- Reutilize componentes e funcionalidades existentes antes de criar novos.

## Agentes e fluxo de desenvolvimento
- `backend-developer` atende backend, APIs, regras de negócio e integrações de servidor.
- `frontend-developer` atende interfaces e funcionalidades web.
- `mobile-developer` atende aplicações React Native e Expo.
- `code-reviewer` realiza revisão de código, testes e critérios de aceitação em modo somente leitura.
- O projeto oferece suporte opcional a Spec-Driven Development (SDD). Quando specs relacionadas à implementação estiverem explicitamente aprovadas, seus contratos e critérios de aceitação têm prioridade dentro do escopo, respeitando as decisões arquiteturais e regras de negócio documentadas.
- Na ausência de specs aprovadas, continue usando o fluxo tradicional de análise, planejamento, aprovação, implementação e revisão; specs formais não são obrigatórias.
- Specs em elaboração, não aprovadas ou de aprovação incerta não autorizam implementação. Esclareça seu estado antes de usá-las como contrato.

## Restrições
- Preserve alterações preexistentes do usuário.
- Não modifique arquivos gerados pelo Prisma manualmente.
- Não exponha dados sensíveis ou credenciais.
- Não execute migrações destrutivas, exclua dados ou crie commits sem autorização.
- Não modifique material/ sem solicitação.

## Validação
- Execute testes e verificações relevantes após alterações, quando possível.
- Evite comandos que alterem arquivos automaticamente sem necessidade.
- Informe o que foi alterado, quais verificações foram executadas e eventuais limitações.

## Contexto do projeto
- Consulte o arquivo MEMORY.md antes de implementar
  funcionalidades ou alterar regras de negócio.
- Preserve as decisões documentadas.
- Se uma solicitação contrariar uma decisão existente,
  informe o conflito antes de implementar.
- Não atualize MEMORY.md automaticamente.
  Sugira atualizações quando decisões forem alteradas.
