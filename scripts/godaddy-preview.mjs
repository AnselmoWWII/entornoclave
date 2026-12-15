// Temporary GoDaddy preview only; not a production server.
import { createServer } from 'vite';

const port = Number(process.env.PORT ?? 5173);
const server = await createServer({ server: { host: '0.0.0.0', port, strictPort: true, ws: false, hmr: false, open: false, allowedHosts: ['ieswviwju8.preview.c39.airoapp.ai'] } });
server.httpServer.prependListener('request', function(req, res) {
  if (req.url === '/') res.on('finish', function() {
    console.log('preview-root', req.method, req.headers.host, res.statusCode);
  });
});
await server.listen();
server.printUrls();
fetch('http://127.0.0.1:' + port + '/').then(function(res) {
  console.log('preview-self-check', res.status);
  return res.text();
}).catch(function(err) {
  console.log('preview-self-check-error', err.message);
});
for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, async () => { await server.close(); process.exit(0); });
const loopbackProbe = (await import('node:net')).createServer(); loopbackProbe.once('error', (err) => console.log('loopback-probe-error', err.code)); loopbackProbe.listen(0, '127.0.0.1', () => { console.log('loopback-probe-ok'); loopbackProbe.close(); });
