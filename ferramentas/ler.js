/* Lê os dados do app para os programas desta pasta. Cada argumento é nome=arquivo:
     app, treinos, corridas, recados, mudancas, semanas, dias   o arquivo que db_list grava com as_file: true
     copia                                                      uma cópia pronta, folego-AAAA-MM-DD.html
   O que sobrar (proposta, imagens, saida) fica em args. */
const fs = require('fs');
const COLECOES = ['treinos', 'corridas', 'recados', 'mudancas', 'semanas', 'dias'];
const args = Object.fromEntries(process.argv.slice(2).map(a => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]));
const documentos = f => f ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).map(({ id, data }) => ({ id, ...data })) : [];
function lerDados() {
  if (args.copia) return JSON.parse(/<script type="application\/json" id="dados">(.*)<\/script>/.exec(fs.readFileSync(args.copia, 'utf8'))[1]);
  const { id, ...config } = documentos(args.app).find(d => d.id === 'config') || {};
  return { config: id ? config : null, ...Object.fromEntries(COLECOES.map(c => [c, documentos(args[c])])) };
}
/* o nome do arquivo de uma imagem na pasta da cópia: o dia da corrida e o começo do id */
const nomeImagem = k => `${k.data}-${k.imagem.slice(0, 8)}.jpg`;
module.exports = { args, COLECOES, lerDados, nomeImagem };
