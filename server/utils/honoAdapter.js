/**
 * Wraps an Express-style controller — function(req, res) — so it can be
 * used as a Hono route handler, without rewriting any controller code.
 *
 * Supports the exact subset of req/res the controllers use:
 *   req.body, req.params, req.query
 *   res.status(code).json(obj)  /  res.json(obj)
 */
export const toHono = (controller) => {
  return async (c) => {
    let body = {};
    const method = c.req.method;
    if (method !== 'GET' && method !== 'HEAD') {
      try {
        body = await c.req.json();
      } catch {
        body = {};
      }
    }

    const req = {
      body,
      params: c.req.param(),
      query: c.req.query(),
      headers: Object.fromEntries(c.req.raw.headers),
    };

    let statusCode = 200;
    let resolved;

    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(data) {
        resolved = c.json(data, statusCode);
        return resolved;
      },
      send(data) {
        resolved = c.body(typeof data === 'string' ? data : JSON.stringify(data), statusCode);
        return resolved;
      },
    };

    await controller(req, res);

    // Fallback in case a controller forgot to send a response
    return resolved ?? c.json({ error: 'No response from handler' }, 500);
  };
};
