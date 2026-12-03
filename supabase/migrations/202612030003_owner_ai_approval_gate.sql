-- Owner decision gate for AI proposals. This records approval/rejection only.
-- It deliberately does not execute any proposed action or call external services.

create or replace function public.owner_decide_ai_proposal(
  p_proposal_id uuid,
  p_decision text
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_proposal public.ai_action_proposals%rowtype;
begin
  if auth.uid() is null or not exists (
    select 1 from public.user_profiles p where p.id=auth.uid() and p.is_owner=true
  ) then
    raise exception 'owner_access_required' using errcode='42501';
  end if;
  if p_decision not in ('approved','rejected') then
    raise exception 'invalid_decision';
  end if;

  select * into v_proposal from public.ai_action_proposals
  where id=p_proposal_id for update;
  if not found then raise exception 'proposal_not_found' using errcode='P0002'; end if;
  if v_proposal.status <> 'pending' then
    raise exception 'proposal_already_decided';
  end if;
  if v_proposal.expires_at is not null and v_proposal.expires_at <= now() then
    update public.ai_action_proposals set status='expired' where id=p_proposal_id;
    return jsonb_build_object('ok',false,'proposal_id',p_proposal_id,'status','expired','executed',false);
  end if;

  update public.ai_action_proposals
  set status=p_decision, decided_at=now(), decided_by=auth.uid()
  where id=p_proposal_id;

  insert into public.audit_logs(actor_type,actor_id,action,entity_type,entity_id,before_data,after_data)
  values(
    'owner',auth.uid()::text,'ai.proposal.'||p_decision,'ai_action_proposal',p_proposal_id::text,
    jsonb_build_object('status',v_proposal.status,'action_type',v_proposal.action_type,'payload',v_proposal.payload),
    jsonb_build_object('status',p_decision,'decided_by',auth.uid())
  );

  return jsonb_build_object('ok',true,'proposal_id',p_proposal_id,'status',p_decision,'executed',false);
end;
$$;

revoke all on function public.owner_decide_ai_proposal(uuid,text) from public,anon;
grant execute on function public.owner_decide_ai_proposal(uuid,text) to authenticated;
