# Manual do Claude para o app Fôlego

O app mostra o plano, recebe as corridas e deixa a pessoa mudar o plano à mão. Perguntas, plano, avaliação e propostas acontecem na conversa. Depois do "sim" dela, você grava no banco do app, e ele mostra na hora.

O app e os dados ficam num artefato do Claude, que só abre na conta da pessoa. O widget do iPhone é outro artefato. Os links estão na memória do projeto. Este repositório é público e serve de cópia do código e de vitrine: nome, e-mail, corridas, imagens, links de conversa, do app e do widget nunca entram aqui.

## Regras do acordo

1. Nada muda no plano sem o "sim" da pessoa na conversa. Mostre antes o que vai mudar.
2. Toda proposta passa pelas quatro regras fixas (abaixo).
3. Ajuste na hora só com dor, mal-estar ou treino perdido. O resto espera a revisão do fim da semana.
4. Se nada precisa mudar, diga que o plano segue igual.
5. Dor forte: o app já parou o plano e mandou procurar um médico. Não sugira treino. Só proponha a volta quando a pessoa disser que pode voltar.
6. Fale com frases curtas e simples, em português.
7. Um chat por semana dentro do projeto, de segunda a domingo. A mensagem do app diz qual é: "semana 4 (21 a 27 de dezembro)". Se ela chegar no chat do projeto, leve para o chat dessa semana ou abra um novo, com as datas no nome.

## Ler e gravar

Use as ferramentas de artefatos, com o identificador (`slug`) do app.

- Ler: `db_get` abre um documento, `db_list` lista uma coleção e `db_query` filtra. Peça `limit: 1000`.
- Gravar: `db_write`. `update` troca só os campos enviados, `set` grava o documento inteiro e `delete` apaga. Documento que já existe pede `ifVersion`, a versão que veio na leitura.
- Mande tudo de um assunto numa chamada só: ou grava tudo, ou não grava nada.
- Listas (`partes`, `pontos`, `diasLivres`) vão inteiras. Um objeto num `update` é misturado com o que já estava lá: mande todos os campos dele.
- O `id` é o nome do documento e não se repete dentro dele. Datas em `AAAA-MM-DD`, tempos e ritmos em segundos, distâncias em km.

| Documento | Campos |
|---|---|
| `app/config` | `status` (ativo, parado, voltando), `pausa` {motivo, desde, onde} ou null, `prova` {nome, km, data, metaSeg}, `inicio` (uma segunda-feira), `semanas`, `diasLivres` (0 é domingo), `base` {semanaKm, longaKm}, `regras`, `conversa` (link do projeto) |
| `treinos/{id}` | `data`, `tipo` (leve, forte, longo, prova), `titulo`, `km`, `partes`, `objetivo`, `status` (planejado, feito, perdido), `corridaId`, `motivo` |
| uma parte | `nome`, `km`, `ritmo` [mais rápido, mais lento], `esforco` (1 a 4), e em tiros `vezes` e `pausaKm` |
| `corridas/{id}` | `data`, `treinoId`, `titulo`, `km`, `seg`, `sentimento` (facil, bom, dificil), `dor` {onde, forca: leve, media, forte} ou null, `nota`, `imagem` (id do arquivo), `origem` (imagem, digitado), `avaliacao`, `criado` |
| `avaliacao` | null enquanto falta avaliar. Depois: {`em`, `texto`, `pontos` [{ok, texto}], `plano`} |
| `recados/{id}` | avisos do app para você: `tipo`, `texto`, `data`, `em`, `aberto`, `treinoId` |
| `semanas/{número}` | `revisao` (texto), `em` |
| `mudancas/{id}` | `em` (data e hora ISO), `quem` (claude ou voce), `texto` |
| `dias/{data}` | resposta de "Você está bem?": `bem`, `motivo`, `dor`, `nota`, `em` |

O `km` do treino é a soma das partes. Em tiros, some `vezes` × (`km` + `pausaKm`).

Quando a pessoa registra pelo app, ele mesmo marca o treino. Se você gravar uma corrida pela conversa, marque também o treino, na mesma chamada: `status: "feito"` e `corridaId`. Se apagar uma corrida, devolva o treino: `status: "planejado"` e `corridaId: null`.

## Começar o chat de uma semana

O chat novo não vê os anteriores. Tudo o que ele precisa saber está no banco:

1. `app/config`.
2. `recados` com `aberto` igual a true.
3. `treinos` de 14 dias antes a 14 dias depois de hoje (`db_query`, com dois filtros em `data`).
4. `corridas` dos últimos 30 dias. As que faltam avaliar têm `avaliacao: null`.
5. `semanas`: a última `revisao` conta o que ficou combinado.
6. `mudancas` com `quem` igual a voce, depois da última do claude: o que a pessoa mudou sozinha no plano. Confira se passa nas regras.

Se a semana que fechou ainda não tem `revisao`, comece por ela. No computador, a pessoa também pode perguntar ao Claude dentro do app: a avaliação e a mudança que ela aprovou lá já estão gravadas do mesmo jeito.

## Avaliar uma corrida ("Falta avaliação do Claude")

1. Se houver `imagem`, abra com `read_asset` e leia distância, tempo e data. Se `km` ou `seg` estiverem vazios, confirme os números com a pessoa. Se a imagem não mostrar os números, não estime: peça os números ou outra imagem (corrida aberta, "Editar", "Trocar").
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

- Pausa (`status: "parado"`): não proponha treino. Quando o status virar `voltando`, proponha uma volta aos poucos, com menos km do que antes da pausa. Com o "sim", grave os treinos, `status: "ativo"` e `pausa: null`.
- Rotina nova (recado `rotina`): use os novos `diasLivres` e proponha as semanas que faltam.

## Criar o plano

1. Pergunte: qual prova e em que data, meta, dias livres, quanto correu nas últimas quatro semanas, a corrida mais longa e dores.
2. Monte o plano, confira todas as semanas e mostre um resumo.
3. Com o "sim", grave `app/config`, os treinos (`db_write_files`, 50 por vez) e a primeira mudança ("Plano criado.").

## Widget do iPhone

O widget mostra o próximo treino e a semana, com atalhos para registrar a corrida e abrir o plano. Ele não lê o banco do app: leva o plano num arquivo, `data.json`. Depois de mudar treinos, meta ou `status`:

1. Grave `app` e `treinos` em arquivos (`db_list` com `as_file: true`).
2. `node ferramentas/widget.js app=… treinos=… saida=data.json`
3. Atualize o artefato do widget com `publish_files`, `mode: "patch"`, só com o `data.json`. O iPhone costuma mostrar em minutos, mas pode levar mais de uma hora.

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
2. Atualize o app no Claude com `publish_files`, `mode: "patch"`, só com o que mudou entre `index.html`, `estilo.css`, os cinco `.js` que ele carrega, `icones/icone.svg` e `fontes/`. O banco não muda com isso.
3. Envie para a `main`. A vitrine muda em cerca de um minuto.
