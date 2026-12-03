import { conf, logFormat } from "../helpers";

test("log_excludes_personal_fields", () => {
  expect(logFormat()).not.toMatch(
    /remote_addr|http_cookie|http_user_agent|http_referer|request_body|http_x_forwarded_for/,
  );
});

test("secret_in_request_never_logged", () => {
  const fmt = logFormat();
  expect(fmt).not.toMatch(/\$request\b|\$request_uri|\$args|\$query_string|\$uri/);
  expect(fmt).toContain("$route"); // the route's kind, not its path
  expect(fmt).toContain("escape=json");
  expect(conf).toMatch(/access_log \/var\/log\/nginx\/access\.log json;/);
});
