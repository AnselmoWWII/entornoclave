// Temporary GoDaddy preview only; not a production server.
import { createServer } from 'vite';

const port = Number(process.env.PORT ?? 5173);
const server = await createServer({ server: { host: '0.0.0.0', port, strictPort: true, ws: false, hmr: false, open: false } });
await server.listen();
server.printUrls();
for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, async () => { await server.close(); process.exit(0); });
