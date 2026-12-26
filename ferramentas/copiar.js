/* Monta a cópia dos dados: uma página que abre em qualquer navegador, com os dados completos dentro dela.
   node ferramentas/copiar.js app=… treinos=… corridas=… recados=… mudancas=… semanas=… dias=… saida=PASTA     (arquivos de db_list; veja ler.js)
   Grava PASTA/folego-AAAA-MM-DD.html, que usa as imagens de PASTA/imagens/, e diz quais ainda faltam baixar com read_asset. */
const fs = require('fs'), path = require('path');
const { iso, fmtKm, somaKm } = require('../regras.js'), { paginaCopia } = require('../copia.js');
const { args, COLECOES, lerDados, nomeImagem } = require('./ler.js');
const dados = lerDados(), dia = iso(new Date()), comImagem = dados.corridas.filter(k => k.imagem), pasta = path.join(args.saida, 'imagens');
if (!args.copia) for (const c of ['app', ...COLECOES]) if (!args[c]) throw new Error(`Falta ${c}=arquivo. Uma coleção vazia também precisa do arquivo dela.`);

fs.mkdirSync(pasta, { recursive: true });
const arquivo = path.join(args.saida, `folego-${dia}.html`), falta = comImagem.filter(k => !fs.existsSync(path.join(pasta, nomeImagem(k))));
fs.writeFileSync(arquivo, paginaCopia(dados, Object.fromEntries(comImagem.map(k => [k.imagem, `imagens/${nomeImagem(k)}`])), dia));
console.log(`${arquivo}\n${dados.treinos.length} treinos (${fmtKm(somaKm(dados.treinos))} km), ${dados.corridas.length} corridas (${fmtKm(somaKm(dados.corridas), 2)} km), ${comImagem.length} imagens, ${COLECOES.slice(2).map(c => `${c} ${dados[c].length}`).join(', ')}`);
for (const k of falta) console.log(`Falta a imagem ${k.imagem}: gravar como imagens/${nomeImagem(k)}`);
process.exit(falta.length ? 1 : 0);
