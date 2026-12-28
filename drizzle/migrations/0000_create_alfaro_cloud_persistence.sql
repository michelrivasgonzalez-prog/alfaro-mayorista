CREATE TABLE public.business_states (
  user_id uuid PRIMARY KEY,
  data jsonb NOT NULL,
  version bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.business_states TO authenticated;
GRANT ALL ON public.business_states TO service_role;
ALTER TABLE public.business_states ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Cada usuario lee su estado"
ON public.business_states FOR SELECT TO authenticated
USING (user_id = (select auth.uid()));

CREATE POLICY "Cada usuario crea su estado"
ON public.business_states FOR INSERT TO authenticated
WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Cada usuario actualiza su estado"
ON public.business_states FOR UPDATE TO authenticated
USING (user_id = (select auth.uid()))
WITH CHECK (user_id = (select auth.uid()));

CREATE TABLE public.operation_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  operation text NOT NULL,
  entity_id text,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX operation_logs_user_created_idx ON public.operation_logs (user_id, created_at DESC);

GRANT SELECT, INSERT ON public.operation_logs TO authenticated;
GRANT ALL ON public.operation_logs TO service_role;
ALTER TABLE public.operation_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Cada usuario lee su historial"
ON public.operation_logs FOR SELECT TO authenticated
USING (user_id = (select auth.uid()));

CREATE POLICY "Cada usuario registra su historial"
ON public.operation_logs FOR INSERT TO authenticated
WITH CHECK (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.save_business_state(
  p_data jsonb,
  p_operation text,
  p_entity_id text DEFAULT NULL,
  p_reason text DEFAULT NULL,
  p_expected_version bigint DEFAULT 0
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_version bigint;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para guardar datos.';
  END IF;

  IF p_data IS NULL OR p_operation IS NULL OR length(trim(p_operation)) = 0 THEN
    RAISE EXCEPTION 'Los datos o la operación no son válidos.';
  END IF;

  INSERT INTO public.business_states (user_id, data, version)
  VALUES (v_user_id, p_data, 1)
  ON CONFLICT (user_id) DO UPDATE
    SET data = EXCLUDED.data,
        version = public.business_states.version + 1,
        updated_at = now()
    WHERE public.business_states.version = p_expected_version
  RETURNING version INTO v_version;

  IF v_version IS NULL THEN
    RAISE EXCEPTION 'Los datos cambiaron en otra sesión. Recarga antes de continuar.';
  END IF;

  INSERT INTO public.operation_logs (user_id, operation, entity_id, reason)
  VALUES (v_user_id, p_operation, p_entity_id, p_reason);

  RETURN v_version;
END;
$$;

REVOKE ALL ON FUNCTION public.save_business_state(jsonb, text, text, text, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_business_state(jsonb, text, text, text, bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_business_state(jsonb, text, text, text, bigint) TO service_role;