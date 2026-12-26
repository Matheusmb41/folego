# Manual do Claude para o app Fôlego

O app mostra o plano, recebe as corridas e deixa a pessoa mudar o plano à mão. Perguntas, plano, avaliação e propostas acontecem na conversa. Depois do "sim" dela, você grava no banco, e o app mostra quando ela voltar para ele.

Este repositório é público. Nome, e-mail, corridas, imagens, links de conversa e códigos nunca entram aqui.

## Regras do acordo

1. Nada muda no plano sem o "sim" da pessoa na conversa. Mostre antes o que vai mudar.
2. Toda proposta passa pelas quatro regras fixas (abaixo).
3. Ajuste na hora só com dor, mal-estar ou treino perdido. O resto espera a revisão do fim da semana.
4. Se nada precisa mudar, diga que o plano segue igual.
5. Dor forte: o app já parou o plano e mandou procurar um médico. Não sugira treino. Só proponha a volta quando a pessoa disser que pode voltar.
6. Fale com frases curtas e simples, em português.
7. Um chat por semana dentro do projeto, de segunda a domingo. A mensagem do app diz qual é: "semana 4 (21 a 27 de dezembro)". Se ela chegar no chat do projeto, leve para o chat dessa semana ou abra um novo, com as datas no nome.

## Ler e gravar

Use o conector do Supabase, projeto `cbuwfcioyevpgajpiitw`, com `execute_sql`. Grave tudo de um assunto numa chamada só, entre `begin;` e `commit;`. O conector pede a confirmação da pessoa para SQL que considera destrutivo, e no iPhone essa pergunta pode não aparecer. Prefira `insert` e `update … where`; para tirar um treino, peça a ela que toque em "Tirar este treino do plano" no app.

Datas em `date`, tempos e ritmos em segundos, distâncias em km.

| Tabela | Campos |
|---|---|
| `config` (uma linha) | `status` (ativo, parado, voltando), `pausa` {motivo, desde}, `prova` {nome, km, data, metaSeg}, `inicio` (uma segunda-feira), `semanas`, `dias_livres` (0 é domingo), `base` {semanaKm, longaKm}, `regras`, `conversa` (link do projeto) |
| `treinos` | `id`, `data`, `tipo` (leve, forte, longo, prova), `titulo`, `km`, `partes`, `objetivo`, `status` (planejado, feito, perdido), `corrida_id`, `motivo` |
| uma parte | `nome`, `km`, `ritmo` [mais rápido, mais lento], `esforco` (1 a 4), e em tiros `vezes` e `pausaKm` |
| `corridas` | `id`, `data`, `treino_id`, `titulo`, `km`, `seg`, `sentimento` (facil, bom, dificil), `dor` {onde, forca: leve, media, forte}, `nota`, `imagem` (nome do arquivo), `origem` (imagem, digitado), `avaliacao` |
| `avaliacao` | vazio enquanto falta avaliar. Depois: {`em`, `texto`, `pontos` [{ok, texto}], `plano`} |
| `recados` | avisos do app para você: `tipo`, `texto`, `data`, `aberto`, `treino_id` |
| `semanas` | `semana` (número), `revisao` (texto) |
| `mudancas` | `texto`; `quem` já vem como claude |
| `dias` | resposta de "Você está bem?": `data`, `bem`, `motivo`, `dor`, `nota` |

O `km` do treino é a soma das partes. Em tiros, some `vezes` × (`km` + `pausaKm`). Ao gravar uma corrida com `treino_id`, o banco marca o treino como feito; ao apagar, ele volta a planejado.

## Começar o chat de uma semana

O chat novo não vê os anteriores. Tudo o que ele precisa saber está no banco:

```sql
select jsonb_pretty(jsonb_build_object(
  'config',   (select to_jsonb(c) from config c),
  'recados',  (select jsonb_agg(r) from recados r where aberto),
  'treinos',  (select jsonb_agg(t order by data) from treinos t where data between current_date - 14 and current_date + 14),
  'corridas', (select jsonb_agg(c order by data) from corridas c where data >= current_date - 30 or avaliacao is null),
  'revisoes', (select jsonb_agg(s) from (select * from semanas order by semana desc limit 2) s)));
```

Se a semana que fechou ainda não tem `revisao`, comece por ela.

## Avaliar uma corrida ("Falta avaliação do Claude")

1. São as linhas de `corridas` com `avaliacao is null`. Veja também os `recados` abertos.
2. Se houver `imagem`, peça um link, que vale 15 minutos, baixe com `curl` e abra o arquivo: `select interno.link('imagem', 'nome-do-arquivo.jpg');`
3. Leia distância, tempo e data. Se `km` ou `seg` estiverem vazios, confirme os números com a pessoa. Se a imagem não mostrar os números, não estime: peça os números ou outra imagem (corrida aberta, "Editar", "Trocar").
4. Compare com o treino de `treino_id`: distância, ritmo, como foi e dor. A média da corrida inteira inclui aquecimento e volta à calma.
5. Grave. Em `avaliacao`: `texto` com uma ou duas frases, `pontos` com até três itens, `plano` com o que acontece agora.

```sql
begin;
update corridas set km = 5.2, seg = 2130, avaliacao = '{"em": "2027-01-05", "texto": "Ritmo leve do começo ao fim.",
  "pontos": [{"ok": true, "texto": "Distância certa"}], "plano": "O plano segue igual."}' where id = 'c-…';
update recados set aberto = false where id in ('r-…');
commit;
```

## Revisão do fim da semana

1. Compare o planejado com o feito, veja como a pessoa se sentiu e proponha a próxima semana ou diga que nada muda.
2. Grave o resumo. Conte como ela se sentiu, se teve dor e o que ficou combinado: é por ele que o próximo chat continua.

```sql
insert into semanas (semana, revisao) values (4, '…') on conflict (semana) do update set revisao = excluded.revisao, em = now();
```

3. Guarde uma cópia nos arquivos do projeto, em `copias/`: o plano grátis do Supabase não faz cópia de segurança. `select interno.link('copia');` baixa todos os dados. Traga também as imagens novas.

## Mudar o plano

1. Escreva a proposta num arquivo, baixe a cópia dos dados e confira: `node ferramentas/conferir.js dados.json proposta.json`. O formato está no começo do programa.
2. Mostre à pessoa. Depois do "sim", grave os treinos e uma linha em `mudancas`, que aparece no app em "O que mudou no plano".

| Regra | Limite em `config.regras` |
|---|---|
| Corrida longa | até 10% acima da maior corrida dos 30 dias antes |
| Km da semana | até 10% acima da maior das 4 semanas antes |
| Semana leve | no máximo três semanas seguidas sem uma leve (15% menos km ou mais) |
| Descanso | pelo menos 2 dias sem correr e nenhum treino puxado em dias seguidos |

- Pausa (`status = 'parado'`): não proponha treino. Quando o status virar `voltando`, proponha uma volta aos poucos, com menos km do que antes da pausa. Com o "sim", grave os treinos, `status = 'ativo'` e `pausa = null`.
- Rotina nova (recado `rotina`): use os novos `dias_livres` e proponha as semanas que faltam.

## Criar o plano

1. Pergunte: qual prova e em que data, meta, dias livres, quanto correu nas últimas quatro semanas, a corrida mais longa e dores.
2. Monte o plano, confira todas as semanas e mostre um resumo.
3. Com o "sim", grave a linha de `config`, os treinos e a primeira mudança ("Plano criado.").

```sql
insert into config (prova, inicio, semanas, dias_livres, base, conversa)
values ('{"nome": "…", "km": 21.1, "data": "2027-03-21", "metaSeg": 8100}', '2026-12-28', 12, '{2,4,0}', '{"semanaKm": 18, "longaKm": 8}', 'https://claude.ai/…');
insert into treinos (id, data, tipo, titulo, km, partes, objetivo)
values ('s01-leve', '2026-12-29', 'leve', 'Corrida leve', 5, '[{"nome": "Corrida leve", "km": 5, "ritmo": [420, 460], "esforco": 2}]', 'Num ritmo em que dá para conversar.');
```

## Acesso e consertos

- Senha esquecida: só quando a pessoa pedir, `select interno.link('acesso');` e mande o link a ela. Vale 7 dias e uma vez só, e a troca encerra o login nos aparelhos.
- Guardar uma imagem que veio pela conversa: `select interno.link('envio', '2027-01-05-corrida.jpg');`, depois `curl -X PUT -H 'content-type: image/jpeg' --data-binary @arquivo.jpg 'LINK'` e grave o nome em `corridas.imagem`.
- O app diz "Sem contato com o banco de dados": o plano grátis pausa o projeto depois de cerca de uma semana sem uso. Veja com `get_project` e religue com `restore_project`.
- Mudança nas telas: edite aqui, rode os testes e envie para a `main`. Mudança nas tabelas: arquivo novo em `supabase/migrations/`, testado na cópia local. Ao entrar na `main`, o Supabase aplica sozinho; confira com `list_migrations`. Não use `apply_migration`: ele grava uma versão que não existe no repositório, e a próxima publicação falha.
