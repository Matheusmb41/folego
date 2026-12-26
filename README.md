# Fôlego

App pessoal de corrida. Mostra o treino do dia e o plano, recebe as corridas com a imagem do Strava e guarda tudo num banco de dados. O plano, a avaliação das corridas e as mudanças são feitos numa conversa com o Claude, que grava o resultado no mesmo banco.

**O código é público, os dados não.** O plano, as corridas e as imagens ficam no Supabase, e só abrem com o login do dono.

- App: https://matheusmb41.github.io/folego/
- Demonstração com dados inventados: https://matheusmb41.github.io/folego/?exemplo

## Como funciona

| Parte | Onde fica |
|---|---|
| Telas | `index.html`, `estilo.css`, `telas.js` |
| Leitura e gravação | `dados.js`, com o endereço do banco em `config.js` |
| Regras de segurança do plano | `regras.js` |
| Abrir sem sinal | `sw.js` |
| Tabelas e permissões | `supabase/migrations/` |
| Links curtos para criar a senha, ver imagem e baixar a cópia | `supabase/functions/codigo/` |
| Instruções para o Claude | `docs/manual-do-claude.md` |

São páginas simples, sem etapa de montagem. O que entra na `main` vai para o ar sozinho: as telas pelo GitHub Pages, em cerca de um minuto, e o que há em `supabase/` pela integração do Supabase com o GitHub, que aplica as migrações novas e a função.

A chave em `config.js` pode ficar à vista: ela só identifica o projeto. Quem protege os dados são as regras de acesso das tabelas, e `testes/banco.js` confere que sem login nada abre.

## Testar

Precisa de Node, Docker, `psql` e Chrome. Os testes usam uma cópia local do banco, nunca o de verdade.

```
npm install
npm run banco
npm test
```

`node testes/telas.js` roda sem o banco, só com os dados de exemplo.

## Licenças de terceiros

[supabase-js](https://github.com/supabase/supabase-js) (MIT) em `vendor/` e a fonte [Barlow](https://github.com/jpt/barlow) (OFL) em `fontes/`, cada uma com a licença ao lado.
