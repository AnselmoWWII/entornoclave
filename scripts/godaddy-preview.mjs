// Temporary GoDaddy preview only; not a production server.
import { createServer } from 'vite';
// Temporary Preview-only digest credential experiment; remove after testing.
const digestProbe = {
  name: 'preview-digest-credential-probe',
  enforce: 'pre',
  transformIndexHtml() {
    return [{ tag: 'script', injectTo: 'head-prepend', children: `
      (() => {
        const originalFetch = window.fetch;
        window.fetch = function (input, init) {
          try {
            const raw = input instanceof Request ? input.url : String(input);
            const url = new URL(raw, location.href);
            if (url.origin === location.origin && url.pathname === '/api/news/v1/list-feed-digest') {
              return originalFetch.call(this, input, { ...init, credentials: 'same-origin', cache: 'no-store' });
            }
          } catch {}
          return originalFetch.call(this, input, init);
        };
      })();
    ` }];
  },
  configureServer(vite) {
    vite.middlewares.use((req, res, next) => {
      if ((req.url || '').split('?')[0] === '/api/news/v1/list-feed-digest') {
        const setHeader = res.setHeader;
        res.setHeader = function (name, value) {
          return setHeader.call(this, name, String(name).toLowerCase() === 'cache-control' ? 'private, no-store' : value);
        };
        res.setHeader('Cache-Control', 'private, no-store');
      }
      next();
    });
  },
};


const port = Number(process.env.PORT ?? 5173);
const server = await createServer({ server: { host: '0.0.0.0', port, strictPort: true, ws: false, hmr: false, open: false, allowedHosts: ['ieswviwju8.preview.c39.airoapp.ai'] } , plugins: [digestProbe] });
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
