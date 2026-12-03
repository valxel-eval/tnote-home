import { conf, headers, html } from "../helpers";

test("no_credentials_gets_200_not_redirect", () => {
  expect(conf).not.toMatch(/return 30\d|rewrite .* redirect|auth_request|auth_basic/);
});

test("bogus_credentials_are_ignored", () => {
  // Nothing reads Authorization or Cookie, so no value of them can turn into a 401 or 403.
  expect(conf).not.toMatch(/\$http_authorization|\$http_cookie|\$cookie_|return 40[13]/);
});

test("request_data_never_reflected", () => {
  // The only response bodies nginx writes itself are fixed strings; none uses a request variable.
  const returns = conf.match(/return \d+ [^;]*;/g) ?? [];
  expect(returns.length).toBeGreaterThan(0);
  for (const r of returns) expect(r).not.toMatch(/\$(arg_|args|uri|request_uri|http_|host)/);
  expect(headers).not.toMatch(/\$/);
  expect(html).not.toMatch(/\$\{|\{\{/);
});
