-- Run this SQL in your Supabase SQL Editor to create the required tables

-- 1. Create Users Table (Linked to auth.users)
CREATE TABLE public.users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('citizen', 'rescuer', 'veterinarian', 'shelter', 'admin')),
    city TEXT NOT NULL,
    profile_image TEXT,
    is_available BOOLEAN DEFAULT false,
    rating NUMERIC DEFAULT 0.0
);

-- Trigger to automatically create a public.users row when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.users (id, name, email, phone, role, city)
  values (
    new.id, 
    new.raw_user_meta_data->>'name', 
    new.email, 
    new.raw_user_meta_data->>'phone',
    new.raw_user_meta_data->>'role',
    new.raw_user_meta_data->>'city'
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Create Animals Table
CREATE TABLE public.animals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT DEFAULT 'Unknown',
    species TEXT NOT NULL,
    condition TEXT NOT NULL,
    breed TEXT,
    age TEXT,
    gender TEXT,
    description TEXT,
    status TEXT NOT NULL,
    shelter_id UUID REFERENCES public.users(id),
    is_vaccinated BOOLEAN DEFAULT false
);

-- 3. Create Rescue Cases Table
CREATE TABLE public.rescue_cases (
    id TEXT PRIMARY KEY,
    animal_id UUID REFERENCES public.animals(id) NOT NULL,
    emergency_level TEXT NOT NULL,
    location_address TEXT NOT NULL,
    latitude NUMERIC NOT NULL,
    longitude NUMERIC NOT NULL,
    reporter_id UUID REFERENCES public.users(id) NOT NULL,
    rescuer_id UUID REFERENCES public.users(id),
    status TEXT NOT NULL DEFAULT 'pending',
    reported_at TIMESTAMPTZ DEFAULT NOW(),
    description TEXT
);

-- Turn off RLS for prototype simplicity, or just enable and allow all
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.animals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rescue_cases ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Enable read access for all users" ON public.users FOR SELECT USING (true);
CREATE POLICY "Enable insert access for all users" ON public.users FOR INSERT WITH CHECK (true);
CREATE POLICY "Enable update access for all users" ON public.users FOR UPDATE USING (true);

CREATE POLICY "Enable read access for all users" ON public.animals FOR SELECT USING (true);
CREATE POLICY "Enable insert access for all users" ON public.animals FOR INSERT WITH CHECK (true);
CREATE POLICY "Enable update access for all users" ON public.animals FOR UPDATE USING (true);

CREATE POLICY "Enable read access for all users" ON public.rescue_cases FOR SELECT USING (true);
CREATE POLICY "Enable insert access for all users" ON public.rescue_cases FOR INSERT WITH CHECK (true);
CREATE POLICY "Enable update access for all users" ON public.rescue_cases FOR UPDATE USING (true);
