
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN auth.users u ON u.id=ur.user_id
    JOIN public.admin_accounts aa ON lower(aa.email)=lower(u.email)
    WHERE ur.user_id=_user_id AND ur.role=_role AND u.email_confirmed_at IS NOT NULL
  )
$$;
REVOKE ALL ON FUNCTION public.has_role(uuid,public.app_role) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.assign_family_admin()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_name text;
BEGIN
  SELECT name INTO v_name FROM public.admin_accounts WHERE lower(email)=lower(NEW.email);
  IF v_name IS NULL THEN
    IF TG_OP='INSERT' THEN
      RAISE EXCEPTION 'Solo los correos autorizados de Geuris y Yanitza pueden crear una cuenta.' USING ERRCODE='42501';
    END IF;
    DELETE FROM public.user_roles WHERE user_id=NEW.id;
    RETURN NEW;
  END IF;
  IF NEW.email_confirmed_at IS NULL THEN
    DELETE FROM public.user_roles WHERE user_id=NEW.id;
    RETURN NEW;
  END IF;
  INSERT INTO public.profiles(id,display_name) VALUES(NEW.id,v_name)
    ON CONFLICT(id) DO UPDATE SET display_name=EXCLUDED.display_name;
  INSERT INTO public.user_roles(user_id,role) VALUES(NEW.id,'admin')
    ON CONFLICT(user_id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.assign_family_admin() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS alfaro_assign_admin ON auth.users;
CREATE TRIGGER alfaro_assign_admin
AFTER INSERT OR UPDATE OF email,email_confirmed_at ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.assign_family_admin();
DELETE FROM public.user_roles ur
USING auth.users u
WHERE u.id=ur.user_id AND (
  u.email_confirmed_at IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.admin_accounts aa WHERE lower(aa.email)=lower(u.email)
  )
);


CREATE OR REPLACE FUNCTION public.validate_shared_business(p_data jsonb)
RETURNS void LANGUAGE plpgsql STABLE SET search_path=public AS $$
BEGIN
  IF jsonb_typeof(p_data->'settings') IS DISTINCT FROM 'object'
    OR length(trim(COALESCE(p_data->'settings'->>'businessName','')))=0
    OR p_data->'settings'->>'allowNegativeStock'<>'false'
    OR COALESCE((p_data->>'currentRate')::numeric,-1)<0 THEN
    RAISE EXCEPTION 'La configuración compartida no es válida.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_data->'products') j
    WHERE length(trim(COALESCE(j->>'name','')))=0
      OR COALESCE((j->>'unitsPerPresentation')::numeric,0)<=0
      OR COALESCE((j->>'stockPresentations')::numeric,-1)<0
      OR COALESCE((j->>'averageCostCUP')::numeric,-1)<0
      OR COALESCE((j->>'minStockPresentations')::numeric,-1)<0
      OR COALESCE((j->>'priceWholesaleCUP')::numeric,-1)<0
      OR (j->>'priceRetailCUP' IS NOT NULL AND (j->>'priceRetailCUP')::numeric<0)
      OR jsonb_typeof(j->'active') IS DISTINCT FROM 'boolean'
      OR jsonb_typeof(j->'allowFraction') IS DISTINCT FROM 'boolean'
      OR ((j->>'allowFraction')::boolean=false AND (j->>'stockPresentations')::numeric<>trunc((j->>'stockPresentations')::numeric))
  ) THEN RAISE EXCEPTION 'Hay productos con cantidades, costos o equivalencias no válidas.'; END IF;

  IF (SELECT count(*) FROM jsonb_array_elements(p_data->'cashBoxes') j WHERE (j->>'isDefault')::boolean AND (j->>'active')::boolean)<>1
    OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'cashBoxes') j WHERE (j->>'active')::boolean)
    OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'cashBoxes') j GROUP BY lower(trim(j->>'name')) HAVING count(*)>1) THEN
    RAISE EXCEPTION 'Debe existir una única caja predeterminada activa y nombres de caja distintos.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_data->'entries') e
    WHERE e->>'status' NOT IN ('borrador','confirmada','anulada')
      OR e->>'currency' NOT IN ('CUP','USD')
      OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'suppliers') s WHERE s->>'id'=e->>'supplierId')
      OR jsonb_typeof(e->'lines') IS DISTINCT FROM 'array' OR jsonb_array_length(e->'lines')=0
      OR COALESCE((e->>'total')::numeric,0)<=0
      OR COALESCE((e->>'paidAmount')::numeric,-1)<0
      OR COALESCE((e->>'balance')::numeric,-1)<0
      OR (e->>'currency'='CUP' AND (e->>'exchangeRate')::numeric<>1)
      OR (e->>'currency'='USD' AND COALESCE((e->>'exchangeRate')::numeric,-1)<0)
      OR (e->>'status'='confirmada' AND abs((e->>'total')::numeric-(e->>'paidAmount')::numeric-(e->>'balance')::numeric)>0.011)
      OR (e->>'status'='anulada' AND ((e->>'balance')::numeric<>0 OR length(trim(COALESCE(e->>'annulmentReason','')))=0))
      OR abs((e->>'total')::numeric-COALESCE((SELECT sum((l->>'total')::numeric) FROM jsonb_array_elements(e->'lines') l),0))>0.011
  ) THEN RAISE EXCEPTION 'Hay entradas con importes, monedas o estados inconsistentes.'; END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_data->'entries') e CROSS JOIN LATERAL jsonb_array_elements(e->'lines') l
    WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'products') p WHERE p->>'id'=l->>'productId')
      OR COALESCE((l->>'quantity')::numeric,0)<=0
      OR COALESCE((l->>'unitsPerPresentation')::numeric,0)<=0
      OR COALESCE((l->>'baseQuantity')::numeric,0)<=0
      OR COALESCE((l->>'unitCost')::numeric,0)<=0
      OR COALESCE((l->>'unitCostCUP')::numeric,-1)<0
      OR length(trim(COALESCE(l->>'presentation','')))=0
      OR length(trim(COALESCE(l->>'baseUnit','')))=0
      OR abs((l->>'baseQuantity')::numeric-(l->>'quantity')::numeric*(l->>'unitsPerPresentation')::numeric)>0.00001
      OR abs((l->>'total')::numeric-(l->>'quantity')::numeric*(l->>'unitCost')::numeric)>0.011
      OR abs((l->>'unitCostCUP')::numeric-(l->>'unitCost')::numeric*(e->>'exchangeRate')::numeric)>0.00002
  ) THEN RAISE EXCEPTION 'Cada entrada debe conservar presentación, unidad, equivalencia y costos válidos.'; END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_data->'sales') s
    WHERE s->>'status' NOT IN ('confirmada','anulada')
      OR s->>'type' NOT IN ('mayorista','detalle')
      OR s->>'currency' NOT IN ('CUP','USD')
      OR (s->>'clientId' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'clients') c WHERE c->>'id'=s->>'clientId'))
      OR jsonb_typeof(s->'lines') IS DISTINCT FROM 'array' OR jsonb_array_length(s->'lines')=0
      OR COALESCE((s->>'subtotal')::numeric,-1)<0 OR COALESCE((s->>'total')::numeric,-1)<0
      OR COALESCE((s->>'discount')::numeric,-1)<0 OR (s->>'discount')::numeric>(s->>'subtotal')::numeric
      OR COALESCE((s->>'paidAmount')::numeric,-1)<0 OR COALESCE((s->>'balance')::numeric,-1)<0
      OR abs((s->>'subtotal')::numeric-(s->>'discount')::numeric-(s->>'total')::numeric)>0.011
      OR abs((s->>'total')::numeric-(s->>'paidAmount')::numeric-(s->>'balance')::numeric)>0.011
      OR (s->>'currency'='CUP' AND (s->>'exchangeRate')::numeric<>1)
      OR (s->>'currency'='USD' AND COALESCE((s->>'exchangeRate')::numeric,0)<=0)
      OR ((s->>'balance')::numeric>0 AND (s->>'type'<>'mayorista' OR NOT EXISTS(
        SELECT 1 FROM jsonb_array_elements(p_data->'clients') c WHERE c->>'id'=s->>'clientId' AND c->>'type'='mayorista')))
      OR abs((s->>'subtotal')::numeric-COALESCE((SELECT sum((l->>'total')::numeric) FROM jsonb_array_elements(s->'lines') l),0))>0.011
  ) THEN RAISE EXCEPTION 'Hay ventas con importes, crédito o moneda inconsistentes.'; END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_data->'sales') s CROSS JOIN LATERAL jsonb_array_elements(s->'lines') l
    WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'products') p WHERE p->>'id'=l->>'productId')
      OR COALESCE((l->>'quantity')::numeric,0)<=0 OR COALESCE((l->>'unitsPerPresentation')::numeric,0)<=0
      OR COALESCE((l->>'baseQuantity')::numeric,0)<=0 OR COALESCE((l->>'unitPrice')::numeric,-1)<0
      OR COALESCE((l->>'unitCostCUP')::numeric,-1)<0 OR COALESCE((l->>'costCUP')::numeric,-1)<0
      OR length(trim(COALESCE(l->>'presentation','')))=0 OR length(trim(COALESCE(l->>'baseUnit','')))=0
      OR abs((l->>'baseQuantity')::numeric-(l->>'quantity')::numeric*(l->>'unitsPerPresentation')::numeric)>0.00001
      OR abs((l->>'total')::numeric-(l->>'quantity')::numeric*(l->>'unitPrice')::numeric)>0.011
      OR abs((l->>'costCUP')::numeric-(l->>'quantity')::numeric*(l->>'unitCostCUP')::numeric)>0.00002
  ) THEN RAISE EXCEPTION 'Cada venta debe conservar la fotografía histórica de su presentación.'; END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_data->'orders') o
    WHERE o->>'status' NOT IN ('pendiente','confirmado','parcial','entregado','cancelado')
      OR o->>'currency' NOT IN ('CUP','USD') OR length(trim(COALESCE(o->>'clientName','')))=0
      OR jsonb_typeof(o->'lines') IS DISTINCT FROM 'array' OR jsonb_array_length(o->'lines')=0
      OR EXISTS(SELECT 1 FROM jsonb_array_elements(o->'lines') l WHERE COALESCE((l->>'quantity')::numeric,0)<=0
        OR COALESCE((l->>'deliveredQuantity')::numeric,-1)<0
        OR (l->>'deliveredQuantity')::numeric>(l->>'quantity')::numeric)
  ) THEN RAISE EXCEPTION 'Hay pedidos con cantidades o estados no válidos.'; END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_data->'cashMovements') m
    WHERE m->>'currency' NOT IN ('CUP','USD') OR COALESCE((m->>'amount')::numeric,0)<=0
      OR m->>'direction' NOT IN ('entrada','salida') OR length(trim(COALESCE(m->>'createdBy','')))=0
      OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'cashBoxes') b WHERE b->>'id'=m->>'boxId')
      OR (m->>'currency'='CUP' AND (m->>'exchangeRate')::numeric<>1)
      OR (m->>'currency'='USD' AND COALESCE((m->>'exchangeRate')::numeric,0)<=0)
  ) THEN RAISE EXCEPTION 'Hay movimientos de caja con importe, moneda o trazabilidad no válidos.'; END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_data->'clientPayments') p
    WHERE COALESCE((p->>'amount')::numeric,0)<=0 OR p->>'currency' NOT IN ('CUP','USD')
      OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'clients') c WHERE c->>'id'=p->>'clientId')
      OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'cashBoxes') b WHERE b->>'id'=p->>'boxId')
      OR COALESCE((SELECT sum((a->>'amount')::numeric) FROM jsonb_array_elements(p->'allocations') a),0)>(p->>'amount')::numeric+0.01
      OR (SELECT count(*) FROM jsonb_array_elements(p_data->'cashMovements') m WHERE m->>'originType'='cliente' AND m->>'originId'=p->>'id')<>1
      OR EXISTS(SELECT 1 FROM jsonb_array_elements(p->'allocations') a WHERE COALESCE((a->>'amount')::numeric,0)<=0
        OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'sales') s WHERE s->>'id'=a->>'documentId' AND s->>'clientId'=p->>'clientId' AND s->>'currency'=p->>'currency'))
  ) THEN RAISE EXCEPTION 'Los cobros deben tener una sola entrada de caja y asignaciones compatibles.'; END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_data->'supplierPayments') p
    WHERE COALESCE((p->>'amount')::numeric,0)<=0 OR p->>'currency' NOT IN ('CUP','USD')
      OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'suppliers') s WHERE s->>'id'=p->>'supplierId')
      OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'cashBoxes') b WHERE b->>'id'=p->>'boxId')
      OR COALESCE((SELECT sum((a->>'amount')::numeric) FROM jsonb_array_elements(p->'allocations') a),0)>(p->>'amount')::numeric+0.01
      OR (SELECT count(*) FROM jsonb_array_elements(p_data->'cashMovements') m WHERE m->>'originType'='proveedor' AND m->>'originId'=p->>'id')<>1
      OR EXISTS(SELECT 1 FROM jsonb_array_elements(p->'allocations') a WHERE COALESCE((a->>'amount')::numeric,0)<=0
        OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'entries') e WHERE e->>'id'=a->>'documentId' AND e->>'supplierId'=p->>'supplierId' AND e->>'currency'=p->>'currency'))
  ) THEN RAISE EXCEPTION 'Los pagos deben tener una sola salida de caja y asignaciones compatibles.'; END IF;

  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'expenses') e
    WHERE COALESCE((e->>'amount')::numeric,0)<=0 OR e->>'currency' NOT IN ('CUP','USD')
      OR (SELECT count(*) FROM jsonb_array_elements(p_data->'cashMovements') m WHERE m->>'originType'='gasto' AND m->>'originId'=e->>'id')<>1)
    THEN RAISE EXCEPTION 'Cada gasto debe tener exactamente un movimiento de caja.'; END IF;

  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'exchangeRates') r
    WHERE COALESCE((r->>'rate')::numeric,0)<=0 OR length(trim(COALESCE(r->>'createdBy','')))=0)
    THEN RAISE EXCEPTION 'Cada tasa debe ser positiva y conservar su responsable.'; END IF;

  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'entries') e LEFT JOIN public.goods_entries t ON t.id=e->>'id'
    WHERE e->>'status'='anulada' AND (t.id IS NULL OR t.status<>'confirmada'))
    THEN RAISE EXCEPTION 'Solo una entrada previamente confirmada puede anularse.'; END IF;
  IF EXISTS(SELECT 1 FROM public.sales t JOIN jsonb_array_elements(p_data->'sales') s ON s->>'id'=t.id WHERE t.status<>s->>'status')
    THEN RAISE EXCEPTION 'El cambio de estado de una venta requiere su flujo de reversión auditado.'; END IF;
  IF EXISTS(SELECT 1 FROM public.supplier_payment_allocations a
    JOIN jsonb_array_elements(p_data->'supplierPayments') p ON p->>'id'=a.payment_id
    WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p->'allocations') na
      WHERE na->>'documentId'=a.document_id AND (na->>'amount')::numeric=a.amount))
    THEN RAISE EXCEPTION 'No se pueden borrar ni reescribir asignaciones históricas de pagos.'; END IF;

  IF EXISTS(
    WITH entry_delta AS (
    SELECT l->>'productId' AS product_id, sum(CASE
      WHEN e->>'status'='confirmada' AND (t.id IS NULL OR t.status='borrador') THEN (l->>'quantity')::numeric
      WHEN e->>'status'='anulada' AND t.status='confirmada' THEN -(l->>'quantity')::numeric ELSE 0 END) AS delta,
      sum(CASE WHEN e->>'status'='confirmada' AND (t.id IS NULL OR t.status='borrador') THEN (l->>'quantity')::numeric*(l->>'unitCostCUP')::numeric ELSE 0 END) AS value
    FROM jsonb_array_elements(p_data->'entries') e CROSS JOIN LATERAL jsonb_array_elements(e->'lines') l
    LEFT JOIN public.goods_entries t ON t.id=e->>'id' GROUP BY l->>'productId'
  ), sale_delta AS (
    SELECT l->>'productId' AS product_id, sum((l->>'quantity')::numeric) AS delta
    FROM jsonb_array_elements(p_data->'sales') s CROSS JOIN LATERAL jsonb_array_elements(s->'lines') l
    LEFT JOIN public.sales t ON t.id=s->>'id' WHERE t.id IS NULL GROUP BY l->>'productId'
  ), expected AS (
    SELECT p.id, p.stock+COALESCE(e.delta,0)-COALESCE(s.delta,0) AS stock,
      CASE WHEN COALESCE(e.delta,0)>0 AND p.stock+COALESCE(e.delta,0)>0
        THEN (p.stock*p.average_cost+COALESCE(e.value,0))/(p.stock+e.delta) ELSE p.average_cost END AS average_cost
    FROM public.products p JOIN jsonb_array_elements(p_data->'products') j ON j->>'id'=p.id
    LEFT JOIN entry_delta e ON e.product_id=p.id LEFT JOIN sale_delta s ON s.product_id=p.id
  )
    SELECT 1 FROM expected e JOIN jsonb_array_elements(p_data->'products') j ON j->>'id'=e.id
    WHERE abs(e.stock-(j->>'stockPresentations')::numeric)>0.00001
      OR abs(e.average_cost-(j->>'averageCostCUP')::numeric)>0.0001
  ) THEN RAISE EXCEPTION 'El cambio de stock o costo promedio no coincide con los documentos confirmados.'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.validate_shared_business(jsonb) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.save_shared_business(p_data jsonb,p_operation text,p_request_id uuid,p_expected_version bigint,p_entity_id text DEFAULT NULL,p_reason text DEFAULT NULL) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_version bigint; v_hash text; v_existing public.business_operations; v_item jsonb; v_old jsonb; v_actor uuid=auth.uid(); v_key text; v_array jsonb;
BEGIN
 IF NOT public.has_role(v_actor,'admin') THEN RAISE EXCEPTION 'Acceso administrativo no autorizado.' USING ERRCODE='42501'; END IF;
 IF octet_length(p_data::text)>2097152 OR p_data->>'mode'<>'real' OR p_data->>'version'<>'1' OR trim(p_operation)='' THEN RAISE EXCEPTION 'Formato de datos no válido.'; END IF;
 SELECT version INTO v_version FROM public.business_settings WHERE id=1 FOR UPDATE;
 v_hash=md5(jsonb_build_object('data',p_data,'operation',p_operation,'entity',p_entity_id,'reason',p_reason)::text);
 SELECT * INTO v_existing FROM public.business_operations WHERE id=p_request_id;
 IF FOUND THEN
  IF v_existing.actor_id<>v_actor OR v_existing.request_hash<>v_hash THEN RAISE EXCEPTION 'La clave de operación ya tiene otros datos.'; END IF;
  RETURN v_existing.version;
 END IF;
 IF v_version<>p_expected_version THEN RAISE EXCEPTION 'Los datos cambiaron en otro dispositivo. Actualiza y revisa antes de guardar.' USING ERRCODE='40001'; END IF;
 IF p_operation LIKE '%anulad%' AND length(trim(COALESCE(p_reason,'')))=0 THEN RAISE EXCEPTION 'La anulación requiere motivo.'; END IF;
 FOREACH v_key IN ARRAY ARRAY['products','suppliers','clients','entries','sales','orders','cashBoxes','cashMovements','clientPayments','supplierPayments','expenses','cashCounts','exchangeRates'] LOOP
  v_array=p_data->v_key;
  IF jsonb_typeof(v_array) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Falta una colección obligatoria.'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(v_array) j GROUP BY j->>'id' HAVING count(*)>1) OR EXISTS(SELECT 1 FROM jsonb_array_elements(v_array) j WHERE COALESCE(j->>'id','')='') THEN RAISE EXCEPTION 'Identificadores duplicados o vacíos.'; END IF;
 END LOOP;
 PERFORM public.validate_shared_business(p_data);
IF EXISTS(SELECT 1 FROM public.suppliers t WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'suppliers') j WHERE j->>'id'=t.id)) THEN RAISE EXCEPTION 'No se permite eliminar registros existentes.'; END IF;
IF EXISTS(SELECT 1 FROM public.clients t WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'clients') j WHERE j->>'id'=t.id)) THEN RAISE EXCEPTION 'No se permite eliminar registros existentes.'; END IF;
IF EXISTS(SELECT 1 FROM public.products t WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'products') j WHERE j->>'id'=t.id)) THEN RAISE EXCEPTION 'No se permite eliminar registros existentes.'; END IF;
IF EXISTS(SELECT 1 FROM public.cash_boxes t WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'cashBoxes') j WHERE j->>'id'=t.id)) THEN RAISE EXCEPTION 'No se permite eliminar registros existentes.'; END IF;
IF EXISTS(SELECT 1 FROM public.goods_entries t WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'entries') j WHERE j->>'id'=t.id)) THEN RAISE EXCEPTION 'No se permite eliminar registros existentes.'; END IF;
IF EXISTS(SELECT 1 FROM public.goods_entries t JOIN jsonb_array_elements(p_data->'entries') j ON j->>'id'=t.id WHERE t.status<>'borrador' AND (t.data-ARRAY['balance','paidAmount','status','annulledAt','annulledBy','annulmentReason','annulledBalance'])<>(j-'lines'-ARRAY['balance','paidAmount','status','annulledAt','annulledBy','annulmentReason','annulledBalance'])) THEN RAISE EXCEPTION 'No se permite editar documentos confirmados.'; END IF;
IF EXISTS(SELECT 1 FROM public.sales t WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'sales') j WHERE j->>'id'=t.id)) THEN RAISE EXCEPTION 'No se permite eliminar registros existentes.'; END IF;
IF EXISTS(SELECT 1 FROM public.sales t JOIN jsonb_array_elements(p_data->'sales') j ON j->>'id'=t.id WHERE t.status<>'borrador' AND (t.data-ARRAY['balance','paidAmount','status','annulledAt','annulledBy','annulmentReason','annulledBalance'])<>(j-'lines'-ARRAY['balance','paidAmount','status','annulledAt','annulledBy','annulmentReason','annulledBalance'])) THEN RAISE EXCEPTION 'No se permite editar documentos confirmados.'; END IF;
IF EXISTS(SELECT 1 FROM public.orders t WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'orders') j WHERE j->>'id'=t.id)) THEN RAISE EXCEPTION 'No se permite eliminar registros existentes.'; END IF;
IF EXISTS(SELECT 1 FROM public.cash_movements t WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'cashMovements') j WHERE j->>'id'=t.id)) THEN RAISE EXCEPTION 'No se permite eliminar registros existentes.'; END IF;
IF EXISTS(SELECT 1 FROM public.cash_movements t JOIN jsonb_array_elements(p_data->'cashMovements') j ON j->>'id'=t.id WHERE t.data<>j) THEN RAISE EXCEPTION 'No se permite modificar movimientos históricos.'; END IF;
IF EXISTS(SELECT 1 FROM public.client_payments t WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'clientPayments') j WHERE j->>'id'=t.id)) THEN RAISE EXCEPTION 'No se permite eliminar registros existentes.'; END IF;
IF EXISTS(SELECT 1 FROM public.client_payments t JOIN jsonb_array_elements(p_data->'clientPayments') j ON j->>'id'=t.id WHERE t.data<>j) THEN RAISE EXCEPTION 'No se permite modificar pagos históricos.'; END IF;
IF EXISTS(SELECT 1 FROM public.supplier_payments t WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'supplierPayments') j WHERE j->>'id'=t.id)) THEN RAISE EXCEPTION 'No se permite eliminar registros existentes.'; END IF;
IF EXISTS(SELECT 1 FROM public.supplier_payments t JOIN jsonb_array_elements(p_data->'supplierPayments') j ON j->>'id'=t.id WHERE (t.data-'allocations')<>(j-'allocations')) THEN RAISE EXCEPTION 'No se permite modificar pagos históricos.'; END IF;
IF EXISTS(SELECT 1 FROM public.expenses t WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'expenses') j WHERE j->>'id'=t.id)) THEN RAISE EXCEPTION 'No se permite eliminar registros existentes.'; END IF;
IF EXISTS(SELECT 1 FROM public.expenses t JOIN jsonb_array_elements(p_data->'expenses') j ON j->>'id'=t.id WHERE t.data<>j) THEN RAISE EXCEPTION 'No se permite modificar movimientos históricos.'; END IF;
IF EXISTS(SELECT 1 FROM public.cash_counts t WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'cashCounts') j WHERE j->>'id'=t.id)) THEN RAISE EXCEPTION 'No se permite eliminar registros existentes.'; END IF;
IF EXISTS(SELECT 1 FROM public.cash_counts t JOIN jsonb_array_elements(p_data->'cashCounts') j ON j->>'id'=t.id WHERE t.data<>j) THEN RAISE EXCEPTION 'No se permite modificar movimientos históricos.'; END IF;
IF EXISTS(SELECT 1 FROM public.exchange_rates t WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_data->'exchangeRates') j WHERE j->>'id'=t.id)) THEN RAISE EXCEPTION 'No se permite eliminar registros existentes.'; END IF;
IF EXISTS(SELECT 1 FROM public.exchange_rates t JOIN jsonb_array_elements(p_data->'exchangeRates') j ON j->>'id'=t.id WHERE t.data<>j) THEN RAISE EXCEPTION 'No se permite modificar movimientos históricos.'; END IF;
IF EXISTS(SELECT 1 FROM public.goods_entries t JOIN jsonb_array_elements(p_data->'entries') j ON j->>'id'=t.id WHERE t.status<>'borrador' AND (SELECT COALESCE(jsonb_agg(l.data ORDER BY l.line_number),'[]'::jsonb) FROM public.entry_lines l WHERE l.document_id=t.id) IS DISTINCT FROM j->'lines') THEN RAISE EXCEPTION 'No se permite alterar líneas confirmadas.'; END IF;
IF EXISTS(SELECT 1 FROM public.sales t JOIN jsonb_array_elements(p_data->'sales') j ON j->>'id'=t.id WHERE t.status<>'borrador' AND (SELECT COALESCE(jsonb_agg(l.data ORDER BY l.line_number),'[]'::jsonb) FROM public.sale_lines l WHERE l.document_id=t.id) IS DISTINCT FROM j->'lines') THEN RAISE EXCEPTION 'No se permite alterar líneas confirmadas.'; END IF;
FOR v_item IN SELECT value FROM jsonb_array_elements(p_data->'suppliers') LOOP
INSERT INTO public.suppliers(id,data,created_by,updated_by) VALUES(v_item->>'id',v_item,v_actor,v_actor) ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data,updated_by=v_actor,updated_at=now() WHERE public.suppliers.data IS DISTINCT FROM EXCLUDED.data;
END LOOP;
FOR v_item IN SELECT value FROM jsonb_array_elements(p_data->'clients') LOOP
INSERT INTO public.clients(id,data,created_by,updated_by) VALUES(v_item->>'id',v_item,v_actor,v_actor) ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data,updated_by=v_actor,updated_at=now() WHERE public.clients.data IS DISTINCT FROM EXCLUDED.data;
END LOOP;
FOR v_item IN SELECT value FROM jsonb_array_elements(p_data->'products') LOOP
INSERT INTO public.products(id,supplier_id,stock,average_cost,data,created_by,updated_by) VALUES(v_item->>'id',NULLIF(v_item->>'supplierId',''),(v_item->>'stockPresentations')::numeric,(v_item->>'averageCostCUP')::numeric,v_item,v_actor,v_actor) ON CONFLICT(id) DO UPDATE SET supplier_id=EXCLUDED.supplier_id,stock=EXCLUDED.stock,average_cost=EXCLUDED.average_cost,data=EXCLUDED.data,updated_by=v_actor,updated_at=now() WHERE public.products.data IS DISTINCT FROM EXCLUDED.data;
END LOOP;
FOR v_item IN SELECT value FROM jsonb_array_elements(p_data->'cashBoxes') LOOP
INSERT INTO public.cash_boxes(id,data,created_by,updated_by) VALUES(v_item->>'id',v_item,v_actor,v_actor) ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data,updated_by=v_actor,updated_at=now() WHERE public.cash_boxes.data IS DISTINCT FROM EXCLUDED.data;
END LOOP;
FOR v_item IN SELECT value FROM jsonb_array_elements(p_data->'entries') LOOP
INSERT INTO public.goods_entries(id,supplier_id,status,currency,document_date,total,balance,data,created_by,updated_by) VALUES(v_item->>'id',NULLIF(v_item->>'supplierId',''),v_item->>'status',v_item->>'currency',(v_item->>'date')::date,(v_item->>'total')::numeric,(v_item->>'balance')::numeric,v_item-'lines',v_actor,v_actor) ON CONFLICT(id) DO UPDATE SET supplier_id=EXCLUDED.supplier_id,status=EXCLUDED.status,currency=EXCLUDED.currency,document_date=EXCLUDED.document_date,total=EXCLUDED.total,balance=EXCLUDED.balance,data=EXCLUDED.data,updated_by=v_actor,updated_at=now() WHERE public.goods_entries.data IS DISTINCT FROM EXCLUDED.data;
END LOOP;
FOR v_item IN SELECT value FROM jsonb_array_elements(p_data->'sales') LOOP
INSERT INTO public.sales(id,client_id,status,currency,document_date,total,balance,data,created_by,updated_by) VALUES(v_item->>'id',NULLIF(v_item->>'clientId',''),v_item->>'status',v_item->>'currency',(v_item->>'date')::date,(v_item->>'total')::numeric,(v_item->>'balance')::numeric,v_item-'lines',v_actor,v_actor) ON CONFLICT(id) DO UPDATE SET client_id=EXCLUDED.client_id,status=EXCLUDED.status,currency=EXCLUDED.currency,document_date=EXCLUDED.document_date,total=EXCLUDED.total,balance=EXCLUDED.balance,data=EXCLUDED.data,updated_by=v_actor,updated_at=now() WHERE public.sales.data IS DISTINCT FROM EXCLUDED.data;
END LOOP;
FOR v_item IN SELECT value FROM jsonb_array_elements(p_data->'orders') LOOP
INSERT INTO public.orders(id,client_id,status,data,created_by,updated_by) VALUES(v_item->>'id',NULLIF(v_item->>'clientId',''),v_item->>'status',v_item-'lines',v_actor,v_actor) ON CONFLICT(id) DO UPDATE SET client_id=EXCLUDED.client_id,status=EXCLUDED.status,data=EXCLUDED.data,updated_by=v_actor,updated_at=now() WHERE public.orders.data IS DISTINCT FROM EXCLUDED.data;
END LOOP;
FOR v_item IN SELECT value FROM jsonb_array_elements(p_data->'cashMovements') LOOP
INSERT INTO public.cash_movements(id,box_id,currency,amount,data,created_by,updated_by) VALUES(v_item->>'id',v_item->>'boxId',v_item->>'currency',(v_item->>'amount')::numeric,v_item,v_actor,v_actor) ON CONFLICT(id) DO UPDATE SET box_id=EXCLUDED.box_id,currency=EXCLUDED.currency,amount=EXCLUDED.amount,data=EXCLUDED.data,updated_by=v_actor,updated_at=now() WHERE public.cash_movements.data IS DISTINCT FROM EXCLUDED.data;
END LOOP;
FOR v_item IN SELECT value FROM jsonb_array_elements(p_data->'clientPayments') LOOP
INSERT INTO public.client_payments(id,client_id,box_id,currency,amount,data,created_by,updated_by) VALUES(v_item->>'id',NULLIF(v_item->>'clientId',''),v_item->>'boxId',v_item->>'currency',(v_item->>'amount')::numeric,v_item,v_actor,v_actor) ON CONFLICT(id) DO UPDATE SET client_id=EXCLUDED.client_id,box_id=EXCLUDED.box_id,currency=EXCLUDED.currency,amount=EXCLUDED.amount,data=EXCLUDED.data,updated_by=v_actor,updated_at=now() WHERE public.client_payments.data IS DISTINCT FROM EXCLUDED.data;
END LOOP;
FOR v_item IN SELECT value FROM jsonb_array_elements(p_data->'supplierPayments') LOOP
INSERT INTO public.supplier_payments(id,supplier_id,box_id,currency,amount,data,created_by,updated_by) VALUES(v_item->>'id',NULLIF(v_item->>'supplierId',''),v_item->>'boxId',v_item->>'currency',(v_item->>'amount')::numeric,v_item,v_actor,v_actor) ON CONFLICT(id) DO UPDATE SET supplier_id=EXCLUDED.supplier_id,box_id=EXCLUDED.box_id,currency=EXCLUDED.currency,amount=EXCLUDED.amount,data=EXCLUDED.data,updated_by=v_actor,updated_at=now() WHERE public.supplier_payments.data IS DISTINCT FROM EXCLUDED.data;
END LOOP;
FOR v_item IN SELECT value FROM jsonb_array_elements(p_data->'expenses') LOOP
INSERT INTO public.expenses(id,box_id,currency,amount,data,created_by,updated_by) VALUES(v_item->>'id',v_item->>'boxId',v_item->>'currency',(v_item->>'amount')::numeric,v_item,v_actor,v_actor) ON CONFLICT(id) DO UPDATE SET box_id=EXCLUDED.box_id,currency=EXCLUDED.currency,amount=EXCLUDED.amount,data=EXCLUDED.data,updated_by=v_actor,updated_at=now() WHERE public.expenses.data IS DISTINCT FROM EXCLUDED.data;
END LOOP;
FOR v_item IN SELECT value FROM jsonb_array_elements(p_data->'cashCounts') LOOP
INSERT INTO public.cash_counts(id,box_id,currency,data,created_by,updated_by) VALUES(v_item->>'id',v_item->>'boxId',v_item->>'currency',v_item,v_actor,v_actor) ON CONFLICT(id) DO UPDATE SET box_id=EXCLUDED.box_id,currency=EXCLUDED.currency,data=EXCLUDED.data,updated_by=v_actor,updated_at=now() WHERE public.cash_counts.data IS DISTINCT FROM EXCLUDED.data;
END LOOP;
FOR v_item IN SELECT value FROM jsonb_array_elements(p_data->'exchangeRates') LOOP
INSERT INTO public.exchange_rates(id,rate,data,created_by,updated_by) VALUES(v_item->>'id',(v_item->>'rate')::numeric,v_item,v_actor,v_actor) ON CONFLICT(id) DO UPDATE SET rate=EXCLUDED.rate,data=EXCLUDED.data,updated_by=v_actor,updated_at=now() WHERE public.exchange_rates.data IS DISTINCT FROM EXCLUDED.data;
END LOOP;
FOR v_item IN SELECT value FROM jsonb_array_elements(p_data->'entries') LOOP
 IF (SELECT COALESCE(jsonb_agg(l.data ORDER BY l.line_number),'[]'::jsonb) FROM public.entry_lines l WHERE l.document_id=v_item->>'id') IS DISTINCT FROM v_item->'lines' THEN DELETE FROM public.entry_lines WHERE document_id=v_item->>'id'; END IF;
 INSERT INTO public.entry_lines(document_id,line_number,product_id,quantity,data) SELECT v_item->>'id', ordinality::integer,value->>'productId',(value->>'quantity')::numeric,value FROM jsonb_array_elements(v_item->'lines') WITH ORDINALITY ON CONFLICT(document_id,line_number) DO NOTHING;
END LOOP;
FOR v_item IN SELECT value FROM jsonb_array_elements(p_data->'sales') LOOP
 IF (SELECT COALESCE(jsonb_agg(l.data ORDER BY l.line_number),'[]'::jsonb) FROM public.sale_lines l WHERE l.document_id=v_item->>'id') IS DISTINCT FROM v_item->'lines' THEN DELETE FROM public.sale_lines WHERE document_id=v_item->>'id'; END IF;
 INSERT INTO public.sale_lines(document_id,line_number,product_id,quantity,data) SELECT v_item->>'id', ordinality::integer,value->>'productId',(value->>'quantity')::numeric,value FROM jsonb_array_elements(v_item->'lines') WITH ORDINALITY ON CONFLICT(document_id,line_number) DO NOTHING;
END LOOP;
FOR v_item IN SELECT value FROM jsonb_array_elements(p_data->'orders') LOOP
 IF (SELECT COALESCE(jsonb_agg(l.data ORDER BY l.line_number),'[]'::jsonb) FROM public.order_lines l WHERE l.document_id=v_item->>'id') IS DISTINCT FROM v_item->'lines' THEN DELETE FROM public.order_lines WHERE document_id=v_item->>'id'; END IF;
 INSERT INTO public.order_lines(document_id,line_number,product_id,quantity,data) SELECT v_item->>'id', ordinality::integer,value->>'productId',(value->>'quantity')::numeric,value FROM jsonb_array_elements(v_item->'lines') WITH ORDINALITY ON CONFLICT(document_id,line_number) DO NOTHING;
END LOOP;
FOR v_item IN SELECT value FROM jsonb_array_elements(p_data->'clientPayments') LOOP INSERT INTO public.client_payment_allocations(payment_id,document_id,amount) SELECT v_item->>'id',value->>'documentId',(value->>'amount')::numeric FROM jsonb_array_elements(v_item->'allocations') ON CONFLICT(payment_id,document_id) DO UPDATE SET amount=EXCLUDED.amount WHERE public.client_payment_allocations.amount IS DISTINCT FROM EXCLUDED.amount; END LOOP;
FOR v_item IN SELECT value FROM jsonb_array_elements(p_data->'supplierPayments') LOOP INSERT INTO public.supplier_payment_allocations(payment_id,document_id,amount) SELECT v_item->>'id',value->>'documentId',(value->>'amount')::numeric FROM jsonb_array_elements(v_item->'allocations') ON CONFLICT(payment_id,document_id) DO UPDATE SET amount=EXCLUDED.amount WHERE public.supplier_payment_allocations.amount IS DISTINCT FROM EXCLUDED.amount; END LOOP;
UPDATE public.business_settings SET business_name=p_data->'settings'->>'businessName',current_rate=(p_data->>'currentRate')::numeric,version=version+1,updated_at=now() WHERE id=1 RETURNING version INTO v_version;
 INSERT INTO public.business_operations(id,actor_id,operation,entity_id,reason,request_hash,version) VALUES(p_request_id,v_actor,p_operation,p_entity_id,p_reason,v_hash,v_version);
 RETURN v_version;
END $$;

REVOKE ALL ON FUNCTION public.save_shared_business(jsonb,text,uuid,bigint,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_shared_business(jsonb,text,uuid,bigint,text,text) TO authenticated,service_role;
