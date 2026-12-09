# Despliegue de Club Robles en Hostinger

## Configuración de la aplicación Node.js

Hostinger está configurado para seleccionar una carpeta como raíz y no permite elegir la raíz completa del repositorio desde el selector. Por eso se mantiene el backend como raíz y se prepara el frontend antes de que Hostinger publique.

Configurar hPanel así:

| Campo | Valor |
|---|---|
| Repositorio | `SergioHerrera22/club-pintureria` |
| Rama | `master` |
| Directorio raíz / Application root | `backend` |
| Comando de build | `npm run build` |
| Archivo de inicio / Entry file | `dist/index.js` |
| Versión Node.js | `22.x` |
| Gestor de paquetes | `npm` |
| Directorio de salida | Ninguno |

## Cómo se entrega el frontend actualizado

El workflow de GitHub Actions `.github/workflows/hostinger-build.yml` realiza el trabajo que Hostinger no puede hacer desde la carpeta `backend`:

1. Instala las dependencias del backend y del frontend desde sus respectivos lockfiles.
2. Compila el frontend con Vite.
3. Copia el resultado a `backend/frontend-dist`.
4. Comprueba que el dashboard `/current-accounts/financial` y el menú financiero estén incluidos.
5. En los pushes a `master`, guarda el frontend compilado actualizado en `backend/frontend-dist` mediante un commit automático.

Ese commit actualiza el repositorio y dispara el despliegue automático de Hostinger. Hostinger, con raíz `backend`, recibe el frontend ya compilado junto al backend y ejecuta `tsc`. El servidor Express sirve `backend/frontend-dist`.

## Variables y datos

Este procedimiento no modifica variables de entorno, credenciales, Supabase, PostgreSQL, migraciones ni datos productivos. Mantener las variables actuales del backend.

## Verificación posterior

Después del despliegue automático, comprobar:

- El commit más reciente de master contiene el mensaje `chore: sync compiled frontend for Hostinger`.
- Los logs de inicio muestran `Frontend servido desde:` apuntando a `frontend-dist`.
- El HTML público referencia assets distintos de los anteriores `index-C0Gkk4ea.js` y `index-BnH7iUe-.css`.
- El menú `Finanzas Ctas. Ctes.` aparece para ADMIN.
- `/current-accounts/financial` abre el dashboard sin redirigir al inicio.

No considerar exitoso el despliegue solo porque Hostinger indique que terminó: verificar también el frontend realmente servido.
