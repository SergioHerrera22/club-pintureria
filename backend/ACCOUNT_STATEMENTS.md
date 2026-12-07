# Estados de cuenta — configuración y operación

## Almacenamiento obligatorio en producción

Definir `ACCOUNT_STATEMENTS_DIR` como una ruta absoluta persistente fuera de la carpeta de releases/builds del hosting. No apuntar a `dist`, `public`, `hbuilds/current` ni a una carpeta que se reemplace durante un deploy.

El servicio crea la carpeta con permisos restrictivos y guarda cada PDF con nombre UUID. Los archivos nunca se sirven como estáticos; la descarga requiere autenticación ADMIN y pasa por el endpoint protegido.

Si `NODE_ENV=production` y la variable no está configurada, la carga falla de forma explícita para evitar guardar documentos en un directorio efímero.

## Endpoints administrativos

- `POST /api/current-accounts/statements/:accountId/upload` — cuerpo binario PDF, `Content-Type: application/pdf`, `x-file-name`.
- `POST /api/current-accounts/statements/:id/process` — extrae y valida; no actualiza el snapshot vigente.
- `GET /api/current-accounts/statements` — historial.
- `GET /api/current-accounts/statements/:id` — detalle y movimientos.
- `POST /api/current-accounts/statements/:id/confirm` — confirma sólo una importación VALIDADO. Para otra versión con la misma fecha exige `acknowledgeSameDate: true`.
- `POST /api/current-accounts/statements/:id/reject` — rechaza con motivo.
- `GET /api/current-accounts/statements/:id/file` — descarga privada del PDF original.

Todos estos endpoints son exclusivos de ADMIN y requieren el permiso de la sección de cuentas corrientes.

## Portal del titular

- `GET /api/current-accounts/me` devuelve sólo la cuenta asociada al usuario autenticado.
- La respuesta no incluye el pintor, porcentajes ni el reparto interno de puntos.
- El vencimiento de deuda se marca como no determinable porque el formato del estado no informa la imputación de recibos a facturas. No inferir mora sumando facturas vencidas.

## Reglas de seguridad

- El mismo SHA-256 se bloquea como duplicado.
- Los PDFs se limitan a 20 MB y 100 páginas.
- Sólo PDF digital con texto extraíble; no hay OCR.
- Importaciones observadas, históricas o rechazadas no actualizan el snapshot vigente.
- Los snapshots se crean dentro de la transacción de confirmación.
- La fuente contable sigue siendo Tiempo Gestión Integral; este módulo refleja el estado importado, no registra pagos ni modifica la cuenta externa.
