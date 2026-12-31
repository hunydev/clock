interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    // The page measures its own clock error against this value.
    if (new URL(request.url).pathname === '/now') {
      return new Response(String(Date.now()), {
        headers: { 'content-type': 'text/plain', 'cache-control': 'no-store' },
      });
    }
    return env.ASSETS.fetch(request);
  },
};
