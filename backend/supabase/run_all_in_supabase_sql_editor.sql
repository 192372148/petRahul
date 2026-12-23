-- ============================================================================
-- Save the Paws â€” Complete Non-Destructive Schema, Triggers, RLS & Storage
-- Migration: 20261221000000_complete_schema_and_rls.sql
--
-- SAFETY NOTES:
--   * Idempotent & additive: NEVER drops tables or deletes existing data.
--   * Replaces overly permissive USING (true) prototype policies with strict
--     role-based Row Level Security (RLS).
--   * Prevents self-signup privilege escalation to 'admin'.
--   * Review before running on production and ensure a DB backup exists.
-- ============================================================================

-- Ensure UUID generation is available (Postgres 17 also has gen_random_uuid())
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ----------------------------------------------------------------------------
-- 0. BASE TABLES (Idempotent â€” safe if database is fresh or already seeded)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'rescuer', 'veterinarian', 'shelter', 'admin')),
    city TEXT NOT NULL DEFAULT '',
    profile_image TEXT,
    is_available BOOLEAN DEFAULT false,
    rating NUMERIC DEFAULT 0.0
);

CREATE TABLE IF NOT EXISTS public.animals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT DEFAULT 'Unknown',
    species TEXT NOT NULL,
    condition TEXT NOT NULL,
    breed TEXT,
    age TEXT,
    gender TEXT,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'Reported',
    shelter_id UUID REFERENCES public.users(id),
    is_vaccinated BOOLEAN DEFAULT false
);

CREATE TABLE IF NOT EXISTS public.rescue_cases (
    id TEXT PRIMARY KEY,
    animal_id UUID REFERENCES public.animals(id) NOT NULL,
    emergency_level TEXT NOT NULL DEFAULT 'medium',
    location_address TEXT NOT NULL,
    latitude NUMERIC NOT NULL,
    longitude NUMERIC NOT NULL,
    reporter_id UUID REFERENCES public.users(id) NOT NULL,
    rescuer_id UUID REFERENCES public.users(id),
    status TEXT NOT NULL DEFAULT 'reported',
    reported_at TIMESTAMPTZ DEFAULT NOW(),
    description TEXT
);

-- ----------------------------------------------------------------------------
-- 1. SHELTERS TABLE (Created before referencing columns where needed)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.shelters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    address TEXT NOT NULL,
    city TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    total_capacity INTEGER NOT NULL DEFAULT 20 CHECK (total_capacity > 0),
    current_occupancy INTEGER NOT NULL DEFAULT 0 CHECK (current_occupancy >= 0),
    is_verified BOOLEAN NOT NULL DEFAULT false,
    image_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. EXTEND EXISTING USERS TABLE
-- ----------------------------------------------------------------------------
ALTER TABLE public.users
    ADD COLUMN IF NOT EXISTS is_verified BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS specialization TEXT,
    ADD COLUMN IF NOT EXISTS license_number TEXT,
    ADD COLUMN IF NOT EXISTS bio TEXT,
    ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS fcm_token TEXT,
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Citizens are considered verified by default
UPDATE public.users SET is_verified = true WHERE role = 'citizen' AND is_verified = false;

-- ----------------------------------------------------------------------------
-- 3. EXTEND EXISTING ANIMALS TABLE
-- ----------------------------------------------------------------------------
ALTER TABLE public.animals
    ADD COLUMN IF NOT EXISTS photos TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS health_status TEXT NOT NULL DEFAULT 'needs_checkup',
    ADD COLUMN IF NOT EXISTS shelter_profile_id UUID REFERENCES public.shelters(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS weight_kg NUMERIC(6,2),
    ADD COLUMN IF NOT EXISTS color TEXT,
    ADD COLUMN IF NOT EXISTS is_available_for_adoption BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS microchipped BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS neutered BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS intake_date TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- ----------------------------------------------------------------------------
-- 4. EXTEND EXISTING RESCUE_CASES TABLE
-- ----------------------------------------------------------------------------
ALTER TABLE public.rescue_cases
    ADD COLUMN IF NOT EXISTS report_code TEXT,
    ADD COLUMN IF NOT EXISTS vet_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS shelter_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS media_urls TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS rescue_proof_urls TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS rescue_notes TEXT,
    ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
    ADD COLUMN IF NOT EXISTS cancelled_reason TEXT,
    ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS rescued_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Backfill unique readable report codes for existing rows lacking one
UPDATE public.rescue_cases
SET report_code = 'AR-' || TO_CHAR(COALESCE(reported_at, NOW()), 'YYYYMMDD') || '-' || UPPER(SUBSTR(MD5(id), 1, 6))
WHERE report_code IS NULL;

-- Ensure unique index on report_code
CREATE UNIQUE INDEX IF NOT EXISTS idx_rescue_cases_report_code ON public.rescue_cases(report_code);

-- Normalize valid statuses & emergency levels (preserving legacy values safely)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_rescue_cases_emergency_level') THEN
        ALTER TABLE public.rescue_cases
            ADD CONSTRAINT chk_rescue_cases_emergency_level
            CHECK (emergency_level IN ('low', 'medium', 'high', 'critical'));
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_rescue_cases_status') THEN
        ALTER TABLE public.rescue_cases
            ADD CONSTRAINT chk_rescue_cases_status
            CHECK (status IN (
                'pending', 'reported', 'verified', 'assigned', 'accepted',
                'onTheWay', 'inProgress', 'rescued', 'medical', 'completed', 'cancelled'
            ));
    END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 5. RESCUE ASSIGNMENTS TABLE (history of accepts / rejects / reassignments)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rescue_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id TEXT NOT NULL REFERENCES public.rescue_cases(id) ON DELETE CASCADE,
    rescuer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    assigned_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'accepted', 'rejected', 'completed', 'cancelled')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    responded_at TIMESTAMPTZ
);

-- ----------------------------------------------------------------------------
-- 6. MEDICAL RECORDS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.medical_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    animal_id UUID NOT NULL REFERENCES public.animals(id) ON DELETE CASCADE,
    case_id TEXT REFERENCES public.rescue_cases(id) ON DELETE SET NULL,
    vet_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    examination_notes TEXT NOT NULL,
    diagnosis TEXT NOT NULL,
    treatment TEXT NOT NULL,
    prescription TEXT,
    health_status TEXT NOT NULL DEFAULT 'under_treatment'
        CHECK (health_status IN ('critical', 'under_treatment', 'recovering', 'healthy', 'deceased')),
    follow_up_date DATE,
    document_paths TEXT[] NOT NULL DEFAULT '{}',
    temperature_c NUMERIC(4,1),
    weight_kg NUMERIC(6,2),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 7. VACCINATIONS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.vaccinations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    animal_id UUID NOT NULL REFERENCES public.animals(id) ON DELETE CASCADE,
    administered_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    vaccine_name TEXT NOT NULL,
    batch_number TEXT,
    date_administered DATE NOT NULL DEFAULT CURRENT_DATE,
    next_due_date DATE,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 8. ADOPTION APPLICATIONS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.adoption_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    animal_id UUID NOT NULL REFERENCES public.animals(id) ON DELETE CASCADE,
    applicant_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    shelter_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'under_review', 'approved', 'rejected', 'withdrawn')),
    applicant_address TEXT NOT NULL,
    living_situation TEXT NOT NULL,
    experience TEXT,
    has_other_pets BOOLEAN NOT NULL DEFAULT false,
    reason_for_adoption TEXT NOT NULL,
    review_notes TEXT,
    reviewed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 9. ANIMAL TRANSFERS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.animal_transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    animal_id UUID NOT NULL REFERENCES public.animals(id) ON DELETE CASCADE,
    from_shelter_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    to_shelter_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    requested_by UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'completed')),
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 10. NOTIFICATIONS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'info'
        CHECK (type IN ('info', 'emergency', 'assignment', 'status_update', 'adoption', 'medical', 'verification', 'message')),
    related_case_id TEXT REFERENCES public.rescue_cases(id) ON DELETE SET NULL,
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 11. FEEDBACK TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id TEXT REFERENCES public.rescue_cases(id) ON DELETE SET NULL,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    rescuer_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 12. RESCUE MESSAGES TABLE (Realtime Case Chat)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rescue_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id TEXT NOT NULL REFERENCES public.rescue_cases(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    message TEXT NOT NULL CHECK (char_length(trim(message)) > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 13. AUDIT LOGS TABLE (Admin read-only history)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 14. DONATIONS & VOLUNTEER APPLICATIONS (Stitch Additional Modules)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.donations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    donor_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    donor_name TEXT NOT NULL,
    amount NUMERIC(10,2) NOT NULL CHECK (amount > 0),
    currency TEXT NOT NULL DEFAULT 'INR',
    purpose TEXT NOT NULL DEFAULT 'general_rescue',
    status TEXT NOT NULL DEFAULT 'pledged' CHECK (status IN ('pledged', 'completed', 'cancelled')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.volunteer_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    availability TEXT NOT NULL,
    skills TEXT,
    experience TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 15. PERFORMANCE INDEXES
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_users_role ON public.users(role);
CREATE INDEX IF NOT EXISTS idx_users_is_available ON public.users(is_available) WHERE role = 'rescuer';
CREATE INDEX IF NOT EXISTS idx_animals_shelter_id ON public.animals(shelter_id);
CREATE INDEX IF NOT EXISTS idx_animals_adoption ON public.animals(is_available_for_adoption) WHERE is_available_for_adoption = true;
CREATE INDEX IF NOT EXISTS idx_rescue_cases_reporter ON public.rescue_cases(reporter_id);
CREATE INDEX IF NOT EXISTS idx_rescue_cases_rescuer ON public.rescue_cases(rescuer_id);
CREATE INDEX IF NOT EXISTS idx_rescue_cases_vet ON public.rescue_cases(vet_id);
CREATE INDEX IF NOT EXISTS idx_rescue_cases_status ON public.rescue_cases(status);
CREATE INDEX IF NOT EXISTS idx_rescue_cases_reported_at ON public.rescue_cases(reported_at DESC);
CREATE INDEX IF NOT EXISTS idx_assignments_case ON public.rescue_assignments(case_id);
CREATE INDEX IF NOT EXISTS idx_medical_records_animal ON public.medical_records(animal_id);
CREATE INDEX IF NOT EXISTS idx_medical_records_vet ON public.medical_records(vet_id);
CREATE INDEX IF NOT EXISTS idx_vaccinations_animal ON public.vaccinations(animal_id);
CREATE INDEX IF NOT EXISTS idx_adoptions_applicant ON public.adoption_applications(applicant_id);
CREATE INDEX IF NOT EXISTS idx_adoptions_animal ON public.adoption_applications(animal_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_case ON public.rescue_messages(case_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);

-- ----------------------------------------------------------------------------
-- 16. HELPER FUNCTIONS (SECURITY DEFINER with safe search_path)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT role FROM public.users WHERE id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.users
        WHERE id = auth.uid() AND role = 'admin' AND is_active = true
    );
$$;

CREATE OR REPLACE FUNCTION public.is_verified_role(allowed_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.users
        WHERE id = auth.uid()
          AND role = ANY(allowed_roles)
          AND is_active = true
          AND (is_verified = true OR role = 'admin')
    );
$$;

CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- Prevent self-signup privilege escalation to 'admin'
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    requested_role TEXT;
    safe_role TEXT;
    initial_verified BOOLEAN;
BEGIN
    requested_role := LOWER(COALESCE(new.raw_user_meta_data->>'role', 'citizen'));

    -- NEVER allow self-registration as admin!
    IF requested_role IN ('citizen', 'rescuer', 'veterinarian', 'shelter') THEN
        safe_role := requested_role;
    ELSE
        safe_role := 'citizen';
    END IF;

    -- Citizens are immediately verified; staff roles await admin verification
    initial_verified := (safe_role = 'citizen');

    INSERT INTO public.users (id, name, email, phone, role, city, is_verified, is_active)
    VALUES (
        new.id,
        COALESCE(NULLIF(TRIM(new.raw_user_meta_data->>'name'), ''), SPLIT_PART(new.email, '@', 1)),
        new.email,
        COALESCE(TRIM(new.raw_user_meta_data->>'phone'), ''),
        safe_role,
        COALESCE(TRIM(new.raw_user_meta_data->>'city'), ''),
        initial_verified,
        true
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN new;
END;
$$;

-- Prevent non-admin users from escalating their own role, verification, or rating
CREATE OR REPLACE FUNCTION public.protect_user_privileged_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT public.is_admin() AND auth.role() = 'authenticated' THEN
        IF NEW.role IS DISTINCT FROM OLD.role THEN
            RAISE EXCEPTION 'Only administrators can change user roles.';
        END IF;
        IF NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN
            RAISE EXCEPTION 'Only administrators can change verification status.';
        END IF;
        IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
            RAISE EXCEPTION 'Only administrators can change account active status.';
        END IF;
        IF NEW.rating IS DISTINCT FROM OLD.rating THEN
            RAISE EXCEPTION 'Users cannot modify their own rating.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

-- Auto-generate readable report code on rescue case insert
CREATE OR REPLACE FUNCTION public.set_rescue_report_code()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.report_code IS NULL OR TRIM(NEW.report_code) = '' THEN
        NEW.report_code := 'AR-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || UPPER(SUBSTR(MD5(NEW.id || NOW()::TEXT), 1, 5));
    END IF;
    RETURN NEW;
END;
$$;

-- Log critical case updates to audit_logs
CREATE OR REPLACE FUNCTION public.audit_rescue_case_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, details)
        VALUES (
            auth.uid(),
            'case_created',
            'rescue_cases',
            NEW.id,
            jsonb_build_object('report_code', NEW.report_code, 'emergency_level', NEW.emergency_level, 'status', NEW.status)
        );
    ELSIF TG_OP = 'UPDATE' AND (NEW.status IS DISTINCT FROM OLD.status OR NEW.rescuer_id IS DISTINCT FROM OLD.rescuer_id) THEN
        INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, details)
        VALUES (
            auth.uid(),
            'case_updated',
            'rescue_cases',
            NEW.id,
            jsonb_build_object(
                'old_status', OLD.status,
                'new_status', NEW.status,
                'old_rescuer_id', OLD.rescuer_id,
                'new_rescuer_id', NEW.rescuer_id
            )
        );
    END IF;
    RETURN NEW;
END;
$$;

-- Update rescuer average rating when feedback is inserted
CREATE OR REPLACE FUNCTION public.update_rescuer_rating()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.rescuer_id IS NOT NULL THEN
        UPDATE public.users
        SET rating = (
            SELECT COALESCE(ROUND(AVG(rating)::NUMERIC, 2), 0.0)
            FROM public.feedback
            WHERE rescuer_id = NEW.rescuer_id
        )
        WHERE id = NEW.rescuer_id;
    END IF;
    RETURN NEW;
END;
$$;

-- Prevent citizens from modifying staff-only rescue_cases fields (e.g. rescuer_id or marking completed)
CREATE OR REPLACE FUNCTION public.protect_rescue_case_citizen_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF auth.role() = 'authenticated' AND public.current_user_role() = 'citizen' THEN
        IF NEW.rescuer_id IS DISTINCT FROM OLD.rescuer_id
           OR NEW.vet_id IS DISTINCT FROM OLD.vet_id
           OR NEW.shelter_id IS DISTINCT FROM OLD.shelter_id THEN
            RAISE EXCEPTION 'Citizens cannot assign staff to rescue cases.';
        END IF;
        IF NEW.status IS DISTINCT FROM OLD.status THEN
            IF NEW.status <> 'cancelled' OR OLD.status NOT IN ('pending', 'reported', 'verified', 'assigned') THEN
                RAISE EXCEPTION 'Citizens can only cancel open rescue reports.';
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

-- Attach triggers safely
DROP TRIGGER IF EXISTS trg_protect_rescue_case_citizen ON public.rescue_cases;
CREATE TRIGGER trg_protect_rescue_case_citizen
    BEFORE UPDATE ON public.rescue_cases
    FOR EACH ROW EXECUTE FUNCTION public.protect_rescue_case_citizen_update();

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

DROP TRIGGER IF EXISTS trg_protect_user_fields ON public.users;
CREATE TRIGGER trg_protect_user_fields
    BEFORE UPDATE ON public.users
    FOR EACH ROW EXECUTE FUNCTION public.protect_user_privileged_fields();

DROP TRIGGER IF EXISTS trg_set_report_code ON public.rescue_cases;
CREATE TRIGGER trg_set_report_code
    BEFORE INSERT ON public.rescue_cases
    FOR EACH ROW EXECUTE FUNCTION public.set_rescue_report_code();

DROP TRIGGER IF EXISTS trg_audit_rescue_cases ON public.rescue_cases;
CREATE TRIGGER trg_audit_rescue_cases
    AFTER INSERT OR UPDATE ON public.rescue_cases
    FOR EACH ROW EXECUTE FUNCTION public.audit_rescue_case_changes();

DROP TRIGGER IF EXISTS trg_update_rescuer_rating ON public.feedback;
CREATE TRIGGER trg_update_rescuer_rating
    AFTER INSERT ON public.feedback
    FOR EACH ROW EXECUTE FUNCTION public.update_rescuer_rating();

DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY['users', 'animals', 'rescue_cases', 'shelters', 'medical_records', 'adoption_applications', 'animal_transfers']
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
        EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();', tbl, tbl);
    END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 17. ROW LEVEL SECURITY (RLS) â€” STRICT ROLE-BASED ACCESS CONTROL
-- ----------------------------------------------------------------------------
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.animals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rescue_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shelters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rescue_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vaccinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.adoption_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.animal_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rescue_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteer_applications ENABLE ROW LEVEL SECURITY;

-- Remove unsafe prototype policies
DROP POLICY IF EXISTS "Enable read access for all users" ON public.users;
DROP POLICY IF EXISTS "Enable insert access for all users" ON public.users;
DROP POLICY IF EXISTS "Enable update access for all users" ON public.users;

DROP POLICY IF EXISTS "Enable read access for all users" ON public.animals;
DROP POLICY IF EXISTS "Enable insert access for all users" ON public.animals;
DROP POLICY IF EXISTS "Enable update access for all users" ON public.animals;

DROP POLICY IF EXISTS "Enable read access for all users" ON public.rescue_cases;
DROP POLICY IF EXISTS "Enable insert access for all users" ON public.rescue_cases;
DROP POLICY IF EXISTS "Enable update access for all users" ON public.rescue_cases;

-- USERS policies
DROP POLICY IF EXISTS "users_select_policy" ON public.users;
CREATE POLICY "users_select_policy" ON public.users FOR SELECT TO authenticated
USING (
    id = auth.uid()
    OR public.is_admin()
    -- Staff roles can view basic profiles needed for rescue coordination
    OR public.current_user_role() IN ('rescuer', 'veterinarian', 'shelter')
    -- Citizens can see verified shelters/vets or rescuers assigned to their cases
    OR role IN ('shelter', 'veterinarian')
    OR EXISTS (
        SELECT 1 FROM public.rescue_cases rc
        WHERE rc.reporter_id = auth.uid() AND rc.rescuer_id = public.users.id
    )
);

DROP POLICY IF EXISTS "users_insert_self" ON public.users;
CREATE POLICY "users_insert_self" ON public.users FOR INSERT TO authenticated
WITH CHECK (id = auth.uid() AND role <> 'admin');

DROP POLICY IF EXISTS "users_update_self_or_admin" ON public.users;
CREATE POLICY "users_update_self_or_admin" ON public.users FOR UPDATE TO authenticated
USING (id = auth.uid() OR public.is_admin())
WITH CHECK (id = auth.uid() OR public.is_admin());

-- ANIMALS policies
DROP POLICY IF EXISTS "animals_select_policy" ON public.animals;
CREATE POLICY "animals_select_policy" ON public.animals FOR SELECT TO authenticated
USING (
    is_available_for_adoption = true
    OR shelter_id = auth.uid()
    OR public.is_admin()
    OR public.current_user_role() IN ('rescuer', 'veterinarian', 'shelter')
    OR EXISTS (
        SELECT 1 FROM public.rescue_cases rc
        WHERE rc.animal_id = public.animals.id AND rc.reporter_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "animals_insert_auth" ON public.animals;
CREATE POLICY "animals_insert_auth" ON public.animals FOR INSERT TO authenticated
WITH CHECK (
    public.is_admin()
    OR shelter_id IS NULL
    OR shelter_id = auth.uid()
);

DROP POLICY IF EXISTS "animals_update_policy" ON public.animals;
CREATE POLICY "animals_update_policy" ON public.animals FOR UPDATE TO authenticated
USING (
    public.is_admin()
    OR shelter_id = auth.uid()
    OR public.current_user_role() IN ('veterinarian', 'shelter')
    OR EXISTS (
        SELECT 1 FROM public.rescue_cases rc
        WHERE rc.animal_id = public.animals.id AND (rc.rescuer_id = auth.uid() OR rc.reporter_id = auth.uid())
    )
);

-- RESCUE_CASES policies
DROP POLICY IF EXISTS "rescue_cases_select_policy" ON public.rescue_cases;
CREATE POLICY "rescue_cases_select_policy" ON public.rescue_cases FOR SELECT TO authenticated
USING (
    reporter_id = auth.uid()
    OR rescuer_id = auth.uid()
    OR vet_id = auth.uid()
    OR shelter_id = auth.uid()
    OR public.is_admin()
    OR (
        public.current_user_role() = 'rescuer'
        AND status IN ('pending', 'reported', 'verified', 'assigned')
    )
    OR (
        public.current_user_role() = 'veterinarian'
        AND status IN ('rescued', 'medical', 'completed')
    )
    OR (
        public.current_user_role() = 'shelter'
        AND status IN ('rescued', 'medical', 'completed')
    )
);

DROP POLICY IF EXISTS "rescue_cases_insert_policy" ON public.rescue_cases;
CREATE POLICY "rescue_cases_insert_policy" ON public.rescue_cases FOR INSERT TO authenticated
WITH CHECK (reporter_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "rescue_cases_update_policy" ON public.rescue_cases;
CREATE POLICY "rescue_cases_update_policy" ON public.rescue_cases FOR UPDATE TO authenticated
USING (
    public.is_admin()
    OR reporter_id = auth.uid()
    OR rescuer_id = auth.uid()
    OR vet_id = auth.uid()
    OR shelter_id = auth.uid()
    OR (
        public.current_user_role() = 'rescuer'
        AND rescuer_id IS NULL
        AND status IN ('pending', 'reported', 'verified')
    )
    OR (
        public.current_user_role() = 'veterinarian'
        AND status IN ('rescued', 'medical')
    )
);

-- SHELTERS policies
DROP POLICY IF EXISTS "shelters_select_all_auth" ON public.shelters;
CREATE POLICY "shelters_select_all_auth" ON public.shelters FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "shelters_insert_owner" ON public.shelters;
CREATE POLICY "shelters_insert_owner" ON public.shelters FOR INSERT TO authenticated
WITH CHECK (owner_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "shelters_update_owner_or_admin" ON public.shelters;
CREATE POLICY "shelters_update_owner_or_admin" ON public.shelters FOR UPDATE TO authenticated
USING (owner_id = auth.uid() OR public.is_admin());

-- RESCUE_ASSIGNMENTS policies
DROP POLICY IF EXISTS "assignments_select_policy" ON public.rescue_assignments;
CREATE POLICY "assignments_select_policy" ON public.rescue_assignments FOR SELECT TO authenticated
USING (
    rescuer_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
        SELECT 1 FROM public.rescue_cases rc
        WHERE rc.id = case_id AND rc.reporter_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "assignments_insert_policy" ON public.rescue_assignments;
CREATE POLICY "assignments_insert_policy" ON public.rescue_assignments FOR INSERT TO authenticated
WITH CHECK (rescuer_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "assignments_update_policy" ON public.rescue_assignments;
CREATE POLICY "assignments_update_policy" ON public.rescue_assignments FOR UPDATE TO authenticated
USING (rescuer_id = auth.uid() OR public.is_admin());

-- MEDICAL_RECORDS policies (Restricted to authorized clinical/shelter/admin roles)
DROP POLICY IF EXISTS "medical_select_policy" ON public.medical_records;
CREATE POLICY "medical_select_policy" ON public.medical_records FOR SELECT TO authenticated
USING (
    vet_id = auth.uid()
    OR public.is_admin()
    OR public.current_user_role() = 'veterinarian'
    OR EXISTS (
        SELECT 1 FROM public.animals a
        WHERE a.id = public.medical_records.animal_id AND a.shelter_id = auth.uid()
    )
    OR EXISTS (
        SELECT 1 FROM public.rescue_cases rc
        WHERE rc.id = public.medical_records.case_id AND rc.reporter_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "medical_insert_vet_admin" ON public.medical_records;
CREATE POLICY "medical_insert_vet_admin" ON public.medical_records FOR INSERT TO authenticated
WITH CHECK (
    (public.current_user_role() = 'veterinarian' AND vet_id = auth.uid())
    OR public.is_admin()
);

DROP POLICY IF EXISTS "medical_update_vet_admin" ON public.medical_records;
CREATE POLICY "medical_update_vet_admin" ON public.medical_records FOR UPDATE TO authenticated
USING (vet_id = auth.uid() OR public.is_admin());

-- VACCINATIONS policies
DROP POLICY IF EXISTS "vaccinations_select_policy" ON public.vaccinations;
CREATE POLICY "vaccinations_select_policy" ON public.vaccinations FOR SELECT TO authenticated
USING (
    public.is_admin()
    OR public.current_user_role() IN ('veterinarian', 'shelter')
    OR EXISTS (
        SELECT 1 FROM public.animals a
        WHERE a.id = public.vaccinations.animal_id AND a.is_available_for_adoption = true
    )
);

DROP POLICY IF EXISTS "vaccinations_insert_policy" ON public.vaccinations;
CREATE POLICY "vaccinations_insert_policy" ON public.vaccinations FOR INSERT TO authenticated
WITH CHECK (public.current_user_role() IN ('veterinarian', 'shelter') OR public.is_admin());

-- ADOPTION_APPLICATIONS policies
DROP POLICY IF EXISTS "adoptions_select_policy" ON public.adoption_applications;
CREATE POLICY "adoptions_select_policy" ON public.adoption_applications FOR SELECT TO authenticated
USING (
    applicant_id = auth.uid()
    OR shelter_id = auth.uid()
    OR public.is_admin()
    OR public.current_user_role() = 'shelter'
);

DROP POLICY IF EXISTS "adoptions_insert_applicant" ON public.adoption_applications;
CREATE POLICY "adoptions_insert_applicant" ON public.adoption_applications FOR INSERT TO authenticated
WITH CHECK (applicant_id = auth.uid());

DROP POLICY IF EXISTS "adoptions_update_policy" ON public.adoption_applications;
CREATE POLICY "adoptions_update_policy" ON public.adoption_applications FOR UPDATE TO authenticated
USING (
    applicant_id = auth.uid()
    OR shelter_id = auth.uid()
    OR public.is_admin()
    OR public.current_user_role() = 'shelter'
);

-- ANIMAL_TRANSFERS policies
DROP POLICY IF EXISTS "transfers_select_policy" ON public.animal_transfers;
CREATE POLICY "transfers_select_policy" ON public.animal_transfers FOR SELECT TO authenticated
USING (
    requested_by = auth.uid()
    OR from_shelter_id = auth.uid()
    OR to_shelter_id = auth.uid()
    OR public.is_admin()
);

DROP POLICY IF EXISTS "transfers_insert_policy" ON public.animal_transfers;
CREATE POLICY "transfers_insert_policy" ON public.animal_transfers FOR INSERT TO authenticated
WITH CHECK (public.current_user_role() IN ('shelter', 'admin') AND requested_by = auth.uid());

DROP POLICY IF EXISTS "transfers_update_policy" ON public.animal_transfers;
CREATE POLICY "transfers_update_policy" ON public.animal_transfers FOR UPDATE TO authenticated
USING (to_shelter_id = auth.uid() OR from_shelter_id = auth.uid() OR public.is_admin());

-- NOTIFICATIONS policies
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own" ON public.notifications FOR SELECT TO authenticated
USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "notifications_insert_auth" ON public.notifications;
CREATE POLICY "notifications_insert_auth" ON public.notifications FOR INSERT TO authenticated
WITH CHECK (public.is_admin() OR public.current_user_role() IN ('rescuer', 'veterinarian', 'shelter', 'citizen'));

DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
CREATE POLICY "notifications_update_own" ON public.notifications FOR UPDATE TO authenticated
USING (user_id = auth.uid() OR public.is_admin());

-- FEEDBACK policies
DROP POLICY IF EXISTS "feedback_select_policy" ON public.feedback;
CREATE POLICY "feedback_select_policy" ON public.feedback FOR SELECT TO authenticated
USING (user_id = auth.uid() OR rescuer_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "feedback_insert_own" ON public.feedback;
CREATE POLICY "feedback_insert_own" ON public.feedback FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

-- RESCUE_MESSAGES policies (only participants + admin)
DROP POLICY IF EXISTS "messages_select_participants" ON public.rescue_messages;
CREATE POLICY "messages_select_participants" ON public.rescue_messages FOR SELECT TO authenticated
USING (
    public.is_admin()
    OR EXISTS (
        SELECT 1 FROM public.rescue_cases rc
        WHERE rc.id = public.rescue_messages.case_id
          AND (rc.reporter_id = auth.uid() OR rc.rescuer_id = auth.uid() OR rc.vet_id = auth.uid() OR rc.shelter_id = auth.uid())
    )
);

DROP POLICY IF EXISTS "messages_insert_participants" ON public.rescue_messages;
CREATE POLICY "messages_insert_participants" ON public.rescue_messages FOR INSERT TO authenticated
WITH CHECK (
    sender_id = auth.uid()
    AND (
        public.is_admin()
        OR EXISTS (
            SELECT 1 FROM public.rescue_cases rc
            WHERE rc.id = public.rescue_messages.case_id
              AND (rc.reporter_id = auth.uid() OR rc.rescuer_id = auth.uid() OR rc.vet_id = auth.uid() OR rc.shelter_id = auth.uid())
        )
    )
);

-- AUDIT_LOGS policies (Admin read-only; inserts via triggers or admin)
DROP POLICY IF EXISTS "audit_logs_admin_select" ON public.audit_logs;
CREATE POLICY "audit_logs_admin_select" ON public.audit_logs FOR SELECT TO authenticated
USING (public.is_admin());

DROP POLICY IF EXISTS "audit_logs_insert_auth" ON public.audit_logs;
CREATE POLICY "audit_logs_insert_auth" ON public.audit_logs FOR INSERT TO authenticated
WITH CHECK (public.is_admin() OR actor_id = auth.uid());

-- DONATIONS policies
DROP POLICY IF EXISTS "donations_select_own_or_admin" ON public.donations;
CREATE POLICY "donations_select_own_or_admin" ON public.donations FOR SELECT TO authenticated
USING (donor_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "donations_insert_own" ON public.donations;
CREATE POLICY "donations_insert_own" ON public.donations FOR INSERT TO authenticated
WITH CHECK (donor_id = auth.uid() OR donor_id IS NULL);

-- VOLUNTEER_APPLICATIONS policies
DROP POLICY IF EXISTS "volunteers_select_policy" ON public.volunteer_applications;
CREATE POLICY "volunteers_select_policy" ON public.volunteer_applications FOR SELECT TO authenticated
USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "volunteers_insert_own" ON public.volunteer_applications;
CREATE POLICY "volunteers_insert_own" ON public.volunteer_applications FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "volunteers_update_admin" ON public.volunteer_applications;
CREATE POLICY "volunteers_update_admin" ON public.volunteer_applications FOR UPDATE TO authenticated
USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 18. SUPABASE STORAGE BUCKETS & SECURE POLICIES
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    ('rescue-media', 'rescue-media', true, 26214400, ARRAY['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']),
    ('animal-photos', 'animal-photos', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']),
    ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
    ('medical-docs', 'medical-docs', false, 15728640, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- Storage RLS
DROP POLICY IF EXISTS "rescue_media_public_read" ON storage.objects;
CREATE POLICY "rescue_media_public_read" ON storage.objects FOR SELECT
USING (bucket_id IN ('rescue-media', 'animal-photos', 'avatars'));

DROP POLICY IF EXISTS "rescue_media_auth_upload" ON storage.objects;
CREATE POLICY "rescue_media_auth_upload" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id IN ('rescue-media', 'animal-photos'));

DROP POLICY IF EXISTS "avatars_owner_upload" ON storage.objects;
CREATE POLICY "avatars_owner_upload" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::TEXT);

DROP POLICY IF EXISTS "avatars_owner_update" ON storage.objects;
CREATE POLICY "avatars_owner_update" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::TEXT);

DROP POLICY IF EXISTS "medical_docs_authorized_read" ON storage.objects;
CREATE POLICY "medical_docs_authorized_read" ON storage.objects FOR SELECT TO authenticated
USING (
    bucket_id = 'medical-docs'
    AND (public.is_admin() OR public.current_user_role() IN ('veterinarian', 'shelter'))
);

DROP POLICY IF EXISTS "medical_docs_authorized_upload" ON storage.objects;
CREATE POLICY "medical_docs_authorized_upload" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
    bucket_id = 'medical-docs'
    AND (public.is_admin() OR public.current_user_role() = 'veterinarian')
);

-- ----------------------------------------------------------------------------
-- 19. ENABLE REALTIME PUBLICATION (idempotent)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY['rescue_cases', 'notifications', 'rescue_messages', 'adoption_applications']
    LOOP
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tbl
        ) THEN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', tbl);
        END IF;
    END LOOP;
END $$;


-- ============================================================================
-- Save the Paws â€” Role Handoffs, Notifications & Realtime Triggers
-- Migration: 20261222000000_role_handoffs_and_notifications.sql
--
-- SAFETY NOTES:
--   * Idempotent & additive: NEVER drops tables or deletes existing data.
--   * Automates cross-role notifications server-side so both web-app and
--     mobile-app stay synchronized without client-side duplication.
-- ============================================================================

-- 1. Enable Realtime on animal_transfers & medical_records (idempotent)
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY['animal_transfers', 'medical_records', 'donations', 'volunteer_applications']
    LOOP
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tbl
        ) THEN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', tbl);
        END IF;
    END LOOP;
END $$;

-- 2. Rescue Case Lifecycle & Handoff Notifications
CREATE OR REPLACE FUNCTION public.notify_on_rescue_case_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    target_user RECORD;
    code_label TEXT;
BEGIN
    code_label := COALESCE(NEW.report_code, NEW.id);

    IF TG_OP = 'INSERT' THEN
        -- Notify available rescuers and active admins of new SOS / rescue report
        FOR target_user IN
            SELECT id FROM public.users
            WHERE is_active = true
              AND id <> NEW.reporter_id
              AND (
                  (role = 'rescuer' AND is_available = true)
                  OR role = 'admin'
              )
        LOOP
            INSERT INTO public.notifications (user_id, title, body, type, related_case_id)
            VALUES (
                target_user.id,
                'New Rescue Alert (' || UPPER(NEW.emergency_level) || ')',
                'Case ' || code_label || ' reported at ' || NEW.location_address || '.',
                'emergency',
                NEW.id
            );
        END LOOP;
        RETURN NEW;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        -- Rescuer assigned
        IF NEW.rescuer_id IS NOT NULL AND NEW.rescuer_id IS DISTINCT FROM OLD.rescuer_id THEN
            IF NEW.rescuer_id <> COALESCE(auth.uid(), NEW.rescuer_id) THEN
                INSERT INTO public.notifications (user_id, title, body, type, related_case_id)
                VALUES (
                    NEW.rescuer_id,
                    'New Rescue Assigned',
                    'You have been assigned to rescue case ' || code_label || '.',
                    'assignment',
                    NEW.id
                );
            END IF;
        END IF;

        -- Veterinarian referral
        IF NEW.vet_id IS NOT NULL AND NEW.vet_id IS DISTINCT FROM OLD.vet_id THEN
            INSERT INTO public.notifications (user_id, title, body, type, related_case_id)
            VALUES (
                NEW.vet_id,
                'New Medical Referral',
                'Rescue case ' || code_label || ' has been referred for veterinary care.',
                'medical',
                NEW.id
            );
        END IF;

        -- Shelter handoff
        IF NEW.shelter_id IS NOT NULL AND NEW.shelter_id IS DISTINCT FROM OLD.shelter_id THEN
            INSERT INTO public.notifications (user_id, title, body, type, related_case_id)
            VALUES (
                NEW.shelter_id,
                'Incoming Shelter Handoff',
                'Rescue case ' || code_label || ' has been assigned to your shelter for intake.',
                'info',
                NEW.id
            );
        END IF;

        -- Status update notification to citizen reporter
        IF NEW.status IS DISTINCT FROM OLD.status AND NEW.reporter_id <> COALESCE(auth.uid(), '00000000-0000-0000-0000-000000000000'::UUID) THEN
            INSERT INTO public.notifications (user_id, title, body, type, related_case_id)
            VALUES (
                NEW.reporter_id,
                'Rescue Status Updated',
                'Case ' || code_label || ' is now "' || NEW.status || '".',
                'status_update',
                NEW.id
            );
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_rescue_case_events ON public.rescue_cases;
CREATE TRIGGER trg_notify_rescue_case_events
    AFTER INSERT OR UPDATE ON public.rescue_cases
    FOR EACH ROW EXECUTE FUNCTION public.notify_on_rescue_case_change();

-- 3. Adoption Application Notifications
CREATE OR REPLACE FUNCTION public.notify_on_adoption_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.shelter_id IS NOT NULL THEN
            INSERT INTO public.notifications (user_id, title, body, type)
            VALUES (
                NEW.shelter_id,
                'New Adoption Application',
                'A citizen submitted an adoption application for one of your animals.',
                'adoption'
            );
        END IF;
    ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
        INSERT INTO public.notifications (user_id, title, body, type)
        VALUES (
            NEW.applicant_id,
            'Adoption Application ' || UPPER(NEW.status),
            'Your adoption application status is now "' || NEW.status || '".',
            'adoption'
        );
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_adoption_events ON public.adoption_applications;
CREATE TRIGGER trg_notify_adoption_events
    AFTER INSERT OR UPDATE ON public.adoption_applications
    FOR EACH ROW EXECUTE FUNCTION public.notify_on_adoption_change();

-- 4. Animal Transfer Notifications
CREATE OR REPLACE FUNCTION public.notify_on_transfer_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.notifications (user_id, title, body, type)
        VALUES (
            NEW.to_shelter_id,
            'Animal Transfer Request',
            'Another shelter has requested to transfer an animal to your care.',
            'info'
        );
    ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
        INSERT INTO public.notifications (user_id, title, body, type)
        VALUES (
            NEW.requested_by,
            'Transfer Request ' || UPPER(NEW.status),
            'Your animal transfer request has been ' || NEW.status || '.',
            'status_update'
        );
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_transfer_events ON public.animal_transfers;
CREATE TRIGGER trg_notify_transfer_events
    AFTER INSERT OR UPDATE ON public.animal_transfers
    FOR EACH ROW EXECUTE FUNCTION public.notify_on_transfer_change();


-- ============================================================================
-- Save the Paws â€” Grant Data API Role Privileges (Supabase Cloud Default Fix)
-- Migration: 20261222010000_grant_api_roles.sql
--
-- Fixes: "permission denied for table users" (42501) when Supabase's
-- auto_expose_new_tables is disabled and SQL-created tables lack explicit
-- Postgres GRANTs for `authenticated` / `anon`.
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Authenticated users rely on strict Row Level Security (RLS) on every table
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

-- Anonymous users may only read public adoptable animals & verified shelters (still RLS-filtered)
GRANT SELECT ON public.animals, public.shelters TO anon;

-- Sequences & helper functions
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;


-- ============================================================================
-- Save the Paws â€” Strict Verified-Role RLS & Atomic Transactional RPCs
-- Migration: 20261222020000_strict_verified_rls_and_atomic_rpcs.sql
--
-- SAFETY NOTES:
--   * Idempotent & non-destructive: NEVER drops tables or deletes existing data.
--   * Enforces `is_verified_role(...)` on staff write policies so unverified or
--     deactivated staff cannot perform protected operations.
--   * Adds atomic PostgreSQL RPCs for multi-table workflows:
--       1. accept_rescue_mission
--       2. handoff_case_to_shelter
--       3. review_adoption_decision
--       4. respond_animal_transfer
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. STRICT VERIFIED-ROLE RLS POLICIES
-- ----------------------------------------------------------------------------

-- Rescue cases update: unverified/deactivated staff cannot update cases
DROP POLICY IF EXISTS "rescue_cases_update_policy" ON public.rescue_cases;
CREATE POLICY "rescue_cases_update_policy" ON public.rescue_cases FOR UPDATE TO authenticated
USING (
    public.is_admin()
    OR reporter_id = auth.uid()
    OR (rescuer_id = auth.uid() AND public.is_verified_role(ARRAY['rescuer']))
    OR (vet_id = auth.uid() AND public.is_verified_role(ARRAY['veterinarian']))
    OR (shelter_id = auth.uid() AND public.is_verified_role(ARRAY['shelter']))
    OR (
        public.is_verified_role(ARRAY['rescuer'])
        AND rescuer_id IS NULL
        AND status IN ('pending', 'reported', 'verified')
    )
    OR (
        public.is_verified_role(ARRAY['veterinarian'])
        AND status IN ('rescued', 'medical')
    )
    OR (
        public.is_verified_role(ARRAY['shelter'])
        AND status IN ('rescued', 'medical')
    )
);

-- Medical records: only verified veterinarians or admins can insert/update
DROP POLICY IF EXISTS "medical_insert_vet_admin" ON public.medical_records;
CREATE POLICY "medical_insert_vet_admin" ON public.medical_records FOR INSERT TO authenticated
WITH CHECK (
    (public.is_verified_role(ARRAY['veterinarian']) AND vet_id = auth.uid())
    OR public.is_admin()
);

DROP POLICY IF EXISTS "medical_update_vet_admin" ON public.medical_records;
CREATE POLICY "medical_update_vet_admin" ON public.medical_records FOR UPDATE TO authenticated
USING (
    (public.is_verified_role(ARRAY['veterinarian']) AND vet_id = auth.uid())
    OR public.is_admin()
);

-- Vaccinations: only verified veterinarians, verified shelters, or admins
DROP POLICY IF EXISTS "vaccinations_insert_policy" ON public.vaccinations;
CREATE POLICY "vaccinations_insert_policy" ON public.vaccinations FOR INSERT TO authenticated
WITH CHECK (
    public.is_verified_role(ARRAY['veterinarian', 'shelter'])
    OR public.is_admin()
);

-- Adoption applications: applicants can update only their own (e.g. withdraw);
-- only verified shelters or admins can review
DROP POLICY IF EXISTS "adoptions_update_policy" ON public.adoption_applications;
CREATE POLICY "adoptions_update_policy" ON public.adoption_applications FOR UPDATE TO authenticated
USING (
    applicant_id = auth.uid()
    OR (public.is_verified_role(ARRAY['shelter']) AND (shelter_id = auth.uid() OR shelter_id IS NULL))
    OR public.is_admin()
);

-- Animal transfers: only verified shelters or admins
DROP POLICY IF EXISTS "transfers_insert_policy" ON public.animal_transfers;
CREATE POLICY "transfers_insert_policy" ON public.animal_transfers FOR INSERT TO authenticated
WITH CHECK (
    public.is_verified_role(ARRAY['shelter', 'admin'])
    AND requested_by = auth.uid()
);

DROP POLICY IF EXISTS "transfers_update_policy" ON public.animal_transfers;
CREATE POLICY "transfers_update_policy" ON public.animal_transfers FOR UPDATE TO authenticated
USING (
    (public.is_verified_role(ARRAY['shelter']) AND (to_shelter_id = auth.uid() OR from_shelter_id = auth.uid()))
    OR public.is_admin()
);

-- Storage: restrict private medical-docs to verified clinical/shelter/admin roles
DROP POLICY IF EXISTS "medical_docs_authorized_read" ON storage.objects;
CREATE POLICY "medical_docs_authorized_read" ON storage.objects FOR SELECT TO authenticated
USING (
    bucket_id = 'medical-docs'
    AND (public.is_admin() OR public.is_verified_role(ARRAY['veterinarian', 'shelter']))
);

DROP POLICY IF EXISTS "medical_docs_authorized_upload" ON storage.objects;
CREATE POLICY "medical_docs_authorized_upload" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
    bucket_id = 'medical-docs'
    AND (public.is_admin() OR public.is_verified_role(ARRAY['veterinarian']))
);

-- ----------------------------------------------------------------------------
-- 2. ATOMIC TRANSACTIONAL RPCs FOR MULTI-TABLE WORKFLOWS
-- ----------------------------------------------------------------------------

-- 2A. Atomic Rescue Mission Acceptance (prevents race condition / double assignment)
CREATE OR REPLACE FUNCTION public.accept_rescue_mission(p_case_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_case public.rescue_cases%ROWTYPE;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    IF NOT (public.is_verified_role(ARRAY['rescuer']) OR public.is_admin()) THEN
        RAISE EXCEPTION 'Only verified rescuers or administrators can accept rescue missions.';
    END IF;

    SELECT * INTO v_case
    FROM public.rescue_cases
    WHERE id = p_case_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Rescue case not found.';
    END IF;

    IF v_case.rescuer_id IS NOT NULL THEN
        RAISE EXCEPTION 'This rescue case has already been accepted by another rescuer.';
    END IF;

    IF v_case.status NOT IN ('pending', 'reported', 'verified') THEN
        RAISE EXCEPTION 'Rescue case is not open for acceptance (current status: %).', v_case.status;
    END IF;

    UPDATE public.rescue_cases
    SET rescuer_id = v_uid,
        status = 'accepted',
        assigned_at = NOW(),
        accepted_at = NOW()
    WHERE id = p_case_id;

    INSERT INTO public.rescue_assignments (case_id, rescuer_id, assigned_by, status, responded_at)
    VALUES (p_case_id, v_uid, v_uid, 'accepted', NOW());
END;
$$;

-- 2B. Atomic Case Handoff to Shelter (updates rescue_cases + animals in one txn)
CREATE OR REPLACE FUNCTION public.handoff_case_to_shelter(
    p_case_id TEXT,
    p_shelter_user_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_case public.rescue_cases%ROWTYPE;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    SELECT * INTO v_case
    FROM public.rescue_cases
    WHERE id = p_case_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Rescue case not found.';
    END IF;

    IF NOT (
        public.is_admin()
        OR (v_case.rescuer_id = v_uid AND public.is_verified_role(ARRAY['rescuer']))
        OR public.is_verified_role(ARRAY['veterinarian'])
    ) THEN
        RAISE EXCEPTION 'Not authorized to hand off this case to a shelter.';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.users
        WHERE id = p_shelter_user_id AND role = 'shelter' AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Target shelter account is invalid or inactive.';
    END IF;

    UPDATE public.rescue_cases
    SET shelter_id = p_shelter_user_id
    WHERE id = p_case_id;

    UPDATE public.animals
    SET shelter_id = p_shelter_user_id,
        status = 'In Shelter',
        intake_date = COALESCE(intake_date, NOW())
    WHERE id = v_case.animal_id;
END;
$$;

-- 2C. Atomic Adoption Decision (approves/rejects application + updates animal & competing apps)
CREATE OR REPLACE FUNCTION public.review_adoption_decision(
    p_application_id UUID,
    p_decision TEXT,
    p_notes TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_app public.adoption_applications%ROWTYPE;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    IF p_decision NOT IN ('approved', 'rejected') THEN
        RAISE EXCEPTION 'Invalid decision. Must be approved or rejected.';
    END IF;

    IF NOT (public.is_verified_role(ARRAY['shelter']) OR public.is_admin()) THEN
        RAISE EXCEPTION 'Only verified shelters or administrators can review adoption applications.';
    END IF;

    SELECT * INTO v_app
    FROM public.adoption_applications
    WHERE id = p_application_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Adoption application not found.';
    END IF;

    IF NOT public.is_admin() AND v_app.shelter_id IS NOT NULL AND v_app.shelter_id <> v_uid THEN
        RAISE EXCEPTION 'You can only review applications assigned to your shelter.';
    END IF;

    UPDATE public.adoption_applications
    SET status = p_decision,
        review_notes = COALESCE(p_notes, review_notes),
        reviewed_by = v_uid
    WHERE id = p_application_id;

    IF p_decision = 'approved' THEN
        UPDATE public.animals
        SET status = 'Adopted',
            is_available_for_adoption = false
        WHERE id = v_app.animal_id;

        UPDATE public.adoption_applications
        SET status = 'rejected',
            review_notes = COALESCE(review_notes, 'Another application for this animal was approved.'),
            reviewed_by = v_uid
        WHERE animal_id = v_app.animal_id
          AND id <> p_application_id
          AND status IN ('pending', 'under_review');
    END IF;
END;
$$;

-- 2D. Atomic Animal Transfer Response (updates transfer + moves animal shelter_id)
CREATE OR REPLACE FUNCTION public.respond_animal_transfer(
    p_transfer_id UUID,
    p_decision TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_tr public.animal_transfers%ROWTYPE;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    IF p_decision NOT IN ('approved', 'rejected') THEN
        RAISE EXCEPTION 'Invalid transfer decision.';
    END IF;

    SELECT * INTO v_tr
    FROM public.animal_transfers
    WHERE id = p_transfer_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Transfer request not found.';
    END IF;

    IF NOT (public.is_admin() OR (v_tr.to_shelter_id = v_uid AND public.is_verified_role(ARRAY['shelter']))) THEN
        RAISE EXCEPTION 'Only the receiving verified shelter or an administrator can respond to this transfer.';
    END IF;

    UPDATE public.animal_transfers
    SET status = p_decision
    WHERE id = p_transfer_id;

    IF p_decision = 'approved' THEN
        UPDATE public.animals
        SET shelter_id = v_tr.to_shelter_id,
            status = 'In Shelter'
        WHERE id = v_tr.animal_id;
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_rescue_mission(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.handoff_case_to_shelter(TEXT, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.review_adoption_decision(UUID, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.respond_animal_transfer(UUID, TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.accept_rescue_mission(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.handoff_case_to_shelter(TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_adoption_decision(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_animal_transfer(UUID, TEXT) TO authenticated;

