# AlFaro Mayorista

Construye una aplicación web de gestión comercial llamada **AlFaro Mayorista**, en español, mobile-first y totalmente funcional, para un negocio mayorista en Cuba. Prioridad: entregar rápido un MVP operativo, no solo una maqueta. Usa el stack TypeScript/Tailwind/shadcn del proyecto y prepara la arquitectura para base de datos persistente; si Lovable Cloud/Supabase está disponible, úsalo para persistencia y autenticación. No inventes datos reales: cualquier dato de demostración debe estar claramente marcado como demo.

CONTEXTO Y REGLAS DEL NEGOCIO
- El negocio recibe mercancía de proveedores sin pagarla necesariamente al recibirla. Normalmente la paga cuando puede, a menudo después de venderla, pero puede hacer abonos o pagar anticipadamente. Es mercancía recibida con saldo pendiente al proveedor, no una compra automáticamente pagada.
- Vende mayormente al por mayor y ocasionalmente al detalle.
- Solo se permite fiar a clientes mayoristas; ventas al detalle no admiten crédito.
- Los clientes pueden ser clientes registrados o “Cliente predeterminado” sin ficha permanente.
- Maneja efectivo en CUP y ocasionalmente USD. La tasa USD→CUP es editable y debe guardar historial de tasas. Mantener saldos físicos separados por moneda; la conversión es solo informativa y no mezclar USD con CUP.
- Caja 1 es la caja/gaveta principal y predeterminada; casi todo el efectivo va allí. Permitir crear otras gavetas después, sin complicar el MVP.
- Inventario y movimientos son el núcleo. Registrar entradas, ventas, pedidos, salidas/ajustes y trazabilidad por usuario/fecha.
- Los productos se compran/venden por presentaciones comerciales completas, no necesariamente por unidad individual. Ejemplos: paca de azúcar de 12 bolsas; caja de pollo de 40 libras; otros productos tienen equivalencias configurables. Registrar cantidades en presentación comercial y su equivalencia base, evitando fraccionar una presentación salvo que se configure expresamente.
- Ejemplos de productos: gasolina, petróleo, azúcar, arroz, picadillo, pollo, salchichas, espaguetis y otros.

MVP Y NAVEGACIÓN
Crea un diseño profesional, limpio, rápido, con identidad visual verde bosque, crema y acentos amarillo mango. Sidebar en escritorio y navegación adaptable en móvil. Módulos:
1. Panel: ventas de hoy, entradas/mercancía recibida, efectivo por moneda, saldo de proveedores, cuentas por cobrar, valor del inventario y alertas de stock/pedidos.
2. Inventario/Productos: catálogo, categorías, unidad de presentación (paca/caja/saco/paquete/galón/etc.), unidades equivalentes por presentación, unidad base, stock actual en presentaciones y equivalencia base, costo, precio mayorista, precio detalle opcional, proveedor habitual y stock mínimo. Búsqueda y filtros.
3. Entradas de mercancía: proveedor, fecha, producto, cantidad de presentaciones, equivalencia, costo unitario de presentación, total, moneda CUP/USD, modalidad pendiente de pago o pagada, importe abonado y saldo. Las entradas aumentan inventario y crean saldo por pagar al proveedor. Permitir varias líneas por entrada.
4. Ventas: venta mayorista o detalle, cliente registrado o Cliente predeterminado, varias líneas de productos, cantidad por presentación, precio, descuento opcional, total, moneda y método efectivo. Permitir contado, pago parcial y crédito solo en mayoristas. Al confirmar, descontar inventario y generar automáticamente el movimiento de caja por lo efectivamente cobrado; el importe no cobrado crea cuenta por cobrar. No registrar como efectivo lo pendiente.
5. Pedidos: crear pedido sin afectar caja ni descontar inventario al crearlo. Cliente registrado o texto/nombre libre, productos y cantidades en sus presentaciones comerciales, fecha, notas y estados pendiente, confirmado, parcialmente entregado, entregado y cancelado. Poder convertir pedido en venta o registrar entrega parcial sin duplicar cantidades ni movimientos.
6. Proveedores: fichas, entregas/entradas, deuda por entrega, pagos/abonos en CUP o USD, saldo pendiente e historial de liquidaciones. Los pagos pueden ser parciales o anticipados. Vincular pagos a caja y permitir asignarlos a una o varias entregas. No exigir pago al vender cada unidad: la deuda nace con la entrada y se reduce con pagos.
7. Clientes y cuentas por cobrar: fichas, clasificación mayorista/minorista, historial, ventas, saldo, abonos. Solo clientes mayoristas registrados pueden tener ventas a crédito. Permitir pagos parciales y reflejarlos en caja.
8. Caja: Caja 1 predeterminada, saldos separados CUP/USD, apertura/saldo inicial, ingresos y egresos, pagos a proveedores, cobros de clientes, gastos, retiros, ajustes autorizados, arqueo físico por moneda, saldo esperado y diferencia, cierre e historial. Cada operación vinculada a su origen y sin duplicar movimientos. Caja 1 recibe por defecto los cobros.
9. Gastos e informes básicos: gastos operativos y resumen de ventas, costo de mercancía vendida, ganancia bruta estimada, gastos y ganancia neta. Diferenciar ventas facturadas, cobros y ganancias. No calcular ganancia como ventas menos pagos a proveedores: usar costo de mercancía vendida. Mostrar reportes por período y producto.

REGLAS CONTABLES Y DE INTEGRIDAD
- Separar inventario, cuentas por cobrar, cuentas por pagar, caja CUP/USD y resultados.
- Usar costo promedio ponderado por producto/presentación para valorar inventario y costo de ventas; dejar claro el costo aplicado en cada venta.
- No permitir stock negativo por defecto; mostrar error y permitir solo ajuste autorizado si se habilita.
- Operaciones confirmadas deben ser auditables; no borrar transacciones financieras: usar anulaciones/reversiones con motivo y conservar historial.
- Cada venta cobrada genera exactamente un movimiento de entrada de caja por el importe recibido. Cada abono de cliente genera entrada de caja. Cada pago a proveedor/gasto/retiro genera salida. No registrar el saldo pendiente como efectivo.
- Mantener moneda original de cada obligación/operación; no convertir obligaciones automáticamente con la tasa actual. Guardar tasa aplicada solo como referencia cuando corresponda.
- No crear transacciones ficticias de ejemplo en producción. Si agregas demo, separarla claramente y ofrecer estado vacío real.

EXPERIENCIA DE USO
- Formularios rápidos, pocas pulsaciones, tablas compactas, buscador global y botones visibles “Nueva entrada”, “Nueva venta” y “Nuevo pedido”.
- En la venta, elegir producto y presentación y escribir cantidad de pacas/cajas; mostrar automáticamente equivalencia base.
- Ejemplo: 5 cajas de pollo × 40 lb = 200 lb; 6 pacas de azúcar × 12 bolsas = 72 bolsas.
- “Cliente predeterminado” disponible en ventas y pedidos sin obligar a crear ficha.
- Mostrar claramente el efectivo físico de Caja 1 separado en CUP y USD.
- Interfaz y mensajes completamente en español, formatos numéricos legibles y moneda explícita.
- Incluye datos demo solo si están etiquetados, para probar flujos sin contaminar datos reales.

Empieza implementando la estructura de navegación, dashboard, catálogo/presentaciones, entradas, ventas, pedidos y caja con flujos coherentes e integración de datos. Luego completa proveedores, clientes, cuentas y reportes. Prioriza que las operaciones críticas funcionen de extremo a extremo y explica cualquier integración que requiera conexión o configuración manual.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/afe5a479-ab9c-4db6-85f6-037c2a94adc4).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
