-- Phase 2 / Step 5 — Delete a franchise, transferring everything to Head Office.
--
-- Rules enforced HERE (not just in the UI), because the RPC is the only way in:
--   * Head Office can never be deleted — it is the unassigned-lead pool.
--   * A franchise must be SUSPENDED first. Suspension is the reversible step;
--     deletion is not, so it is deliberately a two-stage action.
--
-- Nothing is destroyed. Every child row is re-parented to Head Office:
--   leads, payments, commission_settlements, client_documents, activity_logs,
--   and the franchise's territory pincodes. Deleting a franchise must never
--   orphan a lead or lose a rupee of payment history.
--
-- The franchise admin's account is NOT deleted: activity_logs.actor_id points
-- at it, and dropping that would blank out the audit trail. Instead the account
-- is demoted to 'client' and detached from any franchise, which revokes access
-- at BOTH layers — middleware (roleHome() returns null -> bounced to /login)
-- and RLS (get_user_role() no longer returns an admin role).
--
-- SECURITY DEFINER + execute granted to service_role ONLY (same lockdown as
-- 0014/0015/0016).

create or replace function public.delete_franchise(
  p_actor_id  uuid,
  p_franchise uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name     text;
  v_code     text;
  v_city     text;
  v_status   text;
  v_pincodes text[];
  v_hq       uuid;
  v_admins   uuid[];
  v_leads    int := 0;
  v_pays     int := 0;
  v_settle   int := 0;
  v_docs     int := 0;
  v_logs     int := 0;
begin
  select f.name, f.code, f.city, f.status, coalesce(f.pincodes, '{}')
    into v_name, v_code, v_city, v_status, v_pincodes
  from public.franchises f
  where f.id = p_franchise;

  if not found then
    raise exception 'NOT_FOUND: That franchise no longer exists.';
  end if;

  if upper(v_code) = 'HQ' then
    raise exception 'HQ_PROTECTED: Head Office cannot be deleted - it is the unassigned-lead pool.';
  end if;

  if v_status <> 'suspended' then
    raise exception 'NOT_SUSPENDED: Suspend % before deleting it.', v_code;
  end if;

  select f.id into v_hq
  from public.franchises f
  where upper(f.code) = 'HQ'
  limit 1;

  if v_hq is null then
    raise exception 'HQ_MISSING: No Head Office franchise exists to transfer data to.';
  end if;

  -- Franchise admins lose their access; other members (e.g. clients) move to HQ.
  select coalesce(array_agg(p.id), '{}')
    into v_admins
  from public.profiles p
  where p.franchise_id = p_franchise and p.role = 'franchise_admin';

  -- ── Transfer child rows to Head Office ──────────────────────────────────
  -- Leads lose their assignee: that person no longer works this territory.
  update public.leads
     set franchise_id = v_hq,
         assigned_to  = null
   where franchise_id = p_franchise;
  get diagnostics v_leads = row_count;

  update public.payments set franchise_id = v_hq where franchise_id = p_franchise;
  get diagnostics v_pays = row_count;

  update public.commission_settlements set franchise_id = v_hq where franchise_id = p_franchise;
  get diagnostics v_settle = row_count;

  update public.client_documents set franchise_id = v_hq where franchise_id = p_franchise;
  get diagnostics v_docs = row_count;

  -- The audit trail survives the franchise it describes.
  update public.activity_logs set franchise_id = v_hq where franchise_id = p_franchise;
  get diagnostics v_logs = row_count;

  update public.profiles
     set franchise_id = v_hq
   where franchise_id = p_franchise
     and role <> 'franchise_admin';

  update public.profiles
     set franchise_id = null,
         role         = 'client'
   where id = any (v_admins);

  -- ── Territory hand-back ─────────────────────────────────────────────────
  -- Clear first, then extend HQ: trg_unique_pincodes rejects a pincode that is
  -- still claimed by another franchise, and this row is not deleted yet.
  update public.franchises set pincodes = '{}' where id = p_franchise;

  if array_length(v_pincodes, 1) is not null then
    update public.franchises
       set pincodes = array(
             select distinct unnest(coalesce(pincodes, '{}') || v_pincodes)
           )
     where id = v_hq;
  end if;

  delete from public.franchises where id = p_franchise;

  insert into public.activity_logs
    (franchise_id, actor_id, action, entity_type, entity_id, details)
  values
    (v_hq, p_actor_id, 'franchise_deleted', 'franchise', p_franchise,
     jsonb_build_object(
       'name', v_name,
       'code', v_code,
       'city', v_city,
       'leads_moved', v_leads,
       'payments_moved', v_pays,
       'settlements_moved', v_settle,
       'documents_moved', v_docs,
       'logs_moved', v_logs,
       'pincodes_moved', coalesce(array_length(v_pincodes, 1), 0),
       'admins_revoked', coalesce(array_length(v_admins, 1), 0)
     ));

  return jsonb_build_object(
    'code', v_code,
    'name', v_name,
    'leads_moved', v_leads,
    'payments_moved', v_pays,
    'settlements_moved', v_settle,
    'documents_moved', v_docs,
    'logs_moved', v_logs,
    'pincodes_moved', coalesce(array_length(v_pincodes, 1), 0),
    'admins_revoked', coalesce(array_length(v_admins, 1), 0)
  );
end;
$$;

revoke all on function public.delete_franchise(uuid,uuid) from public, anon, authenticated;
grant execute on function public.delete_franchise(uuid,uuid) to service_role;
