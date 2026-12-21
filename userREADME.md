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
denied", no por un error del código).

**Instrucciones exactas para generar el token** (GitHub cambia la
ubicación de estos menús de vez en cuando; esto es lo vigente ahora
mismo):

1. En GitHub: foto de perfil (arriba a la derecha) → **Settings** →
   en el menú de la izquierda, bajar hasta **Developer settings** (casi
   al final) → **Personal access tokens** → **Fine-grained tokens** →
   **Generate new token**.
2. **Resource owner**: elige tu usuario (o la organización, si
   `ldl-packages` vive bajo una organización en vez de tu cuenta
   personal — esto importa, ver nota abajo).
3. **Expiration**: la que prefieras (ej. 90 días, y renuevas luego).
4. **Repository access**: elige **"Only select repositories"** y
   selecciona únicamente `ldl-packages`.
5. **Permissions** → despliega **"Repository permissions"** → busca
   **"Contents"** en la lista → cámbialo de "No access" a
   **"Read-only"**. GitHub probablemente ya puso "Metadata:
   Read-only" solo — déjalo, es obligatorio y no hay que tocarlo.
6. **Generate token** → copia el valor (empieza con `github_pat_...`),
   no lo vuelves a ver después de salir de esa pantalla.

   **Nota si `ldl-packages` está bajo una organización** (no tu cuenta
   personal): las organizaciones a veces tienen los "fine-grained
   tokens" bloqueados por defecto hasta que un administrador los
   aprueba (Organization settings → Personal access tokens → Settings).
   Si después de seguir estos pasos sigue diciendo que no tienes
   permiso, esto es lo más probable — pídele a quien administre la
   organización que apruebe el token ahí, o que habilite "Allow access
   via fine-grained personal access tokens".

   **Alternativa más simple (menos restringida, pero más fácil de
   acertar a la primera):** un "token clásico" en vez de uno
   "fine-grained": Personal access tokens → **Tokens (classic)** →
   Generate new token (classic) → marca la casilla **`repo`** completa
   → Generate token. Este sí da acceso a TODOS tus repositorios
   privados (no solo a `ldl-packages`), así que guárdalo con más
   cuidado, pero es la opción con menos pasos donde equivocarse.

Una vez tengas el token (de cualquiera de las dos formas):

1. En **cada** proyecto de Cloudflare Pages que dependa de
   `ldl-packages` (`ldl-picadeditos` y `ldl-hub`), agrégalo como
   variable de entorno **cifrada** (Settings → Environment variables →
   tipo "Secret"), por ejemplo con el nombre `GH_TOKEN`.
2. En esos mismos 2 proyectos, cambia el **Build command** a:
   ```
   git config --global url."https://${GH_TOKEN}@github.com/".insteadOf "https://github.com/" && npm install && npm run build
   ```
   Esto hace que cualquier clonado de `github.com` durante `npm
   install` use el token automáticamente, sin tocar nada en el código
   del repo.

Si después de esto el build sigue fallando por permisos, dime el
mensaje de error completo que muestra el log de Cloudflare (no solo
"aparece que no tengo permisos") — hay una diferencia entre "repository
not found" (token sin acceso al repo correcto) y "authentication
failed" (token mal copiado o vencido), y cada una se arregla distinto.
Mientras tanto, dejar `ldl-packages` público (como ya hiciste) es una
alternativa perfectamente razonable y permanente si prefieres evitarte
este dolor de cabeza — no tiene ningún dato sensible.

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
2. Crea el binding de Hyperdrive — **ojo con cuál connection string
   copias de Supabase** (ver "Problema conocido" justo abajo):
   ```
   wrangler hyperdrive create ldl-db --connection-string="postgres://usuario:password@host:5432/postgres"
   ```
   y reemplaza `TODO_REEMPLAZAR_CON_EL_ID_REAL` en `wrangler.toml` por
   el `id` que te devuelve.

   **Problema conocido: `wrangler hyperdrive create` falla con la
   connection string "Direct connection" de Supabase.** Por defecto esa
   connection string (`db.<ref>.supabase.co:5432`) solo resuelve a una
   dirección IPv6 — si la máquina donde corres `wrangler` no tiene
   salida IPv6 (muchas no la tienen), la conexión de prueba que hace
   Hyperdrive al crear el binding falla de entrada. La solución
   documentada por Cloudflare/Supabase es usar la connection string del
   **"Session pooler"** en su lugar (no la de "Transaction pooler", esa
   tiene otras limitaciones con Hyperdrive):
   1. En el dashboard de Supabase, botón "Connect" (arriba) → pestaña
      **"Session pooler"** (no "Direct connection" ni "Transaction pooler").
   2. Copia esa connection string completa — el usuario ahí se ve
      distinto al de la conexión directa (`postgres.kjtsqoyztmspeizyeuhi`
      en vez de solo `postgres`), es así a propósito, no te falta nada.
   3. Úsala tal cual en el `--connection-string` del paso de arriba.

   Si corriges esto y el comando TODAVÍA falla, dime el mensaje de error
   exacto que muestra la terminal — con eso puedo revisar la causa real
   en vez de adivinar.

   
   lundelimo@Deb13Pc:~/Escritorio/GitPages/ldl-backend$ wrangler hyperdrive create ldl-db --connection-string="postgresql://postgres.kjtsqoyztmspeizyeuhi:password@aws-1-us-east-2.pooler.supabase.com:5432/postgres"

 ⛅ wrangler 4.137.0 (update available 4.176.0)
───────────────────────────────────────────────
▲ [WARNING] Processing wrangler.toml configuration:

    - "unsafe" fields are experimental and may change or break at any time.


🚧 Creating 'ldl-db'

✘ [ERROR] A request to the Cloudflare API (/accounts/6364deb63c9d081b1f70150798468c4c/hyperdrive/configs) failed.

  Invalid database credentials. Ensure the username and password are correct, that the user exists,
  and that the user has permissions to connect. [code: 2013]
  
  If you think this is a bug, please open an issue at:
  https://github.com/cloudflare/workers-sdk/issues/new/choose


🪵  Logs were written to "/home/lundelimo/.config/.wrangler/logs/wrangler-2026-12-21_00-25-53_676.log"
   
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
