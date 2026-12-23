-- ============================================================================
-- Save the Paws — Strict Verified-Role RLS & Atomic Transactional RPCs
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
