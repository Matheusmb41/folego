/* A cópia local do banco (npx supabase start) para os testes. Nada aqui toca o banco de verdade. */
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), vm = require('vm');
const API = 'http://127.0.0.1:54321', CHAVE = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH', SEGREDO = 'super-secret-jwt-token-with-at-least-32-characters-long'; // iguais em toda cópia local
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../vendor/supabase.js'), 'utf8') + ';globalThis.supabase = supabase');

/* O Claude grava por SQL, como o dono do banco: é o que esta função imita */
const sql = q => execFileSync('psql', ['postgresql://postgres:postgres@127.0.0.1:54322/postgres', '-qAtX', '-v', 'ON_ERROR_STOP=1', '-c', q], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const codigoDe = link => link.split('codigo=')[1];
const cliente = (cab = {}) => supabase.createClient(API, CHAVE, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: cab } });
const zerar = () => sql(`delete from auth.users; truncate interno.codigos, public.config, public.treinos, public.corridas, public.recados, public.mudancas, public.semanas, public.dias;`);
const acesso = corpo => fetch(`${API}/functions/v1/codigo`, { method: 'POST', headers: { apikey: CHAVE, 'content-type': 'application/json' }, body: JSON.stringify(corpo) }).then(async r => [r.status, await r.json()]);
module.exports = { API, CHAVE, SEGREDO, sql, codigoDe, cliente, zerar, acesso };
