@AGENTS.md

# patitas-web — Frontend

Interfaz de la herramienta de reservas. Las reglas del negocio están en `../CLAUDE.md`; este archivo cubre solo lo técnico del frontend. `AGENTS.md` (importado arriba) lo generó Next: esta versión de Next tiene cambios; consultar `node_modules/next/dist/docs/` antes de escribir código.

## Stack

- Next.js 16 (App Router, carpeta `src/`) + React 19 + TypeScript
- Tailwind CSS 4 (configuración en CSS con `@theme`, no `tailwind.config.js`) con los tokens de la skill `diseno-patitas`
- ESLint
- Playwright para pruebas end-to-end (carpeta `e2e/`, **pendiente de instalar**)
- Consume la API de `patitas-api` **solo desde el servidor de Next** (variable `API_URL` en `.env.local`, API en `http://localhost:3001`). En producción `apiFetch` envía además la clave interna `API_CLAVE_INTERNA` (cabecera `x-patitas-clave`); despliegue y WAF en `../patitas-api/docs/despliegue-vercel.md`

## Sesión y paneles

- Login en `/login` con Server Action (`src/app/acciones-sesion.ts`). El token de la API se guarda en la cookie httpOnly `patitas_token` (`src/lib/sesion.ts`); el navegador nunca lo lee.
- `src/lib/auth.ts`: `exigirUsuario(roles)` valida la sesión contra `GET /auth/me` y redirige si falta o el rol no corresponde.
- `src/proxy.ts`: chequeo optimista (sin cookie → `/login`). La validación real la hace la API.
- Paneles: `/configuracion` (solo `SUPERUSUARIO`) y `/reservas` (`ADMINISTRADORA` y `SUPERUSUARIO`).
- Con `cacheComponents` activo, todo lo que lea cookies va dentro de `<Suspense>`.

## Comandos

```
npm install
npm run dev          # servidor de desarrollo (http://localhost:3000)
npm run build        # compilación
npm run lint         # ESLint
```

## Pruebas Playwright

```
npx playwright test --ui       # modo UI: elegir y ver cada prueba paso a paso
npx playwright test --headed   # ver el navegador ejecutándose en vivo
npx playwright test            # ejecución completa
npx playwright show-report     # informe HTML con video, capturas y traza
```

- Configuración en `playwright.config.ts` con dos proyectos: **escritorio** y **móvil**.
- `trace`, `video` y `screenshot` activados para poder revisar cada prueba.
- Las pruebas corren contra la API levantada con la **base de datos de pruebas** (nunca datos reales).
- Usuarios de prueba (superusuario y administradora) vienen del seed de `patitas-api`.
- Para simular "hora pasada" en la interfaz usar el reloj de Playwright (`page.clock`).

## Reglas

- La web **nunca** decide por sí sola si hay cupo o si una hora ya pasó: siempre consulta a la API y muestra su respuesta.
- Mobile-first, y debe funcionar bien en escritorio.
- Las pantallas de configuración (sedes, doctores, usuarios) solo se muestran al superusuario.
- Fechas y horas se muestran en `America/Santiago`, formato 24 h.
