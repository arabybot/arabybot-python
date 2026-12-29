create table public.whatsapp_logins (
  phone text primary key,
  request_id text,
  user_id uuid references auth.users on delete cascade
);

alter table public.whatsapp_logins enable row level security;
