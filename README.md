<p align="center">
  <img src="public/logo.png" alt="Meta Padel — Herrera, Entre Ríos" width="220" />
</p>

# MetaPadel

Sistema web para **Meta Padel** (Herrera, Entre Ríos), un emprendimiento que alquila una
cancha de pádel y una cancha de fútbol. Permite gestionar **turnos**, **torneos** e
**ingresos/egresos** desde un panel de administración.

Es un trabajo práctico universitario: el objetivo es un código simple, legible y ordenado.

---

## Tecnologías

| Para qué                | Qué se usa                                                  |
| ----------------------- | ----------------------------------------------------------- |
| Framework web           | [Next.js 16](https://nextjs.org) (App Router) + TypeScript  |
| Estilos                 | Tailwind CSS 4, con la paleta de colores del logo           |
| Base de datos           | PostgreSQL en [Neon](https://neon.tech)                     |
| Acceso a la base        | [Drizzle ORM](https://orm.drizzle.team) + `@neondatabase/serverless` |
| Sesión del administrador| Cookie firmada con [`jose`](https://github.com/panva/jose) y contraseñas con `bcryptjs` |
| Hosting (más adelante)  | Vercel                                                      |

---

## Cómo levantar el proyecto

1. **Instalar dependencias**

   ```bash
   npm install
   ```

2. **Configurar las variables de entorno.** Copiar `.env.example` como `.env` y completar:

   | Variable              | Qué es                                                                 |
   | --------------------- | ---------------------------------------------------------------------- |
   | `DATABASE_URL`        | Cadena de conexión de Neon (Dashboard → Connect).                      |
   | `SESSION_SECRET`      | Texto secreto de al menos 32 caracteres para firmar la sesión.         |
   | `SEED_ADMIN_EMAIL`    | Email del administrador de prueba que crea el seed.                    |
   | `SEED_ADMIN_PASSWORD` | (Opcional) Su contraseña. Si se deja vacía, se genera una al azar.     |

   Para generar un `SESSION_SECRET`:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```

   > El archivo `.env` **nunca** se sube a git (está en `.gitignore`).

3. **Crear las tablas y cargar los datos iniciales**

   ```bash
   npm run db:migrate   # aplica las migraciones en Neon
   npm run db:seed      # crea las 2 canchas y el admin de prueba
   ```

   El seed muestra por consola el email y la contraseña del admin (una sola vez).

4. **Levantar el servidor de desarrollo**

   ```bash
   npm run dev
   ```

   - Página pública: <http://localhost:3000>
   - Panel de administración: <http://localhost:3000/admin>

### Scripts disponibles

| Comando               | Qué hace                                                        |
| --------------------- | --------------------------------------------------------------- |
| `npm run dev`         | Servidor de desarrollo.                                         |
| `npm run build`       | Compila la versión de producción.                               |
| `npm run typecheck`   | Revisa los tipos de TypeScript.                                 |
| `npm run lint`        | Revisa el estilo del código.                                    |
| `npm run db:generate` | Genera una migración nueva a partir de cambios en el esquema.   |
| `npm run db:migrate`  | Aplica las migraciones pendientes en la base.                   |
| `npm run db:seed`     | Carga las canchas y el admin de prueba.                         |
| `npm run db:studio`   | Abre Drizzle Studio para ver la base desde el navegador.        |

---

## Estructura de carpetas

```
app/
  page.tsx                  Página pública (/)
  admin/
    login/page.tsx          Login del administrador (/admin/login)
    (panel)/layout.tsx      Encabezado del panel + verificación de sesión
    (panel)/page.tsx        Inicio del panel (/admin)
components/
  admin/login-form.tsx      Formulario de login
lib/
  db/
    schema.ts               Definición de todas las tablas
    index.ts                Conexión a la base
    seed.ts                 Datos iniciales
  auth/
    session.ts              Crear y verificar la cookie de sesión
    actions.ts              Acciones de iniciar y cerrar sesión
    dal.ts                  requireAdmin(): exige sesión en páginas del panel
drizzle/                    Migraciones SQL generadas
proxy.ts                    Protege todas las rutas /admin/*
public/logo.png             Logo de Meta Padel
```

> La carpeta `(panel)` va entre paréntesis porque es un *grupo de rutas* de Next.js: no
> aparece en la URL, solo sirve para que el login no use el mismo layout que el panel.

---

## Registro de etapas

### Etapa 0 — Configuración inicial

**Objetivo:** dejar la base del proyecto lista para construir las funcionalidades en las
etapas siguientes. Todavía no hay pantallas de negocio.

**Qué se hizo**

1. **Proyecto Next.js + TypeScript + Tailwind**, con carpetas ordenadas (`app/`,
   `lib/db/`, `lib/auth/`, `components/`).

2. **Diseño visual basado en el logo.** Se definieron los colores del logo como colores
   propios de Tailwind (en `app/globals.css`), para usarlos en todo el sistema:

   | Color   | Uso en el logo              | Clase de ejemplo  |
   | ------- | --------------------------- | ----------------- |
   | `navy`  | Texto "META PADEL"          | `bg-navy-900`     |
   | `royal` | Remera del jugador          | `text-royal-600`  |
   | `mist`  | Silueta de fondo            | `border-mist-200` |
   | `lime`  | Pelota                      | `bg-lime-500`     |

   Los títulos usan la tipografía *Roboto Slab*, parecida a la del logo.

3. **Base de datos con Drizzle + Neon.** Se creó el esquema completo de una sola vez (12
   tablas), aunque varias se usarán recién en etapas siguientes, para no tener que volver
   a migrar:

   | Tabla                     | Para qué sirve                                            |
   | ------------------------- | --------------------------------------------------------- |
   | `admins`                  | Usuarios que pueden entrar al panel.                      |
   | `canchas`                 | Las 2 canchas (pádel y fútbol) y su precio por turno.     |
   | `usuarios`                | Clientes que reservan turnos.                             |
   | `turnos`                  | Reservas de una cancha en una fecha y horario.            |
   | `bloqueos`                | Horarios no disponibles (clases, partidos de torneo, etc.). |
   | `torneos`                 | Torneos organizados en una cancha.                        |
   | `equipos`                 | Equipos que se inscriben a torneos.                       |
   | `jugadores`               | Integrantes de cada equipo (con DNI).                     |
   | `inscripciones`           | Inscripción de un equipo a un torneo y su estado.         |
   | `partidos`                | Partidos del fixture de un torneo.                        |
   | `movimientos_financieros` | Ingresos y egresos del emprendimiento.                    |
   | `notificaciones`          | Emails de nueva reserva y recordatorios.                  |

   Además de las claves foráneas, la base controla por sí misma algunas reglas, para que
   no se puedan guardar datos inválidos aunque haya un error en el código:

   - Solo pueden existir las canchas `padel` y `futbol`, una de cada una (nunca una tercera).
   - No se puede reservar dos veces la misma cancha, fecha y hora (los turnos cancelados no
     cuentan).
   - La hora de fin de un turno o bloqueo debe ser posterior a la de inicio.
   - El DNI de un jugador debe tener exactamente 8 dígitos.
   - Un partido debe ser entre dos equipos distintos.
   - Un equipo no puede inscribirse dos veces al mismo torneo.
   - Los movimientos financieros deben tener monto mayor a 0 y una descripción.
   - Los estados y tipos solo aceptan los valores definidos (por ejemplo, el estado de un
     torneo solo puede ser `inscripcion_abierta`, `inscripcion_cerrada`,
     `fixture_generado`, `publicado` o `finalizado`).

   También se agregaron índices para que las consultas frecuentes sean rápidas, por
   ejemplo buscar los turnos de una cancha en una fecha (para ver la disponibilidad).

4. **Script de datos iniciales (seed).** Carga las dos canchas con precios de ejemplo
   (pádel $32.000 y fútbol $40.000 por turno, fáciles de cambiar al principio de
   `lib/db/seed.ts`) y crea un administrador de prueba. Las credenciales del admin no
   están escritas en el código: salen del archivo `.env` y la contraseña, si no se
   indica, se genera al azar.

5. **Login de administrador propio** (sin librerías de autenticación externas):
   - Las contraseñas se guardan cifradas con *bcrypt*, nunca en texto plano.
   - Al ingresar, se guarda una cookie de sesión firmada y `HttpOnly` (el navegador no
     permite leerla desde JavaScript), válida por 7 días.
   - Todas las rutas `/admin/*`, salvo `/admin/login`, están protegidas: sin una sesión
     válida se redirige al login. Esto cumple el **RNF3** (el panel es solo para
     administradores). La protección está en dos capas: `proxy.ts` (antes de cargar la
     página) y `requireAdmin()` (dentro del panel).
   - Botón de **cerrar sesión** en el encabezado del panel.
   - Ante un error se muestra siempre "Email o contraseña incorrectos", sin revelar si el
     email existe.

6. **Páginas de prueba:** `/` ("página en construcción", con el logo) y `/admin` (panel en
   construcción, con el botón de cerrar sesión).

**Detalles técnicos a tener en cuenta**

- En Next.js 16 el antiguo *middleware* se llama **proxy** (`proxy.ts`).
- Next.js 16 trae activado *Cache Components*, que intenta generar las páginas de antemano.
  Como el panel depende de la cookie de cada visitante, su layout declara
  `export const instant = false` para indicar que se arma en cada pedido.

**Verificación realizada**

- `npm run dev`, `npm run build`, `npm run typecheck` y `npm run lint` corren sin errores.
- Las migraciones se aplicaron limpio en Neon (12 tablas) y el seed cargó las 2 canchas y
  el admin de prueba.
- Se probó en la base que no se puede agregar una tercera cancha (ni otra de pádel ni una
  de otro tipo).
- Login probado de punta a punta: con contraseña incorrecta muestra el error; con la
  correcta entra a `/admin`; estando logueado, `/admin/login` lleva al panel; "Cerrar
  sesión" vuelve al login; y sin sesión, `/admin` redirige a `/admin/login`.

**Estado:** ✅ terminada.
