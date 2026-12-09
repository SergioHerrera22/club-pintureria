# Despliegue de Club Robles en Hostinger

## Configuración obligatoria de la aplicación Node.js

El repositorio contiene dos proyectos hermanos: `backend/` y `frontend/`. Hostinger debe recibir el repositorio completo para poder compilar ambos. **No configurar `backend` como raíz de la aplicación**, porque en ese caso Hostinger omite `frontend/` y el build no puede encontrar sus archivos ni su `package-lock.json`.

Configurar la aplicación en hPanel así:

| Campo | Valor |
|---|---|
| Repositorio | `SergioHerrera22/club-pintureria` |
| Rama | `master` |
| Directorio raíz / Application root | `.` (raíz del repositorio; no `backend`) |
| Comando de build | `npm run build` |
| Archivo de inicio / Entry file | `backend/dist/index.js` |
| Versión Node.js | `22.x` |
| Directorio de salida | Ninguno |

## Qué hace el build raíz

El `package.json` de la raíz orquesta los pasos usando los lockfiles que ya pertenecen a cada proyecto:

1. Instala backend con `npm ci --include=dev`.
2. Instala frontend con `npm ci --include=dev`.
3. Compila Vite y copia `frontend/dist` a `backend/frontend-dist`.
4. Compila TypeScript del backend a `backend/dist`.

El servidor Express busca el frontend en `backend/frontend-dist` cuando se ejecuta `backend/dist/index.js`, por lo que el frontend compilado queda dentro del directorio del backend y se sirve desde el mismo origen.

## Variables y datos

Este cambio de despliegue no requiere modificar variables de entorno, credenciales, Supabase, PostgreSQL ni datos productivos. Mantener las variables actuales del backend. Para Storage, `SUPABASE_URL` debe ser la URL base del proyecto, sin `/rest/v1`.

## Verificación posterior

Después de guardar la configuración, ejecutar un despliegue y comprobar:

- El build termina con código 0.
- Los logs muestran `OK: frontend embebido en backend/frontend-dist`.
- Los logs de inicio muestran `Frontend servido desde:` apuntando a `backend/frontend-dist`.
- `GET /health` responde y muestra `frontend: "served"`.
- El HTML público referencia los assets del build recién desplegado.

No considerar exitoso el despliegue solo porque Hostinger indique que el proceso de publicación terminó: verificar también el frontend servido y las rutas de la aplicación.
