# Manual do Claude para o app Fôlego

O app mostra o plano, recebe as corridas e deixa a pessoa mudar o plano à mão. Ela não quer sair dele para conversar: criar o plano, trocar a meta ou os dias, pausar, voltar, avaliar corridas e pedir mudanças acontecem nas telas do app, onde o Claude responde em segundo plano. O chat fica só para o que ela quiser tratar por lá. O que você grava no banco aparece no app na hora.

O app e os dados ficam num artefato do Claude, que só abre na conta da pessoa. O widget do iPhone é outro artefato. Os links estão na memória do projeto. Este repositório é público e serve de cópia do código e de vitrine: nome, e-mail, corridas, imagens, links de conversa, do app e do widget nunca entram aqui.

## Regras do acordo

1. Nada muda no plano sem o "sim" da pessoa, no chat ou no botão do app. Mostre antes o que vai mudar.
2. Toda proposta passa pelas quatro regras fixas (abaixo).
3. Ajuste na hora só com dor, mal-estar ou treino perdido. O resto espera a revisão do fim da semana.
4. Se nada precisa mudar, diga que o plano segue igual.
5. Dor forte: o app já parou o plano e mandou procurar um médico. Não sugira treino. Só proponha a volta quando a pessoa disser que pode voltar.
6. Fale com frases curtas e simples, em português.
7. Não mande a pessoa do app para o chat. Se ela chamar pelo chat, atenda ali: um por semana dentro do projeto, de segunda a domingo, com as datas no nome.

## Ler e gravar

Use as ferramentas de artefatos, com o identificador (`slug`) do app.

- Ler: `db_get` abre um documento, `db_list` lista uma coleção e `db_query` filtra. Peça `limit: 1000`.
- Gravar: `db_write`. `update` troca só os campos enviados, `set` grava o documento inteiro e `delete` apaga. Documento que já existe pede `ifVersion`, a versão que veio na leitura.
- Mande tudo de um assunto numa chamada só: ou grava tudo, ou não grava nada.
- Listas (`partes`, `pontos`, `diasLivres`) vão inteiras. Um objeto num `update` é misturado com o que já estava lá: mande todos os campos dele.
- O `id` é o nome do documento e não se repete dentro dele. Datas em `AAAA-MM-DD`, tempos e ritmos em segundos, distâncias em km.

| Documento | Campos |
|---|---|
| `app/config` | `status` (ativo, parado), `pausa` {motivo, desde, onde} ou null, `prova` {nome, km, data, metaSeg}, `inicio` (uma segunda-feira), `semanas`, `diasLivres` (0 é domingo), `base` {semanaKm, longaKm, de, ate}, `regras`. `base` é o que o corpo já aguentava, e vale da semana `de` à `ate` (sem elas, as quatro primeiras) |
| `treinos/{id}` | `data`, `tipo` (leve, forte, longo, prova), `titulo`, `km`, `partes`, `objetivo`, `status` (planejado, feito, perdido), `corridaId`, `motivo` |
| uma parte | `nome`, `km`, `ritmo` [mais rápido, mais lento], `esforco` (1 a 4), e em tiros `vezes` e `pausaKm` |
| `corridas/{id}` | `data`, `treinoId`, `titulo`, `km`, `seg`, `sentimento` (facil, bom, dificil), `dor` {onde, forca: leve, media, forte} ou null, `nota`, `imagem` (id do arquivo), `origem` (imagem, digitado), `avaliacao`, `criado` |
| `avaliacao` | null enquanto falta avaliar. Depois: {`em`, `texto`, `pontos` [{ok, texto}], `plano`} |
| `recados/{id}` | avisos do app para você: `tipo`, `texto`, `data`, `em`, `aberto`, `treinoId`. Com `tipo: "pedido"`, é uma conversa dentro do app (abaixo) |
| `semanas/{número}` | `revisao` (texto), `em` |
| `mudancas/{id}` | `em` (data e hora ISO), `quem` (claude; voce, a pessoa mudou à mão; app, ela aprovou uma conta do app), `texto` |
| `dias/{data}` | resposta de "Você está bem?": `bem`, `motivo`, `dor`, `nota`, `em` |

O `km` do treino é a soma das partes. Em tiros, some `vezes` × (`km` + `pausaKm`).

Quando a pessoa registra pelo app, ele mesmo marca o treino. Se você gravar uma corrida pela conversa, marque também o treino, na mesma chamada: `status: "feito"` e `corridaId`. Se apagar uma corrida, devolva o treino: `status: "planejado"` e `corridaId: null`.

## Começar o chat de uma semana

O chat novo não vê os anteriores. Tudo o que ele precisa saber está no banco:

1. `app/config`.
2. `recados` com `aberto` igual a true, e os últimos de `tipo: "pedido"`: o que ela já conversou no app.
3. `treinos` de 14 dias antes a 14 dias depois de hoje (`db_query`, com dois filtros em `data`).
4. `corridas` dos últimos 30 dias. As que faltam avaliar têm `avaliacao: null`.
5. `semanas`: a última `revisao` conta o que ficou combinado.
6. `mudancas` com `quem` igual a voce, depois da última do claude: o que a pessoa mudou sozinha no plano. Confira se passa nas regras.

Se a semana que fechou ainda não tem `revisao`, comece por ela.

## A conversa dentro do app

Cada pedido é um documento em `recados`, com `tipo: "pedido"`. O app pergunta ao Claude, salva a avaliação sozinho e mostra a proposta com os botões de sim e não. Se a pessoa fecha o app, o pedido continua na próxima vez que ele abrir.

| Campo | O que é |
|---|---|
| `aberto`, `etapa` | lendo (falta a resposta), gravando, pronto (a pessoa lê ou decide), mudando (ela disse sim) |
| `falas` | [{`de`: voce ou claude, `texto`}], a conversa inteira |
| `resposta` | null, ou {`em`, `nota` (id do documento que vai para `mudancas`), `fala`, `pergunta` {texto, opcoes} ou null, `corridas`, `faltou`, `mudancas`, `resumo`, `revisao` {semana, texto} ou null, `avisos` (ids de `recados` que ela encerra), `minhas`}. Meta, dias ou volta: também `config` (o que muda em `app/config` com o sim), `detalhe` (como o plano fica, em palavras) e `atencao` [{nome, texto}]. `conta: true`: foi conta do app, sem o Claude |
| `mudancas` | [{`id` do treino, `antes`, `depois`}]. `depois` traz só os campos que mudam, e `antes` traz os mesmos campos e também `data`, `km`, `status`, `titulo` e `tipo`. Treino novo: `antes: null`. Treino que sai: `depois: null` |
| `erro`, `aparelho` | por que o Claude não respondeu ali, e onde ela estava. `sem_ia`: naquele aparelho ele não responde |
| `decisao` | sim, nao, lida, sem resposta, parou, refeita ou desfeita |

Um pedido aberto, em `lendo` e com `erro`, pode ser respondido daqui: grave a avaliação nas corridas, acrescente a sua fala em `falas` e grave `resposta`, `etapa: "pronto"` e `erro: ""`. O app mostra na hora, e o sim continua sendo dado lá.

## Avaliar uma corrida ("Falta avaliação do Claude")

1. Se houver `imagem`, abra com `read_asset` e leia distância, tempo e data. Se `km` ou `seg` estiverem vazios, grave os que você leu e diga quais são, para a pessoa corrigir se for o caso. Se a imagem não mostrar os números, não estime: peça os números ou outra imagem (corrida aberta, "Editar", "Trocar").
2. Compare com o treino de `treinoId`: distância, ritmo, como foi e dor. A média da corrida inteira inclui aquecimento e volta à calma.
3. Grave `km`, `seg` e `avaliacao` na corrida: `texto` com uma ou duas frases, `pontos` com até três itens, `plano` com o que acontece agora ("O plano segue igual.").
4. Feche os recados tratados, com `aberto: false`.

## Revisão do fim da semana

1. Compare o planejado com o feito, veja como a pessoa se sentiu e proponha a próxima semana ou diga que nada muda.
2. Grave o resumo em `semanas/{número}`. Conte como ela se sentiu, se teve dor e o que ficou combinado: é por ele que o próximo chat continua.

## Mudar o plano

1. Baixe este repositório. Grave os dados em arquivos (`db_list` com `as_file: true` em `app`, `treinos` e `corridas`) e escreva a proposta em outro. Depois confira:
   `node ferramentas/conferir.js app=… treinos=… corridas=… proposta=proposta.json`
2. Mostre à pessoa. Depois do "sim", grave os treinos e um documento em `mudancas` com `quem: "claude"`. Ele aparece no app em "O que mudou no plano".
3. Atualize o widget do iPhone (abaixo).

| Regra | Limite em `config.regras` |
|---|---|
| Corrida longa | até 10% acima da maior corrida dos 30 dias antes |
| Km da semana | até 10% acima da maior das 4 semanas antes |
| Semana leve | no máximo três semanas seguidas sem uma leve (15% menos km ou mais) |
| Descanso | pelo menos 2 dias sem correr e nenhum treino puxado em dias seguidos |

- Menos km agora baixa o limite das semanas seguintes. No app, `plano.js` encolhe essas semanas sozinho e junta isso à proposta. Então não diga que o resto do plano segue igual: conte quanto as semanas encurtam.
- Uma proposta que a pessoa recusou fica em `recados`, com `decisao: "nao"`. Não repita a mesma, a não ser que ela peça ou que apareça dor.
- Pausa (`status: "parado"`): não proponha treino.
- Outra meta, outros dias ou volta de uma pausa: não monte à mão. São contas do app, que mostra como o plano fica e só muda com o sim: `novaMeta` e `voltar` em `montar.js`, `novaRotina` em `plano.js`. Se a pessoa pedir isso no chat, use as mesmas funções. Elas devolvem `mudancas` e `config`, e `contarMeta` e `contarRotina` escrevem o resumo. Meta e dias novos valem da segunda que vem em diante (ou de hoje, se hoje é segunda). A data que a pessoa escolheu fica, mesmo perto demais: aí a conta avisa e diz qual é a primeira segura.

## Criar o plano

Sem `app/config`, o app abre com "Criar meu plano": pergunta a meta, os dias livres e quanto a pessoa corre hoje, monta e mostra. Se ela preferir o chat:

1. Pergunte o mesmo: distância, tempo e data (se tiver), dias livres, km por semana, a corrida mais longa do último mês e dores.
2. Monte com `planoNovo` e `novaMeta`, de `montar.js`, confira e mostre um resumo.
3. Com o "sim", grave `app/config`, os treinos (`db_write_files`, 50 por vez) e a primeira mudança ("Plano criado.").

## Widget do iPhone

O widget mostra o próximo treino e a semana, com atalhos para registrar a corrida e abrir o plano. Ele não lê o banco do app: leva o plano num arquivo, `data.json`. O app também não consegue atualizar o widget: o que a pessoa registra ou aprova dentro dele só chega ao widget quando o Claude faz isto.

1. Grave `app` e `treinos` em arquivos (`db_list` com `as_file: true`) e baixe o `data.json` que está no ar (`read_file` com `paths`).
2. `node ferramentas/widget.js app=… treinos=… atual=DATA-JSON-NO-AR saida=data.json`. A última linha diz "Igual" (acabou) ou "Mudou".
3. Se mudou, atualize o artefato do widget com `publish_files`, `mode: "patch"`, só com o `data.json`. Gere o arquivo na pasta de trabalho, porque a ferramenta recusa o que está em `/tmp`. O iPhone costuma mostrar em minutos, mas pode levar mais de uma hora.

Para mudar o desenho, siga a skill iphone-widget-builder. O programa dele (`widget.js` e `widget.json`) está no próprio artefato.

## Cópia de segurança

Uma vez por semana, e antes de mexer em muitos dados de uma vez:

1. Grave as sete coleções em arquivos: `app`, `treinos`, `corridas`, `recados`, `mudancas`, `semanas` e `dias` (`db_list` com `as_file: true`). Uma coleção vazia não gera arquivo: crie um vazio para ela.
2. `node ferramentas/copiar.js app=… treinos=… corridas=… recados=… mudancas=… semanas=… dias=… saida=PASTA`, com as `imagens/` das cópias anteriores já dentro de PASTA. Ele diz quais imagens faltam: baixe com `read_asset` (`max_bytes: 4194304`) e rode de novo até não faltar nenhuma.
3. Leve o `folego-AAAA-MM-DD.html` e as imagens novas para as duas pastas de cópia, a do computador da pessoa e a do projeto (os caminhos estão na memória). Nunca apague nem troque uma cópia antiga.

Para voltar atrás ou montar o app de novo: `node ferramentas/repor.js copia=folego-AAAA-MM-DD.html saida=PASTA` separa a cópia em um arquivo por documento. As imagens entram com `upload_asset` e os documentos com `db_write_files`, nos grupos de `lista.json`. Documento que já existe pede `ifVersion`.

## Mudar as telas

O app no Claude e a vitrine usam os mesmos arquivos. Fora do Claude, `dados.js` mostra os dados inventados de `exemplo/`.

1. Mude os arquivos deste repositório e rode `npm test`.
2. Atualize o app no Claude com `publish_files`, `mode: "patch"`, só com o que mudou entre `index.html`, `estilo.css`, os sete `.js` que ele carrega, `icones/icone.svg` e `fontes/`. O banco não muda com isso.
3. Envie para a `main`. A vitrine muda em cerca de dois minutos.
