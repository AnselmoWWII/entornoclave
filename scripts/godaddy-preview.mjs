// Temporary GoDaddy preview only; not a production server.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const port = String(process.env.PORT ?? 5173);
const vite = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url));

const child = spawn(
  process.execPath,
  [vite, '--host', '0.0.0.0', '--port', port, '--strictPort'],
  { stdio: 'inherit' }
);

child.on('error', (error) => {
  console.error(error);
  process.exitCode = 1;
});

child.on('exit', (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => child.kill(sig));
}
