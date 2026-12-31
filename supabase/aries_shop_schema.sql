-- ARIES SHOP | Esquema inicial para Supabase (PostgreSQL)
-- Ejecutar en Supabase > SQL Editor > New query.
-- Seguridad: nunca colocar service_role key en GitHub Pages/frontend.

create extension if not exists pgcrypto;

-- Roles y perfiles. El rol por defecto SIEMPRE es customer.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  email text,
  avatar_url text,
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'), new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin');
$$;

-- Catálogo
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  image_url text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  slug text not null unique,
  description text,
  image_url text,
  banner_url text,
  is_active boolean not null default true,
  is_featured boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.game_fields (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  code text not null,
  label text not null,
  field_type text not null default 'text' check (field_type in ('text','number','email','select')),
  placeholder text,
  is_required boolean not null default true,
  options jsonb not null default '[]'::jsonb,
  validation_rules jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  unique(game_id, code)
);

create table if not exists public.packages (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  name text not null,
  description text,
  price numeric(12,2) not null check (price >= 0),
  currency text not null default 'ARS',
  external_product_code text,
  external_variant_code text,
  package_group text not null default 'main',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Métodos de pago y pedidos
create table if not exists public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  instructions text,
  icon_url text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  config_public jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity unique,
  user_id uuid not null references auth.users(id) on delete restrict,
  status text not null default 'pending' check (status in ('pending','processing','completed','rejected','cancelled')),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','failed','refunded')),
  payment_method_id uuid references public.payment_methods(id) on delete set null,
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  total numeric(12,2) not null default 0 check (total >= 0),
  currency text not null default 'ARS',
  player_data jsonb not null default '{}'::jsonb,
  customer_note text,
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  package_id uuid references public.packages(id) on delete set null,
  game_name text not null,
  package_name text not null,
  quantity integer not null default 1 check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  line_total numeric(12,2) not null check (line_total >= 0),
  player_data jsonb not null default '{}'::jsonb
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete restrict,
  payment_method_id uuid references public.payment_methods(id) on delete set null,
  amount numeric(12,2) not null check (amount > 0),
  currency text not null default 'ARS',
  status text not null default 'pending' check (status in ('pending','approved','rejected','refunded')),
  proof_url text,
  external_reference text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Wallet: el cliente solo puede consultar su saldo e historial.
-- Los cambios de saldo deben hacerse mediante funciones seguras del servidor.
create table if not exists public.wallet_accounts (
  user_id uuid primary key references auth.users(id) on delete restrict,
  balance numeric(12,2) not null default 0 check (balance >= 0),
  currency text not null default 'ARS',
  updated_at timestamptz not null default now()
);

create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  type text not null check (type in ('deposit','purchase','refund','adjustment')),
  amount numeric(12,2) not null check (amount <> 0),
  balance_after numeric(12,2) not null check (balance_after >= 0),
  description text,
  related_order_id uuid references public.orders(id) on delete set null,
  related_payment_id uuid references public.payments(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.deposit_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  payment_method_id uuid references public.payment_methods(id) on delete set null,
  amount numeric(12,2) not null check (amount > 0),
  currency text not null default 'ARS',
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  proof_url text,
  customer_note text,
  admin_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Funciones de administración del sitio
create table if not exists public.store_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  is_public boolean not null default false,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null default 'info' check (type in ('info','success','warning','error')),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_audit_logs (
  id bigint generated always as identity primary key,
  admin_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_table text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_games_active_sort on public.games(is_active, sort_order);
create index if not exists idx_packages_game_active on public.packages(game_id, is_active, sort_order);
create index if not exists idx_orders_user_created on public.orders(user_id, created_at desc);
create index if not exists idx_orders_status_created on public.orders(status, created_at desc);
create index if not exists idx_deposits_user_created on public.deposit_requests(user_id, created_at desc);
create index if not exists idx_wallet_tx_user_created on public.wallet_transactions(user_id, created_at desc);
create index if not exists idx_notifications_user_created on public.notifications(user_id, created_at desc);

-- RLS en todas las tablas expuestas por la API de Supabase.
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.games enable row level security;
alter table public.game_fields enable row level security;
alter table public.packages enable row level security;
alter table public.payment_methods enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.wallet_accounts enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.deposit_requests enable row level security;
alter table public.store_settings enable row level security;
alter table public.notifications enable row level security;
alter table public.admin_audit_logs enable row level security;

-- Perfil: el usuario ve/edita solo datos no privilegiados; role nunca se autoasigna.
drop policy if exists "profile read own or admin" on public.profiles;
create policy "profile read own or admin" on public.profiles for select to authenticated using (id = (select auth.uid()) or public.is_admin());
drop policy if exists "profile update own basic fields" on public.profiles;
create policy "profile update own basic fields" on public.profiles for update to authenticated using (id = (select auth.uid()) or public.is_admin()) with check ((id = (select auth.uid()) and role = 'customer') or public.is_admin());

-- Catálogo público solo activo; administración completa.
create policy "public read active categories" on public.categories for select to anon, authenticated using (is_active or public.is_admin());
create policy "admin manage categories" on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "public read active games" on public.games for select to anon, authenticated using (is_active or public.is_admin());
create policy "admin manage games" on public.games for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "public read active game fields" on public.game_fields for select to anon, authenticated using (is_active or public.is_admin());
create policy "admin manage game fields" on public.game_fields for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "public read active packages" on public.packages for select to anon, authenticated using (is_active or public.is_admin());
create policy "admin manage packages" on public.packages for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "public read active payment methods" on public.payment_methods for select to anon, authenticated using (is_active or public.is_admin());
create policy "admin manage payment methods" on public.payment_methods for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Pedidos, items y pagos: cliente ve los suyos; solo admin puede gestionarlos.
create policy "customer read own orders" on public.orders for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
create policy "customer create own orders" on public.orders for insert to authenticated with check (user_id = (select auth.uid()));
create policy "admin manage orders" on public.orders for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "customer read own order items" on public.order_items for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id and (o.user_id = (select auth.uid()) or public.is_admin())));
create policy "admin manage order items" on public.order_items for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "customer read own payments" on public.payments for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
create policy "customer create own payment records" on public.payments for insert to authenticated with check (user_id = (select auth.uid()) and status = 'pending');
create policy "admin manage payments" on public.payments for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Wallet: solo lectura del propietario; no hay INSERT/UPDATE/DELETE para clientes.
create policy "customer read own wallet" on public.wallet_accounts for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
create policy "customer read own wallet transactions" on public.wallet_transactions for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
create policy "admin manage wallet accounts" on public.wallet_accounts for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin manage wallet transactions" on public.wallet_transactions for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Depósitos: cliente crea y consulta los suyos; aprobación/rechazo solo admin.
create policy "customer read own deposits" on public.deposit_requests for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
create policy "customer create own deposit requests" on public.deposit_requests for insert to authenticated with check (user_id = (select auth.uid()) and status = 'pending');
create policy "admin manage deposit requests" on public.deposit_requests for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "public read public settings" on public.store_settings for select to anon, authenticated using (is_public or public.is_admin());
create policy "admin manage settings" on public.store_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "customer read own notifications" on public.notifications for select to authenticated using (user_id = (select auth.uid()) or (user_id is null and public.is_admin()));
create policy "customer update own notification read state" on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "admin manage notifications" on public.notifications for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin read audit logs" on public.admin_audit_logs for select to authenticated using (public.is_admin());
create policy "admin insert audit logs" on public.admin_audit_logs for insert to authenticated with check (public.is_admin() and admin_id = (select auth.uid()));

-- NOTA: todavía deben añadirse Edge Functions/RPC transaccionales para:
-- 1) crear pedido calculando precios desde la BD (no confiar en importes del navegador),
-- 2) cobrar Wallet y registrar el movimiento en una sola transacción,
-- 3) aprobar depósitos y acreditar saldo de forma atómica,
-- 4) llamar proveedores externos de recargas y validar IDs sin exponer secretos.
-- El rol admin se asigna manualmente desde SQL Editor tras crear la cuenta:
-- update public.profiles set role = 'admin' where email = 'TU_CORREO';
