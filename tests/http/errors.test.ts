import { conf } from "../helpers";

test("error_bodies_leak_nothing", () => {
  expect(conf).toMatch(/server_tokens off;/);
  expect(conf).not.toMatch(/autoindex on|more_set_headers|add_header Server/);
});
