# tnote-home service level objectives (dev)

Measured over 7 days from the platform's ingress and mesh request metrics, for `GET /` and
`GET /healthz`.

- Availability: 99.5% of requests are non-5xx.
- Latency: p95 ≤ 300 ms and p99 ≤ 1 s.

Every request also writes one JSON log line (time, method, path, status, duration_ms, trace_id) to
stdout, and the nginx OpenTelemetry module continues the caller's W3C trace.
