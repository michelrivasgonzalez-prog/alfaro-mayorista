# AlFaro Mayorista — Fase 1

## Implementación presente en el código revisado

- [x] Auditoría inicial del código y políticas del repositorio.
- [x] Cliente y capa de persistencia compartida mediante RPC `read_shared_business` y `save_shared_business`.
- [x] Control de versión optimista, identificador de solicitud e interfaz para reintentar guardados pendientes.
- [x] Suscripción Realtime, refresco al recuperar conexión y al volver a la pestaña.
- [x] PIN local de seis dígitos con PBKDF2-SHA256, sal aleatoria y recuperación mediante contraseña.
- [x] Importación conservadora de JSON/copia local, con validación de estructura e IDs y sin mezclar historiales.
- [x] Pantalla de configuración con estado de conexión, actualización, reintento e importación.

## Validación y tareas aún pendientes

- [ ] Confirmar que las migraciones y funciones RPC están aplicadas en el proyecto Supabase/Lovable de producción.
- [ ] Verificar que el trigger de autenticación rechaza en servidor cualquier correo fuera de la lista autorizada.
- [ ] Confirmar que ambos correos autorizados tienen rol administrativo idéntico y que no existen usuarios operativos adicionales.
- [x] CI: 19/19 pruebas, lint sin errores (10 advertencias), TypeScript y build de producción correctos.
- [ ] Probar en navegador el registro, inicio/cierre de sesión, PIN, recuperación e importación.
- [ ] Probar dos sesiones/dispositivos reales con cambios simultáneos, conflictos, desconexión y reconexión.
- [x] Añadir bloqueo progresivo local del PIN: 5 fallos = 1 minuto, 10 = 5 minutos y 15 = 15 minutos. Es una barrera local de conveniencia, no sustituye la autenticación del servidor.
- [ ] Activar las cuentas reales de Geuris y Yanitza cuando se disponga de sus correos.

## Fuera de Fase 1

Caja, Ventas, Pedidos, incidencias, informes e impresión quedan fuera de esta entrega por decisión del usuario.
