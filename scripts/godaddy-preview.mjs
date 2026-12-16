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
(async () => { const urlSet = Boolean(process.env.UPSTASH_REDIS_REST_URL); const tokenSet = Boolean(process.env.UPSTASH_REDIS_REST_TOKEN); console.log('preview-redis-env', { urlSet, tokenSet }); if (!urlSet) return; if (!tokenSet) return; try { const { redisPipelineStrict } = await import('../api/_upstash-json.js'); const entries = await redisPipelineStrict([['PING']], 5000, true); console.log('preview-redis-ping', entries[0]?.result === 'PONG' ? 'PONG' : 'unexpected-result'); } catch (err) { const message = err instanceof Error ? err.message : ''; const match = /^Redis pipeline HTTP ([0-9]{3})$/.exec(message); const outcome = match ? 'HTTP ' + match[1] : err?.name === 'TimeoutError' ? 'timeout' : message.startsWith('Redis pipeline returned malformed response') ? 'malformed' : 'transport-or-other'; console.log('preview-redis-ping', outcome); } })();
