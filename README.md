# Producto Imposible

Juego multijugador party game en tiempo real para inventar productos absurdos, diseñar carteles publicitarios con editor HTML5 Canvas, defenderlos en directo e invertir dinero ficticio.

## Arquitectura y estructura de carpetas

- `server.ts`: Punto de entrada del servidor Node.js + Express + Socket.IO (y Vite en desarrollo).
- `server/`
  - `types.ts`: Modelos autoritativos del juego y DTOs saneados por fase/jugador.
  - `store.ts`: Persistencia en disco (`data/rooms.json`) con escritura atómica y limpieza por TTL.
  - `gameEngine.ts`: Lógica pura de rondas, sorteos 1-a-1 sin exclusiones, validación de inversiones y ocultamiento estricto de información privada.
  - `socketHandlers.ts`: Gestión de salas, reconexión por token, temporizadores sincronizados y eventos Socket.IO.
- `src/`
  - `types/game.ts`: Tipos compartidos en cliente.
  - `lib/socket.ts`: Cliente Socket.IO (`VITE_SOCKET_URL`) y gestión de sesión por pestaña (`sessionStorage`).
  - `lib/sound.ts`: Efectos de sonido sintetizados mediante Web Audio API.
  - `components/`: Vistas modulares para cada fase (`HomeScreen`, `LobbyScreen`, `WriteProblemPhase`, `WriteRestrictionPhase`, `PosterEditorPhase`, `PresentationPhase`, `InvestorPhase`, `RoundResultsPhase`, `FinalResultsPhase`).

## Instalación y ejecución

### 1. Instalar dependencias

```bash
npm install
```

### 2. Configurar variables de entorno

Copia `.env.example` a `.env` y ajusta las variables si despliegas frontend y backend por separado:

```env
PORT=3000
CORS_ORIGIN=""
VITE_SOCKET_URL=""
DATA_DIR=""
```

### 3. Ejecutar en desarrollo (frontend + backend juntos)

```bash
npm run dev
```

Abre `http://localhost:3000`.

### 4. Compilar y ejecutar en producción

```bash
npm run build
NODE_ENV=production npx tsx server.ts
```

### Despliegue separado (Frontend y Backend)

- **Backend** (Render, Railway, Fly.io, VPS): configura `PORT` y `CORS_ORIGIN=https://tu-frontend.com`, y ejecuta `NODE_ENV=production npx tsx server.ts`.
- **Frontend** (Vercel, Netlify, Cloudflare Pages): configura `VITE_SOCKET_URL=https://tu-backend.com`, ejecuta `npm run build` y publica la carpeta `dist/`.
