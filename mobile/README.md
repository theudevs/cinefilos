# Cinéfilos Mobile

Aplicativo React Native com Expo, criado a partir da estrutura blank TypeScript. O backend NestJS continua sendo a fonte dos dados, preços e regras de compra.

## Desenvolvimento Android

1. Instale as dependências com `npm install` nesta pasta.
2. Configure `EXPO_PUBLIC_API_URL` em `.env.local` com a origem alcançável da API. Para emulador Android com a API na máquina host, use `http://10.0.2.2:3000`. Em aparelho físico, use o IP LAN do computador e a porta da API. Não coloque credenciais nessa variável.
3. Inicie a API no projeto `backend/` e execute `npm start` nesta pasta.
4. Abra no Expo Go compatível com o SDK 58. O túnel do Metro não fornece acesso à API; o aparelho precisa alcançar também a origem configurada.

`npm run typecheck` verifica TypeScript; `npm test` executa Jest. O aplicativo inclui catálogo, cadastro, checkout com ingressos e combos, pedidos e novidades de filmes. A navegação usa sessão JWT, armazenamento seguro e cliente HTTP; as regras e os valores vêm do backend. As verificações físicas ainda pendentes estão em `docs/validacao-android.md`.
