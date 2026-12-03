#!/bin/sh
# Server traces: the nginx OpenTelemetry module continues the caller's W3C trace (traceparent) and
# exports spans to the data plane's collector over OTLP/gRPC. Runs at container start (nginx image
# entrypoint hook).
#   OTEL_COLLECTOR_ENDPOINT   host:port, e.g. otel-collector.observability:4317 (unset: no spans exported)
set -eu

out=/etc/nginx/conf.d/otel.conf
case "${OTEL_COLLECTOR_ENDPOINT:-}" in
  *[!A-Za-z0-9._:-]*)
    echo "31-otel.sh: OTEL_COLLECTOR_ENDPOINT may only hold letters, digits and . _ : -" >&2
    exit 1
    ;;
esac

if [ -z "${OTEL_COLLECTOR_ENDPOINT:-}" ]; then
  echo "# No collector: spans are not exported." >"$out"
  echo "31-otel.sh: OTEL_COLLECTOR_ENDPOINT is not set; spans are not exported"
  exit 0
fi

cat >"$out" <<CONF
otel_exporter {
    endpoint ${OTEL_COLLECTOR_ENDPOINT};
}
otel_service_name tnote-home;
otel_trace on;
otel_trace_context propagate;
CONF
echo "31-otel.sh: spans go to ${OTEL_COLLECTOR_ENDPOINT}"
