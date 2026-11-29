# Producto Imposible

Juego multijugador de fiesta, en tiempo real, para inventar productos absurdos, diseñar sus carteles publicitarios, defenderlos en directo e invertir dinero ficticio. Sin registro ni descargas.

## Cómo se juega

1. Una persona crea una sala y comparte el código (hasta 12 jugadores).
2. Cada jugador escribe un problema absurdo.
3. Cada jugador añade una restricción a uno de los problemas.
4. A cada uno le toca una combinación y diseña el cartel de un producto que la resuelva.
5. Todos presentan su invento.
6. Cada jugador reparte su presupuesto ficticio entre los productos de los demás.

El administrador de la sala configura las rondas, los tiempos y el presupuesto.

## Tecnología

- **Cliente:** React, Vite, Tailwind CSS y HTML5 Canvas.
- **Servidor:** Cloudflare Workers con un Durable Object por sala.
- **Comunicación:** WebSocket nativo en `/ws/<código-de-sala>`.

## Estructura

| Ruta | Contenido |
| --- | --- |
| `worker/index.ts` | Salas, conexiones, temporizadores, persistencia y caducidad |
| `server/gameEngine.ts` | Lógica de las rondas y validaciones |
| `server/types.ts` | Modelos del juego |
| `src/components/` | Pantallas de cada fase |
| `src/lib/` | Conexión con el servidor y sonido |
| `src/types/game.ts` | Tipos del cliente |
| `src/legal/` | Textos legales |
| `wrangler.jsonc` | Configuración de Cloudflare |

## Desarrollo

Necesitas Node.js 22.12 o superior.

```bash
npm install
npm run build
npx wrangler dev
```

Abre la dirección que muestre Wrangler (por defecto, `http://localhost:8787`). Después de cambiar el cliente, vuelve a ejecutar `npm run build`.

Para comprobar los tipos del cliente: `npm run lint` (no incluye `worker/`).

## Despliegue

```bash
npm run build
npx wrangler deploy
```

La primera vez, Wrangler te pedirá iniciar sesión en Cloudflare.

Si publicas el cliente en un dominio distinto del Worker, define `VITE_SOCKET_URL=https://tu-worker` al compilar.

## Privacidad y textos legales

- Antes de publicar, rellena tus datos en `src/legal/config.ts`.
- Las salas se borran tras 12 horas sin actividad. Si cambias el plazo, actualiza `ROOM_TTL_MS` en `worker/index.ts` y `horasConservacion` en `src/legal/config.ts`.
- Si añades analítica, cuentas, publicidad, pagos u otros servicios externos, revisa los textos legales.