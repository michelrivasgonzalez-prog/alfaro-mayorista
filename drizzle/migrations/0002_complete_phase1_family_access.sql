CREATE OR REPLACE FUNCTION public.assign_family_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
BEGIN
  SELECT name INTO v_name
  FROM public.admin_accounts
  WHERE lower(email) = lower(NEW.email);

  IF v_name IS NULL THEN
    IF TG_OP = 'INSERT' THEN
      RAISE EXCEPTION 'Solo los correos autorizados de Geuris y Yanitza pueden crear una cuenta.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.email_confirmed_at IS NOT NULL THEN
    INSERT INTO public.profiles(id, display_name)
    VALUES (NEW.id, v_name)
    ON CONFLICT (id) DO UPDATE SET display_name = EXCLUDED.display_name;

    INSERT INTO public.user_roles(user_id, role)
    VALUES (NEW.id, 'admin')
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.read_shared_business()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_state jsonb;
  v_settings public.business_settings;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acceso administrativo no autorizado.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_settings FROM public.business_settings WHERE id = 1;
  v_state = jsonb_build_object(
    'version', 1,
    'mode', 'real',
    'settings', jsonb_build_object('businessName', v_settings.business_name, 'allowNegativeStock', false),
    'currentRate', v_settings.current_rate
  );
  v_state = v_state || jsonb_build_object('suppliers', COALESCE((SELECT jsonb_agg(t.data ORDER BY t.created_at, t.id) FROM public.suppliers t), '[]'::jsonb));
  v_state = v_state || jsonb_build_object('clients', COALESCE((SELECT jsonb_agg(t.data ORDER BY t.created_at, t.id) FROM public.clients t), '[]'::jsonb));
  v_state = v_state || jsonb_build_object('products', COALESCE((SELECT jsonb_agg(t.data ORDER BY t.created_at, t.id) FROM public.products t), '[]'::jsonb));
  v_state = v_state || jsonb_build_object('cashBoxes', COALESCE(
    (SELECT jsonb_agg(t.data ORDER BY t.created_at, t.id) FROM public.cash_boxes t),
    jsonb_build_array(jsonb_build_object('id', 'caja-1', 'name', 'Caja 1', 'isDefault', true, 'active', true))
  ));
  v_state = v_state || jsonb_build_object('entries', COALESCE((SELECT jsonb_agg(t.data || jsonb_build_object('lines', COALESCE((SELECT jsonb_agg(l.data ORDER BY l.line_number) FROM public.entry_lines l WHERE l.document_id = t.id), '[]'::jsonb)) ORDER BY t.created_at, t.id) FROM public.goods_entries t), '[]'::jsonb));
  v_state = v_state || jsonb_build_object('sales', COALESCE((SELECT jsonb_agg(t.data || jsonb_build_object('lines', COALESCE((SELECT jsonb_agg(l.data ORDER BY l.line_number) FROM public.sale_lines l WHERE l.document_id = t.id), '[]'::jsonb)) ORDER BY t.created_at, t.id) FROM public.sales t), '[]'::jsonb));
  v_state = v_state || jsonb_build_object('orders', COALESCE((SELECT jsonb_agg(t.data || jsonb_build_object('lines', COALESCE((SELECT jsonb_agg(l.data ORDER BY l.line_number) FROM public.order_lines l WHERE l.document_id = t.id), '[]'::jsonb)) ORDER BY t.created_at, t.id) FROM public.orders t), '[]'::jsonb));
  v_state = v_state || jsonb_build_object('cashMovements', COALESCE((SELECT jsonb_agg(t.data ORDER BY t.created_at, t.id) FROM public.cash_movements t), '[]'::jsonb));
  v_state = v_state || jsonb_build_object('clientPayments', COALESCE((SELECT jsonb_agg(t.data ORDER BY t.created_at, t.id) FROM public.client_payments t), '[]'::jsonb));
  v_state = v_state || jsonb_build_object('supplierPayments', COALESCE((SELECT jsonb_agg(t.data ORDER BY t.created_at, t.id) FROM public.supplier_payments t), '[]'::jsonb));
  v_state = v_state || jsonb_build_object('expenses', COALESCE((SELECT jsonb_agg(t.data ORDER BY t.created_at, t.id) FROM public.expenses t), '[]'::jsonb));
  v_state = v_state || jsonb_build_object('cashCounts', COALESCE((SELECT jsonb_agg(t.data ORDER BY t.created_at, t.id) FROM public.cash_counts t), '[]'::jsonb));
  v_state = v_state || jsonb_build_object('exchangeRates', COALESCE((SELECT jsonb_agg(t.data ORDER BY t.created_at, t.id) FROM public.exchange_rates t), '[]'::jsonb));

  IF octet_length(v_state::text) > 2097152 THEN
    RAISE EXCEPTION 'El volumen requiere carga por páginas antes de continuar.';
  END IF;

  RETURN jsonb_build_object('state', v_state, 'version', v_settings.version);
END;
$$;