-- R156: encrypted per-user model provider credentials.
-- The API key itself is stored only in Supabase Vault; this table contains metadata and a Vault secret UUID.
create table if not exists public.user_model_api_secrets (
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id text not null check (length(profile_id) between 1 and 120),
  provider text not null check (provider in ('openai-compatible','custom-openai-compatible','openrouter','anthropic','gemini')),
  endpoint text not null,
  model text not null,
  secret_id uuid not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, profile_id)
);
alter table public.user_model_api_secrets enable row level security;
revoke all on table public.user_model_api_secrets from anon, authenticated;
grant select, insert, update, delete on table public.user_model_api_secrets to service_role;

create or replace function public.store_user_model_api_secret(
  p_user_id uuid, p_profile_id text, p_provider text, p_endpoint text, p_model text, p_api_key text
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, vault
as $$
declare
  v_secret_id uuid;
  v_secret_name text;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'service role required';
  end if;
  if p_user_id is null or nullif(trim(p_profile_id), '') is null then
    raise exception 'user and profile identifiers are required';
  end if;
  if p_provider not in ('openai-compatible','custom-openai-compatible','openrouter','anthropic','gemini') then
    raise exception 'unsupported provider';
  end if;
  if nullif(trim(p_endpoint), '') is null or nullif(trim(p_model), '') is null then
    raise exception 'endpoint and model are required';
  end if;
  if length(coalesce(p_api_key,'')) < 8 or length(p_api_key) > 8192 then
    raise exception 'API key length is invalid';
  end if;
  v_secret_name := 'jiuwo-model-' || p_user_id::text || '-' || left(md5(p_profile_id), 16);
  select secret_id into v_secret_id
  from public.user_model_api_secrets
  where user_id = p_user_id and profile_id = p_profile_id
  for update;
  if v_secret_id is null then
    v_secret_id := vault.create_secret(p_api_key, v_secret_name, 'Encrypted Jiuwo model provider credential', null);
    insert into public.user_model_api_secrets(user_id,profile_id,provider,endpoint,model,secret_id)
    values(p_user_id,p_profile_id,p_provider,trim(p_endpoint),trim(p_model),v_secret_id);
  else
    perform vault.update_secret(v_secret_id,p_api_key,v_secret_name,'Encrypted Jiuwo model provider credential',null);
    update public.user_model_api_secrets
      set provider=p_provider, endpoint=trim(p_endpoint), model=trim(p_model), updated_at=now()
      where user_id=p_user_id and profile_id=p_profile_id;
  end if;
  return jsonb_build_object('profile_id',p_profile_id,'provider',p_provider,'endpoint',trim(p_endpoint),'model',trim(p_model),'saved',true);
end;
$$;

create or replace function public.read_user_model_api_secret(p_user_id uuid, p_profile_id text)
returns table(profile_id text, provider text, endpoint text, model text, api_key text)
language plpgsql
security definer
set search_path = pg_catalog, public, vault
as $$
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'service role required';
  end if;
  return query
    select s.profile_id,s.provider,s.endpoint,s.model,d.decrypted_secret
    from public.user_model_api_secrets s
    join vault.decrypted_secrets d on d.id=s.secret_id
    where s.user_id=p_user_id and s.profile_id=p_profile_id;
end;
$$;

create or replace function public.delete_user_model_api_secret(p_user_id uuid, p_profile_id text)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, vault
as $$
declare v_secret_id uuid;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'service role required';
  end if;
  select secret_id into v_secret_id
  from public.user_model_api_secrets
  where user_id=p_user_id and profile_id=p_profile_id
  for update;
  if v_secret_id is null then return false; end if;
  delete from vault.secrets where id=v_secret_id;
  delete from public.user_model_api_secrets where user_id=p_user_id and profile_id=p_profile_id;
  return true;
end;
$$;

revoke all on function public.store_user_model_api_secret(uuid,text,text,text,text,text) from public, anon, authenticated;
revoke all on function public.read_user_model_api_secret(uuid,text) from public, anon, authenticated;
revoke all on function public.delete_user_model_api_secret(uuid,text) from public, anon, authenticated;
grant execute on function public.store_user_model_api_secret(uuid,text,text,text,text,text) to service_role;
grant execute on function public.read_user_model_api_secret(uuid,text) to service_role;
grant execute on function public.delete_user_model_api_secret(uuid,text) to service_role;
