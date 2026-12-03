-- Repair migration for signed n8n proposal ingress.
-- Safe to run when ai_integration_requests already exists.
-- This migration creates proposals only; it never executes business actions.

create table if not exists public.ai_integration_requests (
  idempotency_key text primary key check (length(idempotency_key) between 8 and 128),
  request_hash text not null check (request_hash ~ '^[a-f0-9]{64}$'),
  proposal_id uuid unique references public.ai_action_proposals(id) on delete restrict,
  created_at timestamptz not null default now()
);

-- Ensure ON CONFLICT(idempotency_key) is supported even if the pre-existing
-- table was created without its original primary-key constraint.
create unique index if not exists ai_integration_requests_idempotency_key_uidx
  on public.ai_integration_requests (idempotency_key);

alter table public.ai_integration_requests enable row level security;
revoke all on public.ai_integration_requests from public, anon, authenticated;
grant select, insert, update on public.ai_integration_requests to service_role;

create or replace function public.integration_create_ai_proposal(
  p_agent_key text,
  p_action_type text,
  p_target_type text,
  p_target_id uuid,
  p_payload jsonb,
  p_expires_at timestamptz,
  p_idempotency_key text,
  p_request_hash text
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_agent_id uuid;
  v_request_hash text;
  v_proposal_id uuid;
  v_inserted_key text;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'service_role_required' using errcode='42501';
  end if;

  if p_agent_key !~ '^[a-z0-9_-]{2,64}$'
     or p_action_type not in (
       'customer.reply.draft','customer.note.propose','order.note.propose',
       'order.status.propose','inventory.adjustment.propose',
       'product.price.propose','purchase_order.draft'
     )
     or (p_target_type is not null and p_target_type not in (
       'customer','conversation','message','order','product','inventory_balance','purchase_order'
     ))
     or jsonb_typeof(p_payload) <> 'object'
     or length(p_idempotency_key) not between 8 and 128
     or p_request_hash !~ '^[a-f0-9]{64}$'
     or (p_expires_at is not null and (p_expires_at <= now() or p_expires_at > now() + interval '24 hours'))
  then
    raise exception 'invalid_proposal_request' using errcode='23514';
  end if;

  select id into v_agent_id
  from public.ai_agents
  where agent_key = p_agent_key and enabled = true;

  if v_agent_id is null then
    raise exception 'agent_not_found_or_disabled' using errcode='P0002';
  end if;

  insert into public.ai_integration_requests(idempotency_key, request_hash)
  values (p_idempotency_key, p_request_hash)
  on conflict (idempotency_key) do nothing
  returning idempotency_key into v_inserted_key;

  if v_inserted_key is null then
    select request_hash, proposal_id
      into v_request_hash, v_proposal_id
    from public.ai_integration_requests
    where idempotency_key = p_idempotency_key
    for update;

    if v_request_hash <> p_request_hash then
      raise exception 'idempotency_key_reused_with_different_request' using errcode='23505';
    end if;

    if v_proposal_id is null then
      raise exception 'idempotency_record_incomplete' using errcode='55000';
    end if;

    return jsonb_build_object(
      'ok', true, 'duplicate', true, 'proposal_id', v_proposal_id,
      'status', 'pending', 'executed', false
    );
  end if;

  insert into public.ai_action_proposals(
    agent_id, action_type, target_type, target_id, payload, status, expires_at
  ) values (
    v_agent_id, p_action_type, p_target_type, p_target_id, p_payload, 'pending', p_expires_at
  )
  returning id into v_proposal_id;

  update public.ai_integration_requests
  set proposal_id = v_proposal_id
  where idempotency_key = p_idempotency_key;

  insert into public.audit_logs(
    actor_type, actor_id, action, entity_type, entity_id, after_data, request_id
  ) values (
    'integration', p_agent_key, 'ai.proposal.created', 'ai_action_proposal',
    v_proposal_id::text,
    jsonb_build_object(
      'action_type', p_action_type, 'target_type', p_target_type,
      'target_id', p_target_id, 'status', 'pending'
    ),
    p_idempotency_key
  );

  return jsonb_build_object(
    'ok', true, 'duplicate', false, 'proposal_id', v_proposal_id,
    'status', 'pending', 'executed', false
  );
end;
$$;

revoke all on function public.integration_create_ai_proposal(text,text,text,uuid,jsonb,timestamptz,text,text)
  from public, anon, authenticated;
grant execute on function public.integration_create_ai_proposal(text,text,text,uuid,jsonb,timestamptz,text,text)
  to service_role;
