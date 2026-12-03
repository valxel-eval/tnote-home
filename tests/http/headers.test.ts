import { conf, headers } from "../helpers";

test("no_set_cookie_on_any_response", () => {
  expect(conf + headers).not.toMatch(/set-cookie|add_header Set-Cookie|proxy_cookie|userid on/i);
});

test("request_cookie_does_not_create_cookie", () => {
  expect(conf).not.toMatch(/\$http_cookie|\$cookie_|userid/);
});
