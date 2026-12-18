-- EscalaPro Premium — múltiplas empresas, gerente convidado, histórico.
-- Cole este arquivo inteiro no Supabase: SQL Editor > New query > Run.
-- Rode DEPOIS de 20261218000000_escala_pro.sql (cria as tabelas base).
-- Idempotente: pode rodar mais de uma vez sem quebrar nada.
--
-- O que muda:
--   * pro_empresas ganha cnpj, whatsapp_rh e cobertura_minima (por setor);
--   * pro_funcionarios ganha setor, whatsapp, carga_semanal e banco_horas;
--   * novas tabelas pro_historico (auditoria de ações) e pro_convites
--     (gerente convidado por e-mail acessa a unidade do dono);
--   * RLS passa a ser por ACESSO (dono OU gerente convidado), via função
--     public.pro_tem_acesso(empresa_id). Dono gerencia convites e apaga a
--     empresa; gerente lê/edita escala e equipe, mas não apaga a empresa
--     nem gerencia convites.
-- dono_id nas linhas filhas continua sendo o dono da empresa.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Colunas premium nas tabelas existentes
-- ---------------------------------------------------------------------------

alter table public.pro_empresas
  add column if not exists cnpj             text,
  add column if not exists whatsapp_rh      text,
  add column if not exists cobertura_minima jsonb not null default '{}'::jsonb;

alter table public.pro_funcionarios
  add column if not exists setor         text    not null default 'Geral',
  add column if not exists whatsapp      text,
  add column if not exists carga_semanal numeric not null default 44,
  add column if not exists banco_horas   numeric not null default 0;

-- ---------------------------------------------------------------------------
-- Novas tabelas: histórico de ações e convites de gerente
-- ---------------------------------------------------------------------------

create table if not exists public.pro_historico (
  id         uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.pro_empresas (id) on delete cascade,
  dono_id    uuid not null references auth.users (id) on delete cascade,
  tipo       text not null default '',
  descricao  text not null default '',
  created_at timestamptz not null default now()
);

-- Um convite por e-mail em cada empresa. O e-mail é guardado em minúsculas
-- pelo app; a comparação na RLS também usa lower() dos dois lados.
create table if not exists public.pro_convites (
  id         uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.pro_empresas (id) on delete cascade,
  dono_id    uuid not null references auth.users (id) on delete cascade,
  email      text not null,
  papel      text not null default 'gerente',
  created_at timestamptz not null default now(),
  unique (empresa_id, email)
);

create index if not exists pro_historico_empresa_idx
  on public.pro_historico (empresa_id, created_at desc);
create index if not exists pro_convites_empresa_idx
  on public.pro_convites (empresa_id);
create index if not exists pro_convites_email_idx
  on public.pro_convites (empresa_id, lower(email));

-- ---------------------------------------------------------------------------
-- Acesso: dono da empresa OU gerente convidado (e-mail do login = convite).
-- SECURITY DEFINER: a função lê pro_empresas/pro_convites como o dono das
-- tabelas (postgres), sem passar pela RLS do chamador — é isso que evita
-- recursão infinita nas policies que chamam esta função.
-- ---------------------------------------------------------------------------

create or replace function public.pro_tem_acesso(p_empresa uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.pro_empresas e
    where e.id = p_empresa
      and e.dono_id = auth.uid()
  )
  or exists (
    select 1
    from public.pro_convites c
    where c.empresa_id = p_empresa
      and lower(c.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      and coalesce(auth.jwt() ->> 'email', '') <> ''
  );
$$;

grant execute on function public.pro_tem_acesso(uuid) to anon, authenticated;

-- O dono de uma empresa nunca muda por update (sem isso, um gerente
-- convidado com permissão de update poderia transferir a empresa para si).
create or replace function public.pro_proteger_dono()
returns trigger
language plpgsql
as $$
begin
  if new.dono_id is distinct from old.dono_id then
    raise exception 'dono_id de pro_empresas não pode ser alterado';
  end if;
  return new;
end;
$$;

drop trigger if exists pro_empresas_proteger_dono on public.pro_empresas;
create trigger pro_empresas_proteger_dono
  before update on public.pro_empresas
  for each row execute function public.pro_proteger_dono();

-- ---------------------------------------------------------------------------
-- Segurança (RLS) por acesso.
-- Nas linhas filhas, dono_id tem que ser o dono da empresa (subconsulta em
-- pro_empresas passa pela policy de leitura, que usa pro_tem_acesso —
-- security definer, sem recursão).
-- ---------------------------------------------------------------------------

alter table public.pro_empresas     enable row level security;
alter table public.pro_funcionarios enable row level security;
alter table public.pro_escalas      enable row level security;
alter table public.pro_historico    enable row level security;
alter table public.pro_convites     enable row level security;

grant select, insert, update, delete on public.pro_historico to authenticated;
grant select, insert, update, delete on public.pro_convites  to authenticated;

-- pro_empresas ---------------------------------------------------------------
-- Ler/atualizar: quem tem acesso (dono ou gerente). Criar: só para si.
-- Apagar: só o dono.

drop policy if exists "pro_empresas: ler as próprias"       on public.pro_empresas;
drop policy if exists "pro_empresas: criar as próprias"     on public.pro_empresas;
drop policy if exists "pro_empresas: atualizar as próprias" on public.pro_empresas;
drop policy if exists "pro_empresas: apagar as próprias"    on public.pro_empresas;
drop policy if exists "pro_empresas: ler com acesso"        on public.pro_empresas;
drop policy if exists "pro_empresas: criar as próprias (premium)" on public.pro_empresas;
drop policy if exists "pro_empresas: atualizar com acesso"  on public.pro_empresas;
drop policy if exists "pro_empresas: apagar só o dono"      on public.pro_empresas;

create policy "pro_empresas: ler com acesso"
  on public.pro_empresas for select
  using (public.pro_tem_acesso(id));
create policy "pro_empresas: criar as próprias (premium)"
  on public.pro_empresas for insert
  with check (auth.uid() = dono_id);
create policy "pro_empresas: atualizar com acesso"
  on public.pro_empresas for update
  using (public.pro_tem_acesso(id))
  with check (public.pro_tem_acesso(id));
create policy "pro_empresas: apagar só o dono"
  on public.pro_empresas for delete
  using (auth.uid() = dono_id);

-- pro_funcionarios -----------------------------------------------------------
-- Equipe: dono e gerente leem/editam (inclusive apagar funcionário).

drop policy if exists "pro_funcionarios: ler os próprios"       on public.pro_funcionarios;
drop policy if exists "pro_funcionarios: criar os próprios"     on public.pro_funcionarios;
drop policy if exists "pro_funcionarios: atualizar os próprios" on public.pro_funcionarios;
drop policy if exists "pro_funcionarios: apagar os próprios"    on public.pro_funcionarios;
drop policy if exists "pro_funcionarios: ler com acesso"         on public.pro_funcionarios;
drop policy if exists "pro_funcionarios: criar com acesso"       on public.pro_funcionarios;
drop policy if exists "pro_funcionarios: atualizar com acesso"   on public.pro_funcionarios;
drop policy if exists "pro_funcionarios: apagar com acesso"      on public.pro_funcionarios;

create policy "pro_funcionarios: ler com acesso"
  on public.pro_funcionarios for select
  using (public.pro_tem_acesso(empresa_id));
create policy "pro_funcionarios: criar com acesso"
  on public.pro_funcionarios for insert
  with check (
    public.pro_tem_acesso(empresa_id)
    and dono_id = (select e.dono_id from public.pro_empresas e where e.id = empresa_id)
  );
create policy "pro_funcionarios: atualizar com acesso"
  on public.pro_funcionarios for update
  using (public.pro_tem_acesso(empresa_id))
  with check (
    public.pro_tem_acesso(empresa_id)
    and dono_id = (select e.dono_id from public.pro_empresas e where e.id = empresa_id)
  );
create policy "pro_funcionarios: apagar com acesso"
  on public.pro_funcionarios for delete
  using (public.pro_tem_acesso(empresa_id));

-- pro_escalas ----------------------------------------------------------------
-- Escala: dono e gerente leem/editam.

drop policy if exists "pro_escalas: ler as próprias"       on public.pro_escalas;
drop policy if exists "pro_escalas: criar as próprias"     on public.pro_escalas;
drop policy if exists "pro_escalas: atualizar as próprias" on public.pro_escalas;
drop policy if exists "pro_escalas: apagar as próprias"    on public.pro_escalas;
drop policy if exists "pro_escalas: ler com acesso"         on public.pro_escalas;
drop policy if exists "pro_escalas: criar com acesso"       on public.pro_escalas;
drop policy if exists "pro_escalas: atualizar com acesso"   on public.pro_escalas;
drop policy if exists "pro_escalas: apagar com acesso"      on public.pro_escalas;

create policy "pro_escalas: ler com acesso"
  on public.pro_escalas for select
  using (public.pro_tem_acesso(empresa_id));
create policy "pro_escalas: criar com acesso"
  on public.pro_escalas for insert
  with check (
    public.pro_tem_acesso(empresa_id)
    and dono_id = (select e.dono_id from public.pro_empresas e where e.id = empresa_id)
  );
create policy "pro_escalas: atualizar com acesso"
  on public.pro_escalas for update
  using (public.pro_tem_acesso(empresa_id))
  with check (
    public.pro_tem_acesso(empresa_id)
    and dono_id = (select e.dono_id from public.pro_empresas e where e.id = empresa_id)
  );
create policy "pro_escalas: apagar com acesso"
  on public.pro_escalas for delete
  using (public.pro_tem_acesso(empresa_id));

-- pro_historico --------------------------------------------------------------
-- Auditoria: quem tem acesso lê e registra. Sem update/delete (append-only).

drop policy if exists "pro_historico: ler com acesso"    on public.pro_historico;
drop policy if exists "pro_historico: criar com acesso"  on public.pro_historico;

create policy "pro_historico: ler com acesso"
  on public.pro_historico for select
  using (public.pro_tem_acesso(empresa_id));
create policy "pro_historico: criar com acesso"
  on public.pro_historico for insert
  with check (
    public.pro_tem_acesso(empresa_id)
    and dono_id = (select e.dono_id from public.pro_empresas e where e.id = empresa_id)
  );

-- pro_convites ---------------------------------------------------------------
-- Só o dono gerencia convites (ler/criar/atualizar/apagar). O gerente
-- convidado não enxerga nem mexe na lista — o acesso dele vem da função
-- pro_tem_acesso, que lê esta tabela como security definer.

drop policy if exists "pro_convites: ler só o dono"       on public.pro_convites;
drop policy if exists "pro_convites: criar só o dono"     on public.pro_convites;
drop policy if exists "pro_convites: atualizar só o dono" on public.pro_convites;
drop policy if exists "pro_convites: apagar só o dono"    on public.pro_convites;

create policy "pro_convites: ler só o dono"
  on public.pro_convites for select
  using (auth.uid() = dono_id);
create policy "pro_convites: criar só o dono"
  on public.pro_convites for insert
  with check (
    auth.uid() = dono_id
    and dono_id = (select e.dono_id from public.pro_empresas e where e.id = empresa_id)
  );
create policy "pro_convites: atualizar só o dono"
  on public.pro_convites for update
  using (auth.uid() = dono_id)
  with check (
    auth.uid() = dono_id
    and dono_id = (select e.dono_id from public.pro_empresas e where e.id = empresa_id)
  );
create policy "pro_convites: apagar só o dono"
  on public.pro_convites for delete
  using (auth.uid() = dono_id);
