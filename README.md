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
| Emails                  | [Nodemailer](https://nodemailer.com) con el SMTP de Gmail   |
| Hosting                 | Vercel (+ [cron-job.org](https://cron-job.org) para los recordatorios) |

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
   | `GMAIL_USER`          | Cuenta de Gmail que envía los mails.                                   |
   | `GMAIL_APP_PASSWORD`  | Contraseña de aplicación de esa cuenta (no la contraseña normal).      |
   | `ADMIN_NOTIFICATION_EMAIL` | Casilla que recibe los avisos de reservas y turnos próximos.      |
   | `CRON_SECRET`         | Token secreto que tiene que mandar el cron de recordatorios.           |
   | `RECORDATORIO_DESDE_MINUTOS` / `..._HASTA_MINUTOS` | (Opcional) Ventana de los recordatorios; por defecto 60 a 120. |
   | `MAIL_SIMULADO`       | (Solo local) Con `1`, los mails no se envían: se muestran en la consola. |

   En `.env.example` está cada una con su descripción.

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

   El seed muestra por consola el email y la contraseña del admin (una sola vez). Si la
   perdés, `npm run admin:nueva-clave` genera una nueva y la muestra por consola.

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
| `npm run admin:nueva-clave` | Genera una contraseña nueva para el admin y la muestra por consola (si se perdió). |

---

## Estructura de carpetas

```
app/
  page.tsx                      Inicio público (/): canchas, precios y últimas novedades
  reservar/page.tsx             Disponibilidad y reserva de turnos (/reservar)
  torneos/...                   Torneos publicados: fixture y resultados (/torneos)
  avisos/page.tsx               Novedades del complejo (/avisos)
  admin/
    login/page.tsx              Login del administrador (/admin/login)
    api/horarios/route.ts       Horarios libres de una cancha y fecha (lo usa el panel)
  api/recordatorios/route.ts    Recordatorios de turnos (la llama cron-job.org)
    (panel)/layout.tsx          Encabezado y menú del panel + verificación de sesión
    (panel)/loading.tsx         "Cargando…" mientras una página del panel trae datos
    (panel)/page.tsx            Inicio del panel (/admin)
    (panel)/turnos/...          Agenda de turnos, cargar y modificar turnos
    (panel)/bloqueos/...        Bloqueos de horario
    (panel)/torneos/...         Torneos: inscripción, fixture, publicación y resultados
    (panel)/finanzas/...        Ingresos, egresos y balances
    (panel)/avisos/...          Publicar, editar y eliminar avisos
components/
  ui.tsx                        Botones, campos y avisos con la paleta del logo
  publico/                      Encabezado y formulario de reserva públicos
  admin/                        Formularios y botones del panel
  torneos/                      Vista del fixture y etiqueta de estado del torneo
  avisos/                       Tarjeta de un aviso (la usan el panel y la página pública)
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
  torneos/                      Torneos: fixture, consultas, operaciones y acciones
  finanzas/                     Movimientos, balances y formato de montos
  avisos/                       Avisos: validación, consultas, operaciones y acciones
  notificaciones/               Emails: configuración, envío, plantillas y recordatorios
  errores.ts                    Errores de reglas de negocio con mensaje para el usuario
drizzle/                        Migraciones SQL generadas
proxy.ts                        Protege todas las rutas /admin/*
public/logo.png                 Logo de Meta Padel
```

> **Cómo está organizado el código:** las páginas (`app/`) solo muestran datos y
> formularios; las reglas del negocio están en `lib/turnos`, `lib/bloqueos`, `lib/torneos`, `lib/finanzas` y `lib/avisos`. Así, por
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

---

### Etapa 2 — Torneos (CU10 y CU11)

El administrador organiza torneos completos desde el panel (`/admin/torneos`) y el público
ve el fixture y los resultados en `/torneos`.

#### Cómo funciona un torneo, paso a paso

Cada torneo pasa por estos estados, y la pantalla del panel muestra en cada momento solo
los pasos que corresponden:

```
Inscripción abierta → Inscripción cerrada → Fixture generado → Publicado → Finalizado
```

1. **Crear el torneo:** nombre, fecha, cancha y cantidad de equipos prevista. Nace con la
   inscripción abierta y sin formato.
2. **Inscribir equipos:** nombre, teléfono, categoría y al menos 2 jugadores (DNI de 8
   números y nombre). Cada equipo queda *pendiente*. Un mismo DNI no puede estar dos veces
   en el equipo ni en dos equipos del mismo torneo.
   Los puede cargar el admin o los puede solicitar cualquiera desde la web (ver
   "Solicitud de inscripción desde la web", al final).
3. **Evaluar y cerrar la inscripción:** el admin acepta o rechaza cada equipo en cualquier
   momento antes del fixture, y cierra la inscripción cuando está completo. Si al terminar hay menos aceptados que los previstos,
   se muestra un aviso con tres opciones: cambiar la cantidad prevista, reabrir la
   inscripción o seguir igual.
4. **Elegir el formato:**
   - *Eliminación directa:* cuadro de llaves completo. Si la cantidad de equipos no es
     potencia de 2 (4, 8, 16…), algunos equipos pasan directo a la segunda ronda (pase libre).
   - *Grupos + eliminación:* el admin indica cuántos grupos y cuántos clasifican por grupo.
     En cada grupo juegan todos contra todos y los clasificados arman el cuadro de
     eliminación (1° de un grupo contra 2° de otro, etc.).

   Si no hay formato definido, el sistema no deja generar el fixture y avisa
   "Formato de torneo no definido".
5. **Generar el fixture y elegir horarios:** el sistema calcula cuántos partidos hay y el
   admin marca en un calendario los horarios de la cancha que quiere usar, en los días que
   quiera (por ejemplo, 3 un día, 3 al siguiente y 2 al otro). Los partidos se ubican
   automáticamente en orden: primero los de grupos y después cada ronda. Cada horario
   elegido crea un **bloqueo** con el motivo `Torneo: <nombre> - <equipo1> vs <equipo2>`,
   así queda ocupado en la reserva pública y en la agenda del panel. Se pueden marcar
   menos horarios que partidos: el sistema avisa cuáles quedaron sin horario y se
   programan después.
6. **Publicar:** el fixture pasa a verse en la página pública y se crea un **aviso** con
   título y descripción armados automáticamente.
7. **Cargar resultados:** el resultado es texto libre (ej. "6-4 6-3" o "3 a 1") y el admin
   marca quién ganó. En eliminación, el ganador pasa solo al partido siguiente. En el
   formato con grupos, cuando terminan los grupos el admin confirma los clasificados (ya
   vienen ordenados por la tabla; si hay empate en puntos, elige él el orden). Cuando
   todos los partidos tienen resultado, el torneo queda **finalizado**.

#### Reglas de puntuación

- **Fútbol 5:** 3 puntos por partido ganado y 1 por empate. Solo los partidos de grupo
  pueden terminar empatados; en eliminación siempre tiene que haber un ganador.
- **Pádel:** solo se gana o se pierde (no hay empates). En la tabla se ordena por partidos
  ganados.

#### Página pública (CU11)

- `/torneos`: lista de los torneos, desde que se abre la inscripción.
- `/torneos/<id>`: tablas de cada grupo, partidos con fecha y hora ("Horario a confirmar"
  si todavía no tienen), cuadro de eliminación por rondas, resultados y el campeón cuando
  termina. Hasta que se publica el fixture, se ven los datos del torneo y los equipos
  confirmados.
- Se agregó el enlace "Torneos" en el encabezado público.

#### Cambios en la base de datos

Migración `drizzle/0002_torneos_fixture_avisos.sql`:

- `torneos`: `formato`, `cantidad_grupos` y `clasificados_por_grupo`.
- `partidos`: número de partido, fase (grupos/eliminación), grupo, ronda y posición en el
  cuadro, ganador y marca de empate. Los equipos pueden quedar vacíos hasta que se
  conozcan (ej. la final antes de jugarse las semifinales).
- Nueva tabla `avisos` (título, descripción, fecha de publicación y torneo relacionado),
  que no existía en el modelo original y hacía falta para el paso de publicar.

#### Cómo está organizado el código

```
lib/torneos/
  config.ts       Nombres de estados y formatos, límites (jugadores por equipo, etc.)
  fixture.ts      Lógica pura del fixture: cuadro de llaves, grupos, tabla de posiciones
  validacion.ts   Validación de los formularios de torneo y equipo
  consultas.ts    Lecturas para el panel y la página pública
  servicio.ts     Todas las operaciones del CU10, cada una en una transacción
  acciones.ts     Acciones del panel (exigen sesión de administrador)
app/admin/(panel)/torneos/...   Listado, detalle del torneo e inscripción de equipos
app/torneos/...                 Páginas públicas del fixture
components/torneos/             Vista del fixture (la usan el panel y la página pública)
```

`lib/torneos/fixture.ts` no toca la base de datos: recibe equipos y devuelve el plan de
partidos. Eso permitió probar el armado del cuadro y de los grupos por separado.

Para que el horario de un partido no se superponga con una reserva, la programación usa
la misma verificación que las reservas de turnos (bloqueo de la cancha dentro de una
transacción y control de superposición).

#### Decisiones tomadas

- Los equipos se reparten al azar en el cuadro y en los grupos.
- Los datos del torneo y el formato se pueden cambiar hasta que se genera el fixture.
- Se puede corregir un resultado mientras no cambie un ganador que ya avanzó y jugó el
  partido siguiente. Los resultados de grupo quedan fijos al confirmar los clasificados.
- En un torneo finalizado se pueden corregir errores de tipeo en los resultados.

#### Verificación realizada

- Prueba automática contra la base real (31 comprobaciones) con un torneo de pádel por
  eliminación directa y uno de fútbol con grupos, entre ellas:
  - Inscripción con DNI repetido rechazada; no se evalúa con la inscripción abierta ni se
    inscribe con la inscripción cerrada.
  - Fixture bloqueado con equipos pendientes y sin formato ("Formato de torneo no definido").
  - Partidos ubicados en orden cronológico, bloqueos con el motivo correcto, horarios del
    torneo ocupados en la disponibilidad pública, reserva rechazada sobre un partido.
  - Avance de ganadores a la final, motivo del bloqueo actualizado con los equipos, empate
    rechazado en pádel y en eliminación, torneo finalizado al cargar el último resultado.
  - Clasificados de grupos validados y ubicados en el cuadro.
- Prueba manual en el navegador de todo el recorrido: inscripción con error de DNI,
  evaluación, aviso de cupo incompleto, formato inválido y válido, selección de horarios,
  partido sin horario programado después, publicación, empate, desempate de clasificados
  elegido por el admin, final, campeón en la página pública y horarios ocupados en
  `/reservar`.
- `npm run build`, `npm run typecheck` y `npm run lint` sin errores.
- Los datos de prueba se borraron de la base al terminar.

**Estado:** ✅ terminada.


---

### Etapa 3 — Finanzas y avisos (CU6 y CU7)

#### Finanzas (`/admin/finanzas`)

- **Balance bien visible arriba:** balance total histórico (ingresos − egresos), con el
  total de ingresos y de egresos. El balance no se guarda en ningún lado: se calcula
  siempre sumando los movimientos, así que al registrar, editar o eliminar uno queda
  recalculado solo.
- **Filtro por mes:** el listado muestra por defecto el mes actual, con el balance de ese
  mes. Se puede elegir otro mes o "Ver todos".
- **Listado de movimientos:** del más nuevo al más viejo, con fecha, descripción, monto
  (verde los ingresos, rojo los egresos) y el turno asociado si lo tiene. Los ingresos
  que genera el sistema al reservar un turno se marcan como **Automático (turno)**.
- **Registrar movimiento:** tipo (ingreso o egreso), monto, descripción obligatoria y,
  opcionalmente, un turno asociado (se ofrecen los turnos de los últimos y próximos 60
  días).
- **Validaciones:** el monto tiene que ser un número mayor a 0 (se acepta coma o punto
  para los centavos, ej. `15000,50`); si es 0, negativo o no es un número, no se guarda y
  se muestra el mensaje. Sin descripción tampoco se guarda.
- **Editar:** mismos campos y mismas validaciones.
- **Eliminar:** pide confirmación y borra el movimiento de la base (borrado físico, no hace
  falta historial de movimientos eliminados).

**Ingresos automáticos de los turnos:** se pueden editar (monto y descripción) y eliminar
como los demás, pero el formulario avisa que si después se modifica o se cancela el turno,
el sistema lo vuelve a actualizar. Su tipo y su turno no se pueden cambiar, porque siguen
siendo "el ingreso de ese turno".

Para que esto funcione bien se agregó la columna `automatico` a los movimientos (migración
`drizzle/0003_movimientos_automatico.sql`). Al modificar o cancelar un turno, el sistema
solo toca el ingreso automático: un egreso cargado a mano y asociado al mismo turno (por
ejemplo, "alquiler de paletas para ese turno") no se modifica ni se borra.

#### Avisos (`/admin/avisos` y `/avisos`)

- **Panel:** listado de todos los avisos, del más nuevo al más viejo, con un formulario
  para publicar uno nuevo (título + texto libre), y botones para editar y eliminar (con
  confirmación). Editar no cambia la fecha de publicación.
- **Avisos de torneos:** los que se crean solos al publicar un torneo (Etapa 2) aparecen en
  el mismo listado con la etiqueta **Torneo** y un enlace al torneo. Se editan y eliminan
  igual que los demás.
- **Página pública `/avisos`:** todos los avisos, del más reciente al más viejo. Los de
  torneos tienen el enlace al fixture. Se agregó "Avisos" en el encabezado público.
- **Inicio:** se muestran las 3 novedades más recientes con el enlace "Ver todos los
  avisos" (si no hay avisos, la sección no aparece).

También se sumaron accesos a Finanzas (con el balance del mes) y a Avisos en el inicio del
panel, y las secciones en el menú.

#### Decisiones tomadas

- La fecha de un movimiento es la del momento en que se registra (el formulario no pide
  fecha, como indica el caso de uso); el filtro por mes usa esa fecha, en hora de Argentina.
- Al editar un movimiento cargado a mano se puede cambiar todo, incluido el tipo y el turno.

#### Verificación realizada

- Prueba automática contra la base real (31 comprobaciones), entre ellas:
  - Montos rechazados (`0`, `-50`, `abc`, vacío, más de 2 decimales) y aceptados
    (`1500`, `1500,5`, `$ 2000.25`); descripción y tipo obligatorios.
  - Balance recalculado al crear, editar y eliminar; filtro por mes.
  - Ingreso automático: editable en monto y descripción, con tipo y turno fijos; al
    modificar y cancelar el turno, un egreso manual asociado al mismo turno no se toca.
  - Avisos: validación, orden del más nuevo al más viejo, editar sin cambiar la fecha,
    eliminar.
- Prueba en el navegador:
  - Finanzas: ingreso automático de una reserva en el listado, rechazo de monto negativo,
    de monto 0 y de descripción vacía, registro de un egreso asociado a un turno, edición
    del ingreso automático (con su aviso y el tipo y el turno bloqueados) y eliminación con
    confirmación; el balance total y el del mes se recalcularon en cada paso.
  - Avisos: validación de campos vacíos, publicar, editar y eliminar con confirmación;
    los avisos en el inicio y en `/avisos`, del más nuevo al más viejo.
- `npm run build`, `npm run typecheck` y `npm run lint` sin errores.
- Los datos de prueba se borraron de la base al terminar.

**Estado:** ✅ terminada.

---

### Etapa 4 — Notificaciones por email y deploy (CU8 y CU9)

Los mails se mandan con **Nodemailer** por el SMTP de Gmail, desde la cuenta del complejo.
Las credenciales van por variables de entorno (`GMAIL_USER` y `GMAIL_APP_PASSWORD`),
nunca en el código. Cada mail tiene versión HTML (con los colores del logo) y versión de
texto plano.

#### CU9 — Aviso de nueva reserva al panel

Cada reserva confirmada (desde la página pública o cargada por el admin) genera un mail a
`ADMIN_NOTIFICATION_EMAIL` con la cancha, el día, el horario, el valor y los datos del
cliente.

- El aviso se **registra en `notificaciones` dentro de la misma transacción de la
  reserva** (`tipo_notificacion = 'nueva_reserva'`, `enviado = false`): existe si y solo
  si el turno se guardó.
- El mail se manda **después de responderle al usuario** (con `after()` de Next.js), así la
  reserva no se demora. Si sale bien, se marca `enviado = true`.
- **Si el mail falla, la reserva no falla:** el error queda en el log, la notificación queda
  con `enviado = false` y la próxima llamada del cron la reintenta (mientras el turno no
  haya empezado).

#### CU8 — Recordatorios de turnos

La ruta `/api/recordatorios` la dispara [cron-job.org](https://cron-job.org) cada 15 minutos.

- **Protegida por token:** hay que mandar `CRON_SECRET` en el header
  `Authorization: Bearer <token>` (o como `?token=<token>`). Si falta o no coincide,
  responde **401** y no hace nada. Si `CRON_SECRET` no está configurado, rechaza todo.
- **Ventana configurable:** busca los turnos vigentes que empiezan entre
  `RECORDATORIO_DESDE_MINUTOS` y `RECORDATORIO_HASTA_MINUTOS` desde la llamada (por
  defecto, **entre 1 y 2 horas**). Como el cron corre cada 15 minutos, cada turno queda
  dentro de la ventana en unas 4 llamadas.
- A cada uno le manda un recordatorio **al cliente** (`usuarios.gmail`) y **al admin**, y los
  registra en `notificaciones` (`tipo_notificacion = 'recordatorio'`). Si el cliente
  responde el mail, la respuesta le llega al complejo.
- **Sin duplicados**, aunque se llame muchas veces o dos llamadas coincidan:
  - un índice único en `notificaciones` por (tipo, turno, destinatario) impide registrar
    dos veces el mismo recordatorio (migración `drizzle/0004_notificaciones_unicas.sql`);
  - antes de enviar, cada mail se "toma" con un `UPDATE` atómico que solo funciona si sigue
    sin enviar: si dos procesos llegan a la vez, solo uno lo manda.
- **Reintentos:** si un recordatorio falla, se vuelve a intentar en las próximas llamadas
  (dejando al menos 5 minutos entre intentos) mientras el turno siga en la ventana. En
  `fecha_envio` queda la hora del envío, o la del último intento si todavía no salió.
- Los mails se mandan en paralelo y con la conexión reutilizada, así la ruta responde
  rápido. Devuelve un resumen en JSON: turnos en la ventana, enviados y fallidos.

Un turno reservado con menos de 1 hora de anticipación no recibe recordatorio (ya no entra
en la ventana), pero sí genera el aviso de nueva reserva.

#### Deploy en Vercel

1. Importar el repositorio en Vercel (detecta Next.js solo; no hace falta configurar el
   build).
2. En **Settings → Environment Variables**, cargar: `DATABASE_URL`, `SESSION_SECRET`,
   `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `ADMIN_NOTIFICATION_EMAIL` y `CRON_SECRET`
   (opcionales: `RECORDATORIO_DESDE_MINUTOS` y `RECORDATORIO_HASTA_MINUTOS`). **No** cargar
   `MAIL_SIMULADO` ni las `SEED_*`.
3. Si la base de producción es distinta de la de desarrollo, aplicar las migraciones y el
   seed apuntando a ella (`npm run db:migrate` y `npm run db:seed` con su `DATABASE_URL`).
4. En cron-job.org, crear un cronjob:
   - **URL:** `https://<tu-dominio>/api/recordatorios`
   - **Horario:** cada 15 minutos.
   - **Método:** GET.
   - **Header:** `Authorization` = `Bearer <el mismo valor de CRON_SECRET>`
     (en *Advanced → Headers*).
   - Conviene activar el aviso por mail de cron-job.org si la ejecución falla.

#### Verificación realizada

- Prueba automática contra la base real (27 comprobaciones), con los mails simulados:
  - La reserva registra el aviso pendiente; con Gmail sin configurar el envío falla pero
    la reserva no, y queda `enviado = false` con el intento registrado.
  - No se reintenta antes de 5 minutos; después, el cron reintenta y sale.
  - Solo entra el turno que empieza dentro de la ventana: uno anterior, uno posterior y
    uno cancelado no reciben recordatorio. Recordatorio al cliente y al admin.
  - Segunda llamada: no manda nada ni crea filas nuevas. **Tres llamadas simultáneas:**
    cada recordatorio se manda una sola vez.
  - Ventana por variables (y vuelta a la de por defecto si los valores son inválidos).
  - Plantillas: los datos del cliente se escapan en el HTML.
  - Ruta: sin token, con token incorrecto (query o header) y sin `CRON_SECRET` → 401; con
    el token correcto por header o por query → 200 con el resumen.
- Se volvieron a correr las pruebas de las etapas anteriores: torneos y finanzas sin fallas.
  En la de turnos, la única falla es de la propia prueba: espera un nombre fijo para el
  ganador de las 6 reservas simultáneas, que es al azar (el sistema dejó entrar una sola,
  como corresponde).
- `npm run build` sin errores ni advertencias; `npm run typecheck` y `npm run lint` sin
  errores.
- Los datos de prueba se borraron de la base al terminar.

**Estado:** ✅ terminada.

---

### Mejora — Solicitud de inscripción a torneos desde la web

Antes los torneos aparecían en la web recién al publicar el fixture y solo el admin podía
inscribir equipos. Ahora:

- Un torneo se ve en `/torneos` **desde que se crea**, con el botón "Inscribir equipo"
  (`/torneos/<id>/inscribir`) mientras la inscripción está abierta.
- La solicitud queda **pendiente** hasta que el admin la **acepta o rechaza** en el panel. Ya
  no hace falta cerrar la inscripción para evaluar. En el listado del panel se ve cuántas hay
  "para evaluar".
- En la web se muestran solo los **nombres de los equipos aceptados**, nunca teléfonos ni DNI.
  El fixture se sigue viendo recién al publicarlo.
- Si la fecha del torneo ya pasó y la inscripción sigue abierta, el torneo no se ve en la web
  y el panel avisa que hay que cambiar la fecha.
- Un equipo rechazado no se puede volver a aceptar si alguno de sus jugadores ya está en otro
  equipo del torneo.

No hizo falta cambiar la base de datos. Código: `lib/torneos/acciones-publicas.ts` (acción
pública) y `inscribirEquipo` / `evaluarInscripcion` en `lib/torneos/servicio.ts`.

**Verificación:** 17 comprobaciones automáticas contra la base real (solicitud, aprobación,
rechazo, DNI repetido, inscripción cerrada, fecha pasada, fixture sin publicar), la prueba de
torneos de la Etapa 2 sin fallas, y el formulario público probado en el navegador con vista de
celular. Los datos de prueba se borraron.

### Mejora — Precios editables, torneo Americano y vista de celular

**1. Precios de los turnos.** Nueva sección **Precios** en el panel (`/admin/precios`): un
precio por cancha, que se aplica a las **reservas nuevas**.

- Cada turno guarda el precio con el que se reservó (columna `turnos.precio`).
- Si después cambia el precio de la cancha, los turnos ya reservados mantienen el suyo:
  el ingreso, los mails y los recordatorios usan ese precio.
- Archivos: `lib/turnos/precios.ts` (acción) y `app/admin/(panel)/precios/page.tsx`.
- La migración se hizo en dos pasos porque la base es la misma para local y producción:
  - `0005` agrega la columna (opcional) y copia el precio actual a los turnos existentes.
  - `0006` la vuelve obligatoria. Se aplica al publicar, cuando el sitio ya guarda el precio.

**2. Formato Americano (8 jugadores).** Al crear un torneo se elige el **tipo**: "Por equipos"
(eliminación o grupos, como antes) o "Americano".

- **Inscripción individual:** nombre, DNI, teléfono y categoría, desde la web o el panel.
  - Cada jugador se guarda como un equipo de un solo jugador, así se reusa todo el flujo de
    inscripción y aprobación.
  - El cupo es de 8: no se acepta ni se anota un noveno.
  - El tipo de torneo no se puede cambiar una vez que hay inscriptos.
  - El americano se juega solo en la cancha de pádel.
- **Fixture:** 7 rondas de 2 partidos (14 en total), pareja contra pareja.
  - Los lugares se sortean y las rondas salen de una tabla fija (`RONDAS_AMERICANO` en
    `lib/torneos/fixture.ts`).
  - Cada jugador forma pareja una vez con cada uno de los otros 7.
  - Cada jugador se enfrenta exactamente 2 veces con cada uno de los otros 7.
  - Hay una sola cancha de pádel, así que los 2 partidos de cada ronda se juegan uno después
    del otro, en orden (#1 a #14). Los horarios de la cancha los elige el admin
    (ver "Horarios del torneo libres y partidos en orden").
- **Resultados:** el admin carga los games de cada pareja. No hay empates.
- **Tabla de posiciones:**
  - Se ordena por partidos ganados.
  - Si hay empate, desempata la diferencia de games y después los games a favor.
  - El campeón es el primero de la tabla. Si quedan empatados en todo, no se nombra campeón.
  - El torneo se finaliza solo cuando tiene los 14 resultados.
- **Base de datos:** migración `0007`.
  - Se agregan las columnas `companero1_id`, `companero2_id`, `games1` y `games2` en
    `partidos`, y el valor `americano` en formato y fase.
  - Son columnas opcionales, así que los torneos anteriores no cambian.

**3. Vista de celular.** Se revisaron las páginas a 375 px de ancho.

- **Encabezado público:** el menú pasa a una segunda fila.
- **Reservas:** la tira de días ya no ensancha la página.
- **Panel:** el menú pasa a dos renglones en el celular, así se ven todas las secciones.
- **Americano en el panel:** el formulario de games deja los campos chicos y el nombre de la pareja a la vista.
- **Fixture:**
  - Las tablas se desplazan de costado si no entran.
  - Las rondas de eliminación se deslizan con "snap".
  - Los nombres largos bajan de línea.

**Verificación:**

- 31 comprobaciones automáticas contra la base real:
  - Tabla de rondas: parejas y rivales.
  - Inscripción individual y cupo de 8.
  - Fixture de 14 partidos con sus horarios.
  - Carga de games, tabla y finalización.
  - El precio que guarda un turno, y que se mantiene al cambiar el precio de la cancha.
- Las pruebas anteriores de torneos e inscripción, sin fallas.
- Las páginas públicas y las del panel, vistas en el navegador en tamaño celular, con un resultado cargado desde el panel.
- Arreglo de paso: una dirección inválida como `/admin/torneos/abc` ahora muestra "no encontrado" en vez de un error.
- Los datos de prueba se borraron.

### Mejora — Horarios del torneo libres y partidos en orden

Antes, al generar el fixture, cada partido ocupaba un horario de la cancha (un bloqueo por
partido). Pero un partido suele durar menos que un turno, así que sobraban horarios
bloqueados. Ahora:

- **Al generar el fixture**, el admin marca los horarios de la cancha que quiera bloquear
  para el torneo, los que le parezcan. No tienen que coincidir con la cantidad de partidos.
- **Partidos:** no tienen horario. Se muestran solo con su número de orden (#1, #2, #3…) y
  se juegan en ese orden.
- **Después de generar el fixture**, mientras el torneo no termine, en el paso "Horarios de
  la cancha para el torneo" se puede:
  - **Bloquear más horarios.**
  - **Liberar** los que no se usen, que vuelven a quedar disponibles para reservas.
- **En la web**, la página del torneo muestra los "Días y horarios" en que se juega. Los
  horarios seguidos del mismo día se juntan, por ejemplo "de 14:00 a 18:30 hs".
- **Torneos anteriores:** quedan como estaban. Siguen mostrando el horario de cada partido,
  y esos bloqueos no se pueden liberar.
- **Bloqueos de un torneo:** no se editan ni se cancelan desde la sección Bloqueos, sino
  desde el torneo. Si se borra el torneo, se borran sus bloqueos.

**Base de datos:** migración `0008`.
- Agrega `bloqueos.torneo_id`, opcional.
- Asocia a su torneo los bloqueos de los torneos anteriores.

**Verificación:**
- 17 comprobaciones automáticas nuevas contra la base real:
  - Fixture con menos horarios que partidos.
  - Partidos sin horario.
  - Reserva rechazada en un horario del torneo.
  - Sumar y liberar horarios, y que no se pueda una vez finalizado.
  - Resumen para la web.
  - Bloqueos de torneos anteriores.
  - Borrado del torneo.
- Las pruebas anteriores de torneos, Americano e inscripción, adaptadas, sin fallas.
- Las pantallas, probadas en el navegador en tamaño celular.
- Los datos de prueba se borraron.

### Mejora — Eliminar torneos

Al final de la pantalla de cada torneo en el panel hay una sección **Eliminar torneo**, que
funciona en cualquier estado del torneo. Pide confirmación, porque no se puede deshacer.

- **Qué se borra:** el torneo, sus inscripciones (equipos y jugadores), el fixture con los
  resultados y el aviso publicado.
- **Horarios:** los horarios de cancha bloqueados para el torneo vuelven a quedar libres para
  reservas.
- **Código:** `eliminarTorneo` en `lib/torneos/servicio.ts`. Se borra el torneo y la base borra
  en cascada lo que depende de él; después se borran sus equipos, que no se comparten con
  otros torneos.
- **Base de datos:** no hizo falta cambiarla.

**Verificación:** 9 comprobaciones automáticas contra la base real.
- Se eliminó un torneo publicado, con resultados y con bloqueos nuevos y anteriores.
- No quedó nada de ese torneo, el horario volvió a estar libre y los demás torneos no se
  tocaron.

### Mejora — Turnos y bloqueos fijos

Nueva sección **Fijos** en el panel, para cargar algo que se repite todas las semanas el
mismo día y horario, sin fecha de fin. Por ejemplo, "los martes de 11:00 a 12:30".

- **Turno fijo:** un cliente que juega todas las semanas. Se elige la cancha, el día, uno de
  los turnos de esa cancha y los datos del cliente.
- **Bloqueo fijo:** clases u otro uso de la cancha. Se elige un horario libre, de a 30 minutos,
  y el motivo.

**Cómo funciona:**
- Cada semana es un turno o un bloqueo común. Por eso aparece en la agenda, la web lo muestra
  ocupado, el cliente recibe el recordatorio de siempre y cada semana se puede cancelar sola
  desde Turnos o Bloqueos.
- Las semanas se cargan con dos meses de anticipación, lo mismo que puede reservar un cliente
  desde la web. El cron que manda los recordatorios (`/api/recordatorios`) va sumando las
  semanas nuevas, así el fijo sigue para siempre.
- **Horario ocupado:** si una semana ya hay un turno, un bloqueo o un torneo en ese horario,
  esa semana se saltea. El panel avisa qué fechas se saltearon, y en la lista de fijos se ven
  las semanas sin turno o sin bloqueo.
- **Finanzas:** cada semana de un turno fijo registra su ingreso con la fecha del día que se
  juega, no con la fecha de carga.
- **Mails:** no se manda el aviso de "nueva reserva" por cada semana; solo el recordatorio
  antes de cada turno.
- **Eliminar un fijo:** se borran las semanas que todavía no pasaron. Los turnos se cancelan
  sin cargo y se saca su ingreso. Las semanas ya jugadas quedan registradas.

**Código:**
- `lib/fijos/servicio.ts`: crear, extender (lo llama el cron) y eliminar.
- `lib/fijos/consultas.ts`: la lista, con las próximas fechas y las semanas sin cargar.
- `insertarTurno` en `lib/turnos/servicio.ts`: separa del alta de un turno la parte que
  comparten la reserva común y el turno fijo.

**Base de datos:** migración `0009`.
- Tabla nueva `fijos`.
- Columna opcional `fijo_id` en `turnos` y en `bloqueos`.

**Verificación:**
- 24 comprobaciones automáticas nuevas contra la base real:
  - Validaciones.
  - Semanas creadas y la ocupada salteada.
  - Precio, ingreso en la fecha del turno y sin aviso de nueva reserva.
  - Reserva rechazada sobre el fijo.
  - Lista con próximas fechas y semanas sin cargar.
  - El cron suma las semanas que faltan sin duplicar.
  - Bloqueo fijo.
  - Eliminar el fijo libera el horario y saca los ingresos.
- Las pruebas anteriores, sin fallas.
- La pantalla, probada en el navegador en tamaño celular: alta y eliminación de un bloqueo
  fijo.
- Los datos de prueba se borraron.
