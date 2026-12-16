import client from 'prom-client';

export function createMetrics() {
  const register = new client.Registry();
  client.collectDefaultMetrics({ register });

  const labelNames = ['method', 'route', 'status'];
  const httpRequests = new client.Counter({
    name: 'http_requests_total',
    help: 'Total number of HTTP requests',
    labelNames,
    registers: [register],
  });
  const httpDuration = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'HTTP request duration in seconds',
    labelNames,
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
    registers: [register],
  });
  const linksCreated = new client.Counter({
    name: 'links_created_total',
    help: 'Total number of short links created',
    registers: [register],
  });
  const redirects = new client.Counter({
    name: 'link_redirects_total',
    help: 'Total number of redirects served',
    registers: [register],
  });

  const middleware = (req, res, next) => {
    const stop = httpDuration.startTimer();
    res.on('finish', () => {
      const labels = {
        method: req.method,
        route: req.route?.path ?? 'unmatched',
        status: String(res.statusCode),
      };
      httpRequests.inc(labels);
      stop(labels);
    });
    next();
  };

  return { register, middleware, linksCreated, redirects };
}
