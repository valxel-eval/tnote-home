import { loadConfig, read } from "../helpers/nginx";

// AC-9: the server continues the caller's W3C trace.
test("otel_module_propagates_caller_trace", () => {
  expect(read("nginx-main.conf")).toMatch(/^load_module\s+modules\/ngx_otel_module\.so;/m);
  expect(read("Dockerfile")).toMatch(/FROM nginxinc\/nginx-unprivileged:\S*-otel/);
  expect(read("Dockerfile")).toContain("COPY nginx-main.conf /etc/nginx/nginx.conf");
  const hook = read("docker/31-otel.sh");
  expect(hook).toContain("otel_trace on;");
  expect(hook).toContain("otel_trace_context propagate;");
  expect(hook).toContain("otel_service_name tnote-home;");
  expect(read("nginx-main.conf")).toContain("include /etc/nginx/conf.d/*.conf;");
  expect(loadConfig().text).not.toMatch(/otel_trace_context\s+(ignore|inject)/);
});
