# userREADME — léeme primero

Este archivo es para ti: preguntas que necesito que respondas e
instrucciones para poner todo a andar. **Las decisiones que ya tomé por
mi cuenta** (con su razón) están en `Decisiones.md`, no aquí.

---

## 1. Qué cambió desde el zip anterior

- `packages/core-logic` y `packages/ui` se fusionaron en un solo
  `packages/ldl-packages` (un repositorio, como pediste).
- Se quitó `PUBLIC_CLOUDINARY_CLOUD_NAME` (confirmaste que no hace falta).
- El panel ahora permite **crear y borrar variantes**, no solo editarlas.
- El panel **ya no pide contraseña**: entra por código de un solo uso al
  correo, o por Google (ver sección 3 para lo que falta configurar en
  Supabase).

`apps/picadeditos` y `apps/hub` compilan limpio (`npm run build`,
probado de nuevo). El backend compila limpio (`cargo check --target
wasm32-unknown-unknown`), incluidas las rutas nuevas de variantes.

---

## 2. Guía para separar en repositorios y desplegar en Cloudflare

Ahora son **4 repositorios** (ya no 5): `ldl-packages` reemplaza a los
dos paquetes separados. Todos privados, con el token de GitHub que tú
mismo generas (sección 2.0).

### 2.0 Paquete privado + `npm install`: el token

Como `ldl-packages` es privado, Cloudflare necesita permiso para
clonarlo durante `npm install` en `ldl-picadeditos` y `ldl-hub` (si no,
el build falla con un error de "repository not found" o "permission
denied", no por un error del código). Pasos:

1. Genera un **Personal Access Token** de GitHub (Settings → Developer
   settings → Personal access tokens) con permiso de **solo lectura**
   sobre el repositorio `ldl-packages` únicamente (un "fine-grained
   token" limitado a ese repo, no uno con acceso a toda tu cuenta).
2. En **cada** proyecto de Cloudflare Pages que dependa de
   `ldl-packages` (`ldl-picadeditos` y `ldl-hub`), agrégalo como
   variable de entorno **cifrada** (Settings → Environment variables →
   tipo "Secret"), por ejemplo con el nombre `GH_TOKEN`.
3. En esos mismos 2 proyectos, cambia el **Build command** a:
   ```
   git config --global url."https://${GH_TOKEN}@github.com/".insteadOf "https://github.com/" && npm install && npm run build
   ```
   Esto hace que cualquier clonado de `github.com` durante `npm
   install` use el token automáticamente, sin tocar nada en el código
   del repo.

En cada `package.json` de `ldl-picadeditos` y `ldl-hub`, cambia:
```json
"ldl-packages": "*"
```
por (reemplazando `TU-USUARIO`):
```json
"ldl-packages": "github:TU-USUARIO/ldl-packages#main"
```

---

### 2.1 `ldl-packages`

**Contenido** (todo lo que hoy está en `packages/ldl-packages/`):
```
package.json
core-logic/
  index.js, validacion.js, geografia.js, variantes.js,
  filtros-catalogo.js, carrito.js, fletes.js, pricing.js
ui/
  components/*.astro
  scripts/*.js
  fonts.css
```
**Cloudflare:** ninguno. No se despliega solo, solo se instala como
dependencia de las apps.

### 2.2 `ldl-picadeditos` (picadeditos.lundelimo.store)

**Contenido** (todo lo que hoy está en `apps/picadeditos/`, con el
`package.json` ya editado según 2.0):
```
package.json, astro.config.mjs, tsconfig.json, .env.example
public/  (favicon.svg; agrega tu propio favicon cuando lo tengas)
src/
  components/, layouts/, lib/, pages/, scripts/, styles/, env.d.ts
  content.config.ts
  data/productos/picadas.json
```
**NO incluyas**: `node_modules/`, `dist/`, `.astro/`.

**Configuración del proyecto en Cloudflare Pages:**
- Build command: ver 2.0 (con el token).
- Build output directory: `dist`
- Node: 22+ (`NODE_VERSION=22` si Cloudflare no la detecta sola).
- Dominio personalizado: `picadeditos.lundelimo.store`.
- **Variables de entorno:**

  | Variable | Valor |
  |---|---|
  | `PUBLIC_NOMBRE_MARCA` | `Picadeditos` |
  | `PUBLIC_LOGO_URL` | la URL de Cloudinary que ya me diste |
  | `PUBLIC_URL_HUB` | `https://lundelimo.store` |
  | `PUBLIC_WHATSAPP_NUMERO` | el número real (el `.env.example` trae uno de ejemplo) |
  | `PUBLIC_WHATSAPP_NUMERO_VISIBLE` | el mismo número, formateado |
  | `PUBLIC_META_PIXEL_ID` | `1417317793924835` |
  | `PUBLIC_API_BASE_URL` | `https://api.lundelimo.store` (ver 2.4; vacía para probar el sitio ANTES de tener el backend desplegado) |
  | `GH_TOKEN` | tu token de GitHub, ver 2.0 |

### 2.3 `ldl-hub` (lundelimo.store)

**Contenido**: todo lo que hoy está en `apps/hub/`, misma estructura
que arriba (incluye `/panelacceso`, no necesita nada especial aparte en
Cloudflare).

**Configuración en Cloudflare Pages:**
- Igual que arriba (build command con token, output `dist`).
- Dominio personalizado: `lundelimo.store`.
- **Variables de entorno:**

  | Variable | Valor |
  |---|---|
  | `PUBLIC_URL_PICADEDITOS` | `https://picadeditos.lundelimo.store` |
  | `PUBLIC_LOGO_URL` | ya está en el `.env.example` |
  | `PUBLIC_SUPABASE_URL` | `https://kjtsqoyztmspeizyeuhi.supabase.co` |
  | `PUBLIC_SUPABASE_ANON_KEY` | la "anon key" de Supabase (Project Settings → API); **nunca la `service_role` key aquí** |
  | `PUBLIC_API_BASE_URL` | `https://api.lundelimo.store` |
  | `GH_TOKEN` | tu token de GitHub |

**Configuración en el dashboard de Supabase (para que `/panelacceso` funcione — ver sección 3):**
- Authentication → Providers → **Email**: activar "Enable Email OTP".
  Para que el correo muestre un **código** y no solo un enlace, entra a
  Authentication → Email Templates → "Magic Link" y agrega `{{ .Token
  }}` en el cuerpo del correo (ese es el código de 6 dígitos).
- Authentication → Providers → **Google**: activar, con el Client
  ID/Secret de un proyecto de Google Cloud Console (necesitas crear uno
  si no tienes; Google Cloud Console → Credentials → OAuth client ID,
  tipo "Web application", con `https://kjtsqoyztmspeizyeuhi.supabase.co/auth/v1/callback`
  como "Authorized redirect URI").
- En Authentication → URL Configuration, agrega
  `https://lundelimo.store/panelacceso` a "Redirect URLs" (si no, el
  login con Google puede rechazar la vuelta al sitio).
- En la tabla `administradores` (una vez corrida la migración), inserta
  tu propio usuario: entra primero una vez al panel con tu correo (para
  que Supabase Auth cree tu usuario), copia tu `id` desde
  Authentication → Users, e insértalo con `categoria = 'picadas'`.

### 2.4 `ldl-backend`

**Contenido**: todo lo que hoy está en `backend/` (`Cargo.toml`,
`Cargo.lock`, `wrangler.toml`, `.cargo/config.toml`, `.gitignore`,
`migrations/`, `src/`).

**Antes de conectar el repo a Cloudflare:**
1. Corre `migrations/0001_init.sql` en el editor SQL de Supabase (si ya
   lo hiciste mientras esperabas esta respuesta, no hace falta repetirlo).
2. Crea el binding de Hyperdrive:
   ```
   wrangler hyperdrive create ldl-db --connection-string="postgres://usuario:password@host:5432/postgres"
   ```
   y reemplaza `TODO_REEMPLAZAR_CON_EL_ID_REAL` en `wrangler.toml` por
   el `id` que te devuelve.

**Configuración del proyecto en Cloudflare (Workers, conectado por git):**
- El `[build]` de `wrangler.toml` ya trae el comando de build
  (`cargo install worker-build && worker-build --release`). **Esto es
  lo único de toda la entrega que no pude probar de verdad** (no tengo
  cuenta de Cloudflare en este chat para confirmar que su imagen de
  build trae Rust/wasm32 de fábrica). Si falla por no encontrar `cargo`,
  dímelo con el error exacto.
- Bindings: Hyperdrive `DB` (del paso 2) y rate limiting
  `PEDIDOS_RATE_LIMITER` (ya en `wrangler.toml`; si Cloudflare no lo
  reconoce solo al conectar por git, créalo desde el dashboard con el
  mismo nombre).
- Secreto `META_CAPI_TOKEN` (opcional, puede quedar vacío).
- Dominio: `api.lundelimo.store` (confirmado) — configúralo en Workers
  → tu proyecto → Settings → Domains & Routes.

---

## 3. Preguntas que siguen abiertas

1. **Confirmar el flujo de login sin contraseña una vez tengas Supabase
   configurado** (sección 2.3): no lo pude probar contra un proyecto
   real. Si algo no funciona a la primera (el código no llega, Google
   no redirige bien), dime el error exacto y lo reviso.
2. **¿Necesitas también poder editar las imágenes de una variante
   puntual** (el panel ya deja poner imágenes al crear el PRODUCTO, pero
   no hay un campo para las imágenes propias de cada variante — por
   ejemplo, una foto distinta por cada color), **o con las imágenes del
   producto alcanza por ahora?**

---

## 4. Qué falta (no son preguntas, son pendientes conocidos)

- Desplegar el backend de verdad y probarlo contra Supabase (sección 2.4).
- Correr las pruebas de `backend/src/pricing.rs` y `backend/src/fletes.rs`
  (no se pudieron ejecutar en este entorno, requieren el runtime wasm).
- Documentación OpenAPI del backend (se dejó fuera por tiempo).
- Revisión legal del aviso de privacidad.
- Probar de punta a punta el login por OTP/Google del panel contra un
  Supabase real (ver pregunta 1).
