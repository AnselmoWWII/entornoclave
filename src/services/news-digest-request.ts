// The GoDaddy preview proxy authenticates the page and API with the same
// browser session. Never attach that session to a shared CDN request.
export function fetchMarkedDigest(markedUrl: string, signal: AbortSignal): Promise<Response> {
  if (typeof location !== 'undefined' && location.hostname.endsWith('.preview.c39.airoapp.ai')) {
    const url = new URL(markedUrl, location.href);
    if (url.origin === location.origin && url.pathname === '/api/news/v1/list-feed-digest') {
      url.searchParams.delete('public');
      return globalThis.fetch(url.href, { method: 'GET', credentials: 'same-origin', signal });
    }
  }
  return globalThis.fetch(markedUrl, { method: 'GET', credentials: 'omit', signal });
}
