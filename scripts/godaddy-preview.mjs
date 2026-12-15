// Temporary GoDaddy preview only; not a production server.
import { createServer } from 'vite';

const proxyProbe = {
  name: 'preview-proxy-probe',
  configureServer(vite) {
    vite.middlewares.use((req, res, next) => {
      if (req.method !== 'GET' || req.url !== '/__proxy-probe') return next();
      const marker = '198.51.100.23';
      const chain = String(req.headers['x-forwarded-for'] ?? '').split(',').map(s => s.trim());
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify({
        forwardedForContainsMarker: chain.includes(marker),
        forwardedForEndsMarker: chain.at(-1) === marker,
        realIpIsMarker: req.headers['x-real-ip'] === marker,
        forwardedProtoIsHttps: req.headers['x-forwarded-proto'] === 'https'
      }));
    });
  }
};
const port = Number(process.env.PORT ?? 5173);
const server = await createServer({ plugins: [proxyProbe], server: { host: '0.0.0.0', port, strictPort: true, ws: false, hmr: false, open: false, allowedHosts: ['ieswviwju8.preview.c39.airoapp.ai'] } });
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
