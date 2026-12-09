# Estados de cuenta — configuración y operación

## Almacenamiento obligatorio en producción

Definir `ACCOUNT_STATEMENTS_DIR` como una ruta absoluta persistente fuera de la carpeta de releases/builds del hosting. No apuntar a `dist`, `public`, `hbuilds/current` ni a una carpeta que se reemplace durante un deploy.

El servicio crea la carpeta con permisos restrictivos y guarda cada PDF con nombre UUID. Los archivos nunca se sirven como estáticos; la descarga requiere autenticación ADMIN y pasa por el endpoint protegido.

Si `NODE_ENV=production` y la variable no está configurada, la carga falla de forma explícita para evitar guardar documentos en un directorio efímero.

## Endpoints administrativos

- `POST /api/current-accounts/statements/:accountId/upload` — cuerpo binario PDF, `Content-Type: application/pdf`, `x-file-name`.
- `POST /api/current-accounts/statements/:id/process` — extrae y valida; no actualiza el snapshot vigente.
- `GET /api/current-accounts/statements` — historial.
- `GET /api/current-accounts/statements/calendar` — resumen financiero de la última versión confirmada por cuenta y vencimientos que figuran en los PDFs. El calendario no afirma que una factura siga impaga.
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


## Beneficios de cuentas corrientes

La administración de Beneficios permite marcar reglas como exclusivas de cuentas corrientes y configurar:

- Descuento porcentual automático, compra mínima, tope máximo y prioridad.
- Alcance por cliente (IDs de usuario), categoría, marca o producto.
- Compatibilidad/acumulación de descuentos.
- Plazo de pago en días como condición informativa registrada en la venta.
- Multiplicador de puntos, sujeto al control de otros beneficios de la cuenta.

El backend valida la cuenta activa, las banderas de habilitación, la vigencia, el cliente y los productos. El navegador no determina el descuento final. Cada venta conserva los IDs de beneficios aplicados y los días de plazo configurados.

**Límite operativo:** el plazo queda registrado como dato de la venta; no crea una factura ni un vencimiento contable dentro de Robles Club. La cuenta externa y la imputación de pagos siguen dependiendo de Tiempo Gestión Integral. Para convertir el plazo en vencimientos reales hace falta una integración de facturas/pagos con ese sistema.
