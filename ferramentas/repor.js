/* Separa uma cópia em um arquivo por documento, para gravar tudo de novo num app vazio com db_write_files (50 por vez).
   node ferramentas/repor.js copia=folego-AAAA-MM-DD.html saida=PASTA
   Grava também PASTA/lista.json, com os grupos já no formato de "files". As imagens entram antes, com upload_asset; se o id mudar, troque em corridas[].imagem. */
const fs = require('fs'), path = require('path');
const { args, COLECOES, lerDados } = require('./ler.js');
const { config, ...dados } = lerDados(), docs = [['app/config', config], ...COLECOES.flatMap(c => dados[c].map(({ id, ...d }) => [`${c}/${id}`, d]))].filter(([, d]) => d);
fs.mkdirSync(args.saida, { recursive: true });
const files = docs.map(([onde, d]) => { const file_path = path.resolve(args.saida, onde.replace('/', '__') + '.json'); fs.writeFileSync(file_path, JSON.stringify(d)); return { op: 'set', path: onde, file_path }; });
const grupos = Array.from({ length: Math.ceil(files.length / 50) }, (_, i) => files.slice(i * 50, i * 50 + 50));
fs.writeFileSync(path.join(args.saida, 'lista.json'), JSON.stringify(grupos, null, 1)); console.log(`${docs.length} documentos em ${grupos.length} grupos.`);
