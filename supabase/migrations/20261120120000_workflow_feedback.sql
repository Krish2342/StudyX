-- Secure admin feedback for resource requests and support tickets.

create or replace function public.admin_review_resource_request(
  p_request_id uuid,
  p_status public.request_status,
  p_admin_note text
)
returns public.resource_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  previous_row public.resource_requests;
  updated_row public.resource_requests;
  clean_note text;
begin
  if not public.is_super_admin() then
    raise exception 'Only the Super Admin can review resource requests';
  end if;
  if p_status not in ('added', 'not_available') then
    raise exception 'Choose Added or Not available';
  end if;
  clean_note := btrim(coalesce(p_admin_note, ''));
  if char_length(clean_note) < 5 or char_length(clean_note) > 2000 then
    raise exception 'Feedback must be between 5 and 2000 characters';
  end if;

  select * into previous_row
  from public.resource_requests
  where id = p_request_id
  for update;
  if previous_row.id is null then
    raise exception 'Resource request not found';
  end if;
  if previous_row.status <> 'pending' then
    raise exception 'This resource request has already been reviewed';
  end if;

  update public.resource_requests
  set status = p_status, admin_note = clean_note
  where id = p_request_id
  returning * into updated_row;

  insert into public.admin_audit_logs
    (admin_user_id, action, entity_type, entity_id, before_data, after_data)
  values
    (auth.uid(), 'resource_request_reviewed', 'resource_request', p_request_id,
     to_jsonb(previous_row), to_jsonb(updated_row));

  insert into public.notifications
    (user_id, type, title, body, target_url)
  values (
    previous_row.user_id,
    'resource_request',
    case when p_status = 'added' then 'Resource request completed' else 'Resource request update' end,
    'Admin feedback: ' || clean_note,
    '/app/requests'
  );

  return updated_row;
end;
$$;

revoke all on function public.admin_review_resource_request(uuid, public.request_status, text) from public;
grant execute on function public.admin_review_resource_request(uuid, public.request_status, text) to authenticated;

create or replace function public.admin_reply_support_ticket(
  p_ticket_id uuid,
  p_status public.ticket_status,
  p_reply text
)
returns public.support_tickets
language plpgsql
security definer
set search_path = public
as $$
declare
  previous_row public.support_tickets;
  updated_row public.support_tickets;
  clean_reply text;
begin
  if not public.is_super_admin() then
    raise exception 'Only the Super Admin can reply to support tickets';
  end if;
  clean_reply := btrim(coalesce(p_reply, ''));
  if char_length(clean_reply) < 5 or char_length(clean_reply) > 5000 then
    raise exception 'Reply must be between 5 and 5000 characters';
  end if;
  if p_status not in ('open', 'in_progress', 'resolved') then
    raise exception 'Invalid ticket status';
  end if;

  select * into previous_row
  from public.support_tickets
  where id = p_ticket_id
  for update;
  if previous_row.id is null then
    raise exception 'Support ticket not found';
  end if;

  update public.support_tickets
  set status = p_status
  where id = p_ticket_id
  returning * into updated_row;

  insert into public.support_replies
    (ticket_id, sender_user_id, message)
  values
    (p_ticket_id, auth.uid(), clean_reply);

  insert into public.admin_audit_logs
    (admin_user_id, action, entity_type, entity_id, before_data, after_data)
  values
    (auth.uid(), 'support_ticket_replied', 'support_ticket', p_ticket_id,
     to_jsonb(previous_row), to_jsonb(updated_row));

  insert into public.notifications
    (user_id, type, title, body, target_url)
  values
    (previous_row.user_id, 'support_reply', 'Support ticket update',
     'Admin replied: ' || clean_reply, '/app/support');

  return updated_row;
end;
$$;

revoke all on function public.admin_reply_support_ticket(uuid, public.ticket_status, text) from public;
grant execute on function public.admin_reply_support_ticket(uuid, public.ticket_status, text) to authenticated;
