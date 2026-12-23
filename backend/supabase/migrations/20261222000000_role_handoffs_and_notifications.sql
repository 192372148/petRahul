-- ============================================================================
-- Save the Paws — Role Handoffs, Notifications & Realtime Triggers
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
