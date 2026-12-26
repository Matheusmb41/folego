-- Fôlego: plano, corridas e imagens de uma pessoa só.
-- O app lê e grava pela API, com login. O Claude lê e grava por SQL, pelo conector do Supabase.
-- Datas em date, tempos e ritmos em segundos, distâncias em km.

/* ---------- nada novo fica aberto na API sem um grant ---------- */
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated, service_role;
alter default privileges for role postgres revoke execute on functions from public;

/* ---------- acesso: uma conta só ---------- */
create schema interno; -- fora da API
grant usage on schema interno to authenticated;

create table interno.acesso (
  unico  boolean primary key default true check (unico),
  uid    uuid not null references auth.users on delete cascade,
  criado timestamptz not null default now()
);
alter table interno.acesso enable row level security;

create function interno.sou_eu() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from interno.acesso where uid = (select auth.uid()))
$$;
grant execute on function interno.sou_eu() to authenticated;

-- Códigos de uso curto: criar ou trocar a senha, baixar ou enviar uma imagem, baixar a cópia dos dados. Só o hash fica guardado.
create table interno.codigos (
  hash    text primary key,
  uso     text not null check (uso in ('acesso', 'imagem', 'envio', 'copia')),
  caminho text check (caminho ~ '^[A-Za-z0-9._-]+$'),
  vence   timestamptz not null,
  em_uso  timestamptz
);
alter table interno.codigos enable row level security;

create function interno.hash(codigo text) returns text
language sql immutable set search_path = '' as $$ select encode(sha256(convert_to(codigo, 'UTF8')), 'hex') $$;

-- Para o Claude: select interno.link('imagem', 'arquivo.jpg'), interno.link('envio', 'arquivo.jpg'), interno.link('copia') ou interno.link('acesso').
create function interno.link(uso text, caminho text default null) returns text
language plpgsql set search_path = '' as $$
declare codigo text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  delete from interno.codigos c where c.vence < now() or (link.uso = 'acesso' and c.uso = 'acesso');
  insert into interno.codigos (hash, uso, caminho, vence)
  values (interno.hash(codigo), uso, caminho, now() + case uso when 'acesso' then interval '7 days' else interval '15 minutes' end);
  return case uso when 'acesso' then 'https://matheusmb41.github.io/folego/#codigo='
    else 'https://cbuwfcioyevpgajpiitw.supabase.co/functions/v1/codigo?codigo=' end || codigo;
end $$;

-- Ninguém cria conta sem um código de acesso em uso, nem quando já existe uma.
create function interno.barrar_conta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from interno.acesso)
    or not exists (select 1 from interno.codigos where uso = 'acesso' and em_uso > now() - interval '1 minute') then
    raise exception 'Este app tem uma conta só.';
  end if;
  return new;
end $$;
create trigger barrar_conta before insert on auth.users for each row execute function interno.barrar_conta();

-- As três abaixo só respondem à função "codigo", que usa a chave secreta.
create function public.abrir_acesso(codigo text) returns table (vale boolean, conta uuid)
language plpgsql security definer set search_path = '' as $$
begin
  update interno.codigos set em_uso = now() where hash = interno.hash(codigo) and uso = 'acesso' and vence > now();
  return query select found, (select a.uid from interno.acesso a);
end $$;

create function public.fechar_acesso(codigo text, conta uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from interno.codigos where hash = interno.hash(codigo) and uso = 'acesso' and vence > now();
  if not found then return false; end if;
  insert into interno.acesso (uid) values (conta) on conflict (unico) do nothing;
  delete from auth.sessions where user_id = conta; -- senha nova encerra os logins antigos
  return exists (select 1 from interno.acesso where uid = conta);
end $$;

create function public.ler_codigo(codigo text) returns table (uso text, caminho text)
language sql stable security definer set search_path = '' as $$
  select c.uso, c.caminho from interno.codigos c
  where c.hash = interno.hash(codigo) and c.uso <> 'acesso' and c.vence > now()
$$;

/* ---------- plano e corridas ---------- */
create table public.config (
  id          text primary key default 'config' check (id = 'config'),
  status      text not null default 'ativo' check (status in ('ativo', 'parado', 'voltando')),
  pausa       jsonb, -- {motivo: ferias | doenca | lesao | dor, desde, onde}
  prova       jsonb not null check (prova ?& array['nome', 'km', 'data']), -- e metaSeg, se houver meta de tempo
  inicio      date not null check (extract(isodow from inicio) = 1), -- a segunda-feira da semana 1
  semanas     int not null check (semanas between 1 and 60),
  dias_livres int[] not null check (dias_livres <@ array[0, 1, 2, 3, 4, 5, 6]), -- 0 é domingo
  base        jsonb not null default '{}', -- {semanaKm, longaKm}: o que já corria antes do plano
  regras      jsonb not null default '{"longaPct": 10, "semanaPct": 10, "leveCada": 4, "descansoMin": 2}'
              check (regras ?& array['longaPct', 'semanaPct', 'leveCada', 'descansoMin']),
  conversa    text -- link do projeto no Claude
);

create table public.treinos (
  id         text primary key,
  data       date not null,
  tipo       text not null check (tipo in ('leve', 'forte', 'longo', 'prova')),
  titulo     text not null,
  km         numeric(5, 2) not null check (km > 0), -- a soma das partes
  partes     jsonb not null default '[]' check (jsonb_typeof(partes) = 'array'), -- [{nome, km, ritmo: [rápido, lento], esforco: 1 a 4, vezes, pausaKm}]
  objetivo   text not null default '',
  status     text not null default 'planejado' check (status in ('planejado', 'feito', 'perdido')),
  corrida_id text,
  motivo     text
);
create index on public.treinos (data);

create table public.corridas (
  id         text primary key,
  criado     timestamptz not null default now(),
  data       date not null,
  treino_id  text references public.treinos on delete set null,
  titulo     text,
  km         numeric(5, 2) check (km > 0),
  seg        int check (seg > 0),
  sentimento text check (sentimento in ('facil', 'bom', 'dificil')),
  dor        jsonb check (dor ->> 'forca' in ('leve', 'media', 'forte')), -- {onde, forca}
  nota       text not null default '',
  imagem     text, -- arquivo na pasta "imagens"
  origem     text not null default 'digitado' check (origem in ('imagem', 'digitado')),
  avaliacao  jsonb check (avaliacao ?& array['texto', 'pontos', 'plano']) -- {em, texto, pontos: [{ok, texto}], plano}
);
create index on public.corridas (data);
create index on public.corridas (treino_id);

alter table public.treinos add foreign key (corrida_id) references public.corridas on delete set null;
create index on public.treinos (corrida_id);

create table public.recados ( -- do app para o Claude
  id        text primary key default 'r-' || encode(extensions.gen_random_bytes(5), 'hex'),
  tipo      text not null,
  texto     text not null,
  data      date not null default current_date,
  em        timestamptz not null default now(),
  aberto    boolean not null default true,
  treino_id text references public.treinos on delete set null
);
create index on public.recados (treino_id);

create table public.mudancas ( -- o que mudou no plano
  id    text primary key default 'm-' || encode(extensions.gen_random_bytes(5), 'hex'),
  em    timestamptz not null default now(),
  quem  text not null default 'claude' check (quem in ('claude', 'voce')),
  texto text not null
);

create table public.semanas ( -- revisão do Claude
  semana  int primary key check (semana > 0),
  revisao text not null,
  em      timestamptz not null default now()
);

create table public.dias ( -- resposta de "Você está bem?"
  data   date primary key,
  bem    boolean not null,
  motivo text,
  dor    jsonb check (dor ->> 'forca' in ('leve', 'media', 'forte')),
  nota   text,
  em     timestamptz not null default now()
);

-- A corrida manda no treino dela: gravou, o treino fica feito; apagou ou trocou, ele volta a planejado.
create function interno.marcar_treino() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op <> 'INSERT' and old.treino_id is not null and (tg_op = 'DELETE' or new.treino_id is distinct from old.treino_id) then
    update public.treinos set status = 'planejado', corrida_id = null where id = old.treino_id;
  end if;
  if tg_op <> 'DELETE' and new.treino_id is not null then
    update public.treinos set status = 'feito', corrida_id = new.id, motivo = null
    where id = new.treino_id and (status, corrida_id) is distinct from ('feito', new.id);
  end if;
  return null;
end $$;
create trigger marcar_treino after insert or delete or update of treino_id on public.corridas
  for each row execute function interno.marcar_treino();

/* ---------- quem pode ler e gravar ---------- */
do $$
declare t text;
begin
  foreach t in array array['config', 'treinos', 'corridas', 'recados', 'mudancas', 'semanas', 'dias'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "só a minha conta" on public.%I to authenticated using ((select interno.sou_eu())) with check ((select interno.sou_eu()))', t);
    execute format('grant select on public.%I to authenticated, service_role', t);
  end loop;
end $$;
grant insert, update, delete on public.treinos, public.corridas, public.recados, public.mudancas, public.dias to authenticated;
grant update on public.config to authenticated;

-- Tudo de uma vez: o app abre com isto, e a cópia semanal também.
create function public.dados() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'config',   (select to_jsonb(c) from public.config c),
    'treinos',  (select coalesce(jsonb_agg(t order by t.data, t.id), '[]') from public.treinos t),
    'corridas', (select coalesce(jsonb_agg(c order by c.data, c.id), '[]') from public.corridas c),
    'recados',  (select coalesce(jsonb_agg(r order by r.em, r.id), '[]') from public.recados r),
    'mudancas', (select coalesce(jsonb_agg(m order by m.em, m.id), '[]') from public.mudancas m),
    'semanas',  (select coalesce(jsonb_agg(s order by s.semana), '[]') from public.semanas s),
    'dias',     (select coalesce(jsonb_agg(d order by d.data), '[]') from public.dias d))
$$;

grant execute on function public.dados() to authenticated, service_role;
grant execute on function public.abrir_acesso(text), public.fechar_acesso(text, uuid), public.ler_codigo(text) to service_role;

/* ---------- imagens ---------- */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('imagens', 'imagens', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "imagens: só a minha conta" on storage.objects to authenticated
  using (bucket_id = 'imagens' and (select interno.sou_eu())) with check (bucket_id = 'imagens' and (select interno.sou_eu()));
