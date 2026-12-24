# userREADME — léeme primero

Este archivo es para ti: preguntas que necesito que respondas e
instrucciones para poner todo a andar. **Las decisiones que ya tomé por
mi cuenta** (con su razón) están en `Decisiones.md`, no aquí.

---

## Seguridad: qué hacer ahora (en este orden)

### Subir los archivos

Sube los repositorios **en este orden**, esperando que cada despliegue
termine. Así la tienda nueva ya pide el sabor cuando el servidor nuevo
empiece a exigirlo.

1. `ldl-packages`
2. `ldl-picadeditos`
3. `ldl-backend`
4. `ldl-hub`

Después del paso 2, entra a la tienda y toca **"+ Agregar"** en Deditos:
debe abrirse la ventana de sabores. Si no se abre, Cloudflare usó el
`ldl-packages` anterior: borra `package-lock.json` en `ldl-picadeditos` (si
existe) y vuelve a desplegar.

### En Supabase

5. **Cierra el registro.** En Authentication, en la configuración general de
   inicio de sesión, apaga **"Allow new users to sign up"**. Tu cuenta ya
   existe y sigues entrando igual.
6. En **SQL Editor**, comprueba que las tablas estén cerradas (todas deben
   decir `true`) y que no haya administradores que no conozcas:

   ```sql
   select tablename, rowsecurity from pg_tables where schemaname = 'public';
   select a.categoria, u.email from administradores a
     join auth.users u on u.id = a.supabase_uid;
   ```

7. **Pedidos abiertos sin sabor.** Por el fallo de la ventana de sabores,
   puede haber pedidos hechos desde el catálogo sin él. Confírmalo por
   WhatsApp con estos clientes:

   ```sql
   select p.creado_en, p.nombre_cliente, p.telefono_cliente, i.nombre_producto_capturado
   from pedido_items i join pedidos p on p.id = i.pedido_id
   where i.variante_texto is null
     and p.estado not in ('entregado', 'cancelado')
     and exists (select 1 from producto_variantes v where v.producto_id = i.producto_id)
   order by p.creado_en desc;
   ```

### En Cloudflare (carpeta `ldl-backend`)

8. `npx wrangler secret list`
   - Si aparece `SUPABASE_JWT_SECRET`, bórralo con
     `npx wrangler secret delete SUPABASE_JWT_SECRET`, cierra sesión en el
     panel y vuelve a entrar. Si ya no te deja, vuelve a ponerlo (tu
     proyecto aún firma con la clave antigua).
   - Si aparece `META_TEST_EVENT_CODE` y ya terminaste de probar, bórralo.
9. Confirma que Hyperdrive no guarde consultas en caché (el ID está en tu
   `wrangler.toml`):

   ```
   npx wrangler hyperdrive update TU_ID --caching-disabled
   ```

10. **Recomendado, no urgente.** En tu `wrangler.toml`, cambia el bloque
    `[[unsafe.bindings]]` del límite de pedidos por este, que es el formato
    actual de Cloudflare:

    ```toml
    [[ratelimits]]
    name = "PEDIDOS_RATE_LIMITER"
    namespace_id = "1001"

      [ratelimits.simple]
      limit = 10
      period = 60
    ```

### En GitHub

11. Si creaste un **token clásico** con la casilla `repo`, revócalo: permite
    modificar todos tus repositorios. Usa uno "fine-grained" de solo lectura
    (sección 2.0). Si `ldl-packages` sigue público, no necesitas token:
    revócalo, borra `GH_TOKEN` en Cloudflare y deja el Build command en
    `npm run build`.

### Una decisión tuya

12. ¿Quieres un captcha invisible (Cloudflare Turnstile, gratuito) en el
    formulario? Hoy alguien puede enviar pedidos falsos; el límite de 10 por
    minuto solo frena lo más simple.

---

## 0. Anuncios de Meta: qué hacer (en este orden)

1. **Primero la base de datos.** En Supabase → SQL Editor, ejecuta
   `ldl-backend/migrations/0003_meta.sql`. Si despliegas antes el backend,
   los pedidos nuevos no se guardarán.
2. Copia los archivos en `ldl-backend` y haz commit y push. Cuando termine,
   haz lo mismo en `ldl-picadeditos` y `ldl-hub`.
3. **Token de Meta** (generarlo te toca a ti): Administrador de eventos → tu
   píxel → Configuración → API de conversiones → Generar token de acceso.
   En la carpeta `ldl-backend`:

   ```
   npx wrangler secret put META_CAPI_TOKEN
   ```

4. **Probar.** En Administrador de eventos → Probar eventos, copia el código
   y ejecuta `npx wrangler secret put META_TEST_EVENT_CODE`. Haz **un**
   pedido de prueba (debe llegar `Lead`) y márcalo Entregado (debe llegar
   `Purchase`). Ese pedido sí cuenta en Meta. Al terminar:

   ```
   npx wrangler secret delete META_TEST_EVENT_CODE
   ```

5. **En cada anuncio**, en "Parámetros de URL", pon
   `utm_source=meta&utm_medium=paid`, y usa como destino
   `https://picadeditos.lundelimo.store` directamente (si pasa por
   lundelimo.store, la etiqueta se pierde).

**Ten en cuenta:**

- Marca "Entregado" solo cuando de verdad se entregó: una compra enviada a
  Meta no se puede anular.
- Si alguna campaña optimiza por "Compra", ahora recibirá menos eventos y
  más tarde. Con pocas ventas conviene optimizar por "Cliente potencial"
  (`Lead`).
- Ventas por origen, en Supabase: `select * from ventas_por_origen;`
- Entregas que no llegaron a Meta:
  `select id, total from pedidos where estado = 'entregado' and meta_compra_enviada_en is null;`
  Para reintentar, cambia el pedido a Confirmado y otra vez a Entregado. El
  motivo del fallo aparece en `npx wrangler tail`, en las líneas `Meta:`.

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

   No uses un "token clásico" con la casilla `repo`: da permiso para
   modificar **todos** tus repositorios privados.

Una vez tengas el token:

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

**Configuración del proyecto en Cloudflare (Workers, conectado por git):**
- **Confirmado con tu propio log de build**: la imagen de "Workers
  Builds" de Cloudflare NO trae Rust instalado de fábrica
  (`cargo: not found`). Por eso el `[build]` de `wrangler.toml` ahora
  corre `sh build.sh` en vez del comando anterior — ese script instala
  un toolchain mínimo de Rust con `rustup` automáticamente SOLO si
  `cargo` no está ya disponible, y de ahí sigue igual que antes. No
  tienes que hacer nada manual en el dashboard de Cloudflare para esto,
  solo asegúrate de que el repo tenga el `build.sh` nuevo.
- Bindings: Hyperdrive `DB` (del paso 2) y rate limiting
  `PEDIDOS_RATE_LIMITER` (ya en `wrangler.toml`; si Cloudflare no lo
  reconoce solo al conectar por git, créalo desde el dashboard con el
  mismo nombre).
- Secreto `META_CAPI_TOKEN` (ver sección 0; sin él no se reporta nada a Meta
  desde el servidor).
- **Secreto `SUPABASE_JWT_SECRET`**: solo hace falta si tu proyecto de
  Supabase todavía firma con la clave antigua (HS256). Si no, no lo pongas
  (ver el paso 8 de la sección de seguridad).
- Dominio: `api.lundelimo.store` (confirmado) — configúralo en Workers
  → tu proyecto → Settings → Domains & Routes.

---

## 3. Preguntas que siguen abiertas

1. ¿Tienes campañas activas que optimicen por "Compra"? Si es así, revisa la
   nota de la sección 0.

---

## 4. Qué falta (no son preguntas, son pendientes conocidos)

- Revisión legal del aviso de privacidad, que ahora detalla lo que se envía a
  Meta.
- Documentación OpenAPI del backend.
- El CSP del hub ignora los estilos en línea de la portada y de privacidad.

---

## 5. Por qué "picadas" aparece en categoría

Nada del backend, el panel ni el esquema de la base de datos está
"fijado" a picadas — es genérico para cualquier categoría futura
(`ropa`, `closets`, lo que sea). "Picadas" aparece hoy simplemente
porque es la única categoría que existe todavía (la única fila en
`administradores`, el único valor real en la tabla `productos`). El
selector de categoría del panel, y ahora también el selector de
categoría al crear un producto nuevo (ver `Decisiones.md` #49), ya
leen esa lista dinámicamente — el día que exista una segunda categoría
con su propio administrador, aparecerá ahí sola, sin tocar código.
