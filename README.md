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
   - Reservar turno: <http://localhost:3000/reservar>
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
  page.tsx                      Inicio público (/): las dos canchas y sus precios
  reservar/page.tsx             Disponibilidad y reserva de turnos (/reservar)
  admin/
    login/page.tsx              Login del administrador (/admin/login)
    api/horarios/route.ts       Horarios libres de una cancha y fecha (lo usa el panel)
    (panel)/layout.tsx          Encabezado y menú del panel + verificación de sesión
    (panel)/loading.tsx         "Cargando…" mientras una página del panel trae datos
    (panel)/page.tsx            Inicio del panel (/admin)
    (panel)/turnos/...          Agenda de turnos, cargar y modificar turnos
    (panel)/bloqueos/...        Bloqueos de horario
components/
  ui.tsx                        Botones, campos y avisos con la paleta del logo
  publico/                      Encabezado y formulario de reserva públicos
  admin/                        Formularios y botones del panel
lib/
  db/
    schema.ts                   Definición de todas las tablas
    index.ts                    Conexión a la base y transacciones
    seed.ts                     Datos iniciales
  auth/
    session.ts                  Crear y verificar la cookie de sesión
    actions.ts                  Acciones de iniciar y cerrar sesión
    dal.ts                      requireAdmin(): exige sesión en páginas del panel
  turnos/
    config.ts                   Reglas del negocio (horario, duración de turnos, etc.)
    horarios.ts                 Cálculos de fechas y horarios
    consultas.ts                Lecturas: disponibilidad y agenda
    servicio.ts                 Reservar, modificar y cancelar turnos
    validacion.ts               Validación de los datos del cliente
    acciones-publicas.ts        Acción de reservar desde la página pública
    acciones-admin.ts           Acciones del panel sobre turnos
  bloqueos/
    servicio.ts                 Crear, modificar y eliminar bloqueos
    acciones.ts                 Acciones del panel sobre bloqueos
  errores.ts                    Errores de reglas de negocio con mensaje para el usuario
drizzle/                        Migraciones SQL generadas
proxy.ts                        Protege todas las rutas /admin/*
public/logo.png                 Logo de Meta Padel
```

> **Cómo está organizado el código:** las páginas (`app/`) solo muestran datos y
> formularios; las reglas del negocio están en `lib/turnos` y `lib/bloqueos`. Así, por
> ejemplo, la reserva pública y la carga manual del admin usan exactamente la misma
> función (`reservarTurno`) y las mismas validaciones.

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

---

### Etapa 1 — Turnos y disponibilidad

**Objetivo:** que los clientes puedan ver los horarios libres y reservar, y que el
administrador pueda gestionar los turnos y bloquear horarios.

#### Reglas del negocio

Todas están en un solo archivo, `lib/turnos/config.ts`, para poder cambiarlas fácilmente:

| Regla                                  | Valor                                                |
| -------------------------------------- | ---------------------------------------------------- |
| Horario de las canchas                 | Todos los días, de 11:00 a 23:00                     |
| Turnos de pádel                        | 90 minutos: 11:00, 12:30, 14:00, … 21:30 (8 por día) |
| Turnos de fútbol 5                     | 60 minutos: 11:00, 12:00, … 22:00 (12 por día)       |
| Anticipación máxima (página pública)   | 60 días (el admin no tiene límite)                   |
| Cancelación sin cargo                  | Con 24 hs o más de anticipación                      |
| Bloqueos                               | De a 30 minutos (ej. 14:00 a 15:30)                  |

- Un horario está **ocupado** si se superpone con un turno vigente o con un bloqueo.
  Los turnos cancelados no ocupan lugar.
- Nadie (ni el público ni el admin) puede cargar turnos en horarios que ya pasaron.
- Todas las fechas y horas se calculan en hora de Argentina, aunque el servidor esté en
  otro país (como pasa en Vercel).
- El sistema no cobra nada online: las reservas quedan registradas y el ingreso se anota
  en los movimientos financieros.

#### Qué se hizo, por caso de uso

**CU2 — Consultar disponibilidad** (`/reservar`, público). El visitante elige cancha y
día (atajos para los próximos 7 días o cualquier fecha hasta 60 días adelante) y ve
todos los turnos del día marcados como *Disponible*, *Ocupado* o *No disponible* (ya
pasó). La página de inicio (`/`) muestra las dos canchas con su precio y lleva a esta
pantalla.

**CU1 — Reservar turno** (`/reservar`, público). Al tocar un horario libre aparece el
formulario con nombre, teléfono y gmail. Al confirmar, en una sola operación:

1. Se crea el cliente o, si el gmail ya existía, se reutiliza actualizando su nombre y
   teléfono.
2. Se crea el turno vigente.
3. Se registra automáticamente un **ingreso** por el precio de la cancha, con una
   descripción como `Turno pádel 15/12 18:00hs - Juan Pérez`.

El cliente ve una confirmación con los datos del turno y su número de reserva.

**CU3 — Panel de turnos** (`/admin/turnos`). Agenda de uno o varios días (hasta 14),
con una columna por cancha y una fila por horario. Cada fila muestra el turno (cliente,
teléfono y gmail), el bloqueo con su motivo, o que está libre. Debajo se listan los
turnos cancelados de ese día.

**CU4 — Administrar turnos** (`/admin/turnos`):

- **Cargar** un turno a mano (botón "+ Cargar turno" o tocando un horario libre de la
  agenda). Usa exactamente la misma lógica que la reserva pública, ingreso incluido.
- **Modificar** día, horario y/o datos del cliente. Se vuelve a verificar que el nuevo
  horario esté libre, y la descripción del ingreso se actualiza. La cancha no se cambia.
- **Cancelar**, con una ventana de confirmación. El turno no se borra: queda con
  `estado = false`, se guarda la fecha y hora de la cancelación y el horario se libera.
  - Con **24 hs o más** de anticipación: se borra el ingreso (no corresponde cobrar).
  - Con **menos de 24 hs**: el turno se marca con `cobro_pendiente_50` y el ingreso queda
    al 50%. La confirmación avisa esto antes de cancelar, y en la agenda el turno aparece
    con la etiqueta "Cobro pendiente 50%". El sistema no cobra nada: el admin lo cobra a mano.
- Si falta el nombre, el teléfono o el gmail (o no tienen un formato válido), no se
  guarda y se indica qué campo corregir.

**CU5 — Bloquear horario** (`/admin/bloqueos`). El admin elige cancha, fecha, rango
horario y motivo (ej. "Clase de pádel"). Si el rango se superpone con turnos reservados,
no se permite y el mensaje dice con cuáles (ej. *"se superpone con el turno reservado de
18:30 a 20:00 (Juan Pérez)"*). Los bloqueos se pueden editar (con la misma validación) y
cancelar (se borran y el horario vuelve a estar libre). Se reflejan al instante en la
disponibilidad pública y en las validaciones de reserva. Los bloqueos que en el futuro
pertenezcan a un partido de torneo no se pueden tocar desde esta pantalla.

#### Cómo se evita que dos personas reserven el mismo horario

Si dos clientes confirman el mismo turno al mismo tiempo, los dos podrían ver el horario
libre. Para evitarlo, cada reserva corre dentro de una **transacción** de base de datos
(`lib/turnos/servicio.ts`) que:

1. **Bloquea la fila de la cancha** (`SELECT … FOR UPDATE`). Si otra reserva de esa
   cancha está en curso, esta espera a que termine.
2. **Vuelve a verificar** que el horario siga libre, ya viendo lo que guardó la otra.
3. Si sigue libre, guarda el turno; si no, **cancela todo** y muestra *"El horario de
   las 18:30 ya fue reservado por otra persona. Elegí otro horario."*

Además, un índice único de la base impide dos turnos vigentes en la misma cancha, fecha y
hora, como última red de seguridad. Los bloqueos, las modificaciones y las cancelaciones
usan el mismo mecanismo.

Las transacciones necesitan una conexión distinta a la normal de Neon (por WebSocket en
vez de HTTP). Por eso `lib/db/index.ts` ofrece `enTransaccion(...)`, que abre esa
conexión solo cuando hace falta y la cierra al terminar.

#### Cambios en la base de datos

Migración `drizzle/0001_turnos_cancelacion.sql`:

- `turnos.fecha_cancelacion`: cuándo se informó la cancelación.
- `turnos.cobro_pendiente_50`: marca de cancelación con menos de 24 hs.
- `usuarios.gmail` pasa a ser único, para reutilizar al cliente que vuelve a reservar.

#### Decisiones tomadas

- Los bloqueos pueden superponerse entre sí (no generan problema, solo se validan contra
  turnos).
- Modificar un turno con menos de 24 hs de anticipación no genera cargo; la política del
  50% se aplica solo a las cancelaciones.
- El campo "gmail" acepta cualquier email válido, no solo direcciones `@gmail.com`.

#### Verificación realizada

- Prueba automática contra la base real (25 comprobaciones), entre ellas:
  - 6 reservas **simultáneas** del mismo horario: entra exactamente 1 y las otras 5
    reciben el mensaje de horario tomado.
  - Ingreso automático, reutilización del cliente por gmail, rechazo de fechas pasadas,
    de más de 60 días y de horarios que no son de un turno (ej. fútbol a las 11:30).
  - Bloqueos: rechazo por superposición con un turno (indicando cuál), fuera del horario
    de apertura, edición y cancelación.
  - Modificación (incluida la descripción del ingreso) y cancelación a tiempo y tardía,
    con su efecto en el ingreso.
- Prueba manual en el navegador: reserva pública completa, validación de campos vacíos,
  agenda, edición, cancelación tardía con su aviso y etiqueta, bloqueo rechazado y
  aceptado, y su reflejo en la página pública.
- `npm run build`, `npm run typecheck` y `npm run lint` sin errores.
- Los datos de prueba se borraron de la base al terminar.

**Estado:** ✅ terminada.
