create table public.whatsapp_codes (
  phone text primary key,
  request_id text not null
);

alter table public.whatsapp_codes enable row level security;
