-- Inbox / WhatsApp Cloud API support.
-- Credentials are stored only in server environment variables, never in these tables.
create index if not exists channels_type_external_account_idx
  on public.channels(channel_type, external_account_id);
create index if not exists messages_external_message_id_idx
  on public.messages(external_message_id)
  where external_message_id is not null;
create index if not exists conversations_channel_last_message_idx
  on public.conversations(channel_id, last_message_at desc);
