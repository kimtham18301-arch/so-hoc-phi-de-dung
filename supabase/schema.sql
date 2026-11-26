-- ============================================================
-- SỔ HỌC PHÍ THÔNG MINH - SUPABASE CLOUD SCHEMA
-- Dán toàn bộ nội dung này vào SQL Editor trên Supabase Dashboard
-- để bật tính năng đăng nhập & đồng bộ đa thiết bị (Điện thoại + Máy tính)
-- ============================================================

create table if not exists public.teacher_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.teacher_workspaces enable row level security;

create policy "Giáo viên xem dữ liệu của chính mình"
  on public.teacher_workspaces
  for select
  using (auth.uid() = user_id);

create policy "Giáo viên tạo dữ liệu của chính mình"
  on public.teacher_workspaces
  for insert
  with check (auth.uid() = user_id);

create policy "Giáo viên cập nhật dữ liệu của chính mình"
  on public.teacher_workspaces
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
