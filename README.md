# Recallyah · Panel del gimnasio

Panel web para el encargado del gimnasio: socios, mensualidades (sin montos),
constructor de rutinas, cuestionario y mediciones InBody, QR del gym y personal.
Spec: `Downloads/panel-gimnasio-mvp.md`.

Comparte **el mismo backend** que la app y que `recalia-admin`:
`recallyah/backend` (módulo `src/modules/gyms`, rutas `/api/gym/*` y `/api/admin/gyms`).

## Levantar en local

```bash
# 1. Backend (en recallyah/backend): MySQL arriba + migración del panel
npm run db:up
npx prisma migrate deploy
npm run start:dev                       # http://localhost:8787/api

# 2. Este panel
cp .env.example .env.local
npm install
npm run dev                             # http://localhost:5191
```

## Cómo entra un gimnasio

1. El backoffice de Recallyah lo da de alta: `POST /api/admin/gyms`
   `{ name, ownerEmail, location?, ownerName?, ownerPhone? }` (rol `admin:billing`).
   Se le copian ~36 ejercicios en español y las 5 preguntas base del cuestionario.
2. El dueño entra al panel con **su cuenta de Recallyah** (ese mismo correo).
3. Desde "Mi gimnasio → Personal" agrega encargados y entrenadores por correo.

## Decisiones

- **Aislamiento:** el header `X-Gym-Id` solo elige el gym; `GymGuard` verifica en
  `gym_staff` que el correo de la sesión sea personal activo y de ahí saca el rol.
  Todos los servicios filtran por ese `gymId`.
- **Roles:** Dueño (todo) · Encargado (todo menos borrar) · Entrenador (rutinas y
  medidas, no ve pagos). Matriz en `backend/src/modules/gyms/domain/permissions.ts`.
- **Pagos:** "Marcar como pagado" extiende un mes **desde el vencimiento** (si
  debía dos meses y paga uno, sigue debiendo uno). Se puede deshacer por 1 minuto.
- **Baja:** solo "Dar de baja al fin de mes"; se puede eliminar recién desde el mes
  siguiente.
- **Rutinas:** asignar **copia** la plantilla al socio. Editar la plantilla no
  cambia lo que ya tiene cada socio; "Ajustar solo para este socio" edita su copia.
- **Socio ↔ usuario de la app:** sin FK; se vinculan por correo al leer.
- **Escala:** compacta tipo ERP (referencia visual: Plaxp, plaxp.com): texto base 14 px, controles de 34–36 px. Letra Bricolage Grotesque.
- **Responsive:** un solo corte en 1024 px. Arriba de eso, menú lateral; abajo, barra superior (gym + salir) y las 5 secciones en una barra fija abajo.
- **Sesión:** token en `sessionStorage` (sobrevive a recargar, se borra al cerrar
  el navegador).

## Pendiente (depende de los cambios de la app)

- Pestaña **Avance**: hoy dice si el socio ya usa la app; los días entrenados y las
  rutinas completadas llegan cuando la app consuma las rutinas del gym.
- QR: codifica `VITE_QR_BASE_URL/<token>`; la app tiene que abrir ese enlace y
  validar el correo contra los socios del gym.
- Pro del gym (dura un mes más tras salir del gym) y su separación en ingresos
  del backoffice.
