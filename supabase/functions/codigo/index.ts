// O que um código curto abre, sem login. O Claude gera o código no banco, com interno.link(...):
//   POST {codigo, email, senha}  cria a única conta do app ou troca a senha dela. O código vale uma vez.
//   GET  ?codigo=                entrega uma imagem ou a cópia dos dados. O código vale 15 minutos.
//   PUT  ?codigo=                recebe uma imagem e guarda. O código vale 15 minutos.
const url = Deno.env.get('SUPABASE_URL')!;
const chave: string = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'apikey, authorization, content-type, x-client-info' };

const quem = { apikey: chave, ...(chave.startsWith('sb_') ? {} : { authorization: `Bearer ${chave}` }) };
const api = (method: string, caminho: string, corpo?: unknown) =>
  fetch(url + caminho, { method, headers: { ...quem, 'content-type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined });
async function rpc(nome: string, corpo: unknown = {}) {
  const r = await api('POST', `/rest/v1/rpc/${nome}`, corpo);
  if (!r.ok) throw new Error(`${nome}: ${r.status} ${await r.text()}`);
  return r.json();
}
const responder = (status: number, erro?: string) => Response.json(erro ? { erro } : { ok: true }, { status, headers: cors });

async function acesso(req: Request) {
  const { codigo, email, senha } = await req.json().catch(() => ({}));
  if (![codigo, email, senha].every((x) => typeof x === 'string' && x)) return responder(400, 'faltam_dados');
  const [{ vale, conta }] = await rpc('abrir_acesso', { codigo });
  if (!vale) return responder(403, 'codigo');
  if (senha.length < 8) return responder(400, 'weak_password');

  const r = await api(conta ? 'PUT' : 'POST', `/auth/v1/admin/users${conta ? `/${conta}` : ''}`, { email: email.trim(), password: senha, email_confirm: true });
  const usuario = await r.json();
  if (!r.ok) return responder(400, usuario.error_code ?? 'conta');
  if (await rpc('fechar_acesso', { codigo, conta: usuario.id })) return responder(200);
  if (!conta) await api('DELETE', `/auth/v1/admin/users/${usuario.id}`); // o mesmo código chegou duas vezes ao mesmo tempo
  return responder(403, 'codigo');
}

async function baixar(codigo: string) {
  const [pedido] = await rpc('ler_codigo', { codigo });
  if (!pedido || pedido.uso === 'envio') return new Response('Este link venceu.', { status: 403 });
  if (pedido.uso === 'copia') return Response.json(await rpc('dados'), { headers: { 'cache-control': 'no-store' } });
  const r = await api('GET', `/storage/v1/object/imagens/${pedido.caminho}`);
  if (!r.ok) return new Response('Imagem não encontrada.', { status: 404 });
  return new Response(r.body, { headers: { 'content-type': r.headers.get('content-type') ?? 'image/jpeg', 'cache-control': 'no-store' } });
}

async function enviar(codigo: string, req: Request) {
  const [pedido] = await rpc('ler_codigo', { codigo });
  if (pedido?.uso !== 'envio') return responder(403, 'codigo');
  const headers = { ...quem, 'content-type': req.headers.get('content-type') ?? '', 'cache-control': 'max-age=31536000', 'x-upsert': 'true' };
  const r = await fetch(`${url}/storage/v1/object/imagens/${pedido.caminho}`, { method: 'POST', headers, body: await req.arrayBuffer() });
  return r.ok ? responder(200) : responder(400, (await r.json()).message);
}

Deno.serve(async (req) => {
  try {
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method === 'POST') return await acesso(req);
    const codigo = new URL(req.url).searchParams.get('codigo') ?? '';
    return req.method === 'PUT' ? await enviar(codigo, req) : await baixar(codigo);
  } catch (e) {
    console.error(e);
    return responder(500, 'banco');
  }
});
