# Fôlego

App pessoal de corrida. Mostra o treino do dia e o plano, recebe as corridas com a imagem do Strava e acompanha a evolução. O app monta o plano a partir da meta, o Claude avalia as corridas e propõe mudanças ali dentro, e nada muda no plano sem o sim do dono.

**Isto é uma vitrine.** O app de verdade roda dentro do Claude e só abre na conta do dono. Aqui os dados são inventados, e o que você mudar some quando a página recarrega.

- Vitrine: https://matheusmb41.github.io/folego/

## Como funciona

| Parte | Onde fica |
|---|---|
| Telas | `index.html`, `estilo.css`, `telas.js` |
| Leitura e gravação | `dados.js`: no Claude, o banco do artefato; aqui, os dados inventados de `exemplo/` |
| Regras de segurança do plano | `regras.js` |
| Montar o plano: do zero, para outra meta e depois de uma pausa | `montar.js` |
| Propostas de mudança e rotina nova | `plano.js` |
| Pedido ao Claude dentro do app, e a leitura da resposta | `ia.js` |
| Cópia dos dados numa página que abre sozinha | `copia.js` |
| Programas que o Claude usa: conferir o plano, copiar e repor os dados, atualizar o widget | `ferramentas/` |
| Instruções para o Claude | `docs/manual-do-claude.md` |

O app e a vitrine usam os mesmos arquivos. São páginas simples, sem etapa de montagem. O que entra na `main` vai para a vitrine sozinho, pelo GitHub Pages, em cerca de dois minutos.

## Testar

Precisa de Node e do Chrome.

```
npm install
npm test
```

| Teste | O que confere |
|---|---|
| `testes/plano.js` | as contas que montam o plano, trocam os dias e voltam de uma pausa, em centenas de situações |
| `testes/telas.js` | as telas, com os dados inventados |
| `testes/app.js` | o app dentro de um Claude de mentira: gravar, enviar imagem, pedir ao Claude em segundo plano, ficar sem internet |
| `testes/vitrine.js` | que a vitrine avisa que é inventada, não guarda nada e não fala com nenhum outro site. Com `SITE=https://…` testa a que está no ar |

## Licenças de terceiros

A fonte [Barlow](https://github.com/jpt/barlow) (OFL) está em `fontes/`, com a licença ao lado.
