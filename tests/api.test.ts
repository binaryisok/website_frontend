import { spawnSync } from "node:child_process";
import test from "node:test";
import assert from "node:assert/strict";
import Ajv from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { randomUUID } from "node:crypto";
import spec from "../contracts/openapi.json";
import { studyApi, session } from "../lib/api/client";
test("expired session refreshes once and respects the error envelope", async (t) => {
  const ajv = addFormats(new Ajv({ strict: false }));
  const validate = ajv.compile(spec.components.schemas.ApiError);
  const error = {
    code: "UNAUTHORIZED",
    message: "Expired",
    details: {},
    request_id: randomUUID(),
  };
  assert.ok(validate(error));
  assert.equal(validate({ ...error, details: null }), false);
  const tokens = { access_token: randomUUID(), refresh_token: randomUUID() };
  const profile = {
    email: "student@example.org",
    id: randomUUID(),
    role: "student",
    plan: "free",
  };
  let expired = false;
  const paths: string[] = [];
  t.mock.method(globalThis, "fetch", async (req: Request) => {
    const path = new URL(req.url).pathname;
    paths.push(path);
    if (!expired && path.endsWith("refresh")) {
      assert.ok(
        ajv.validate(
          spec.paths["/v1/auth/refresh"].post.requestBody.content[
            "application/json"
          ].schema,
          await req.json(),
        ),
      );
      return Response.json(tokens);
    }
    if (req.headers.get("authorization") === "Bearer " + tokens.access_token)
      return Response.json(profile);
    return Response.json(error, { status: 401 });
  });
  const api = studyApi();
  assert.deepEqual(
    (await session(api, randomUUID(), randomUUID()))?.user,
    profile,
  );
  assert.deepEqual(paths, ["/v1/auth/me", "/v1/auth/refresh", "/v1/auth/me"]);
  expired = true;
  assert.equal(await session(api, randomUUID(), randomUUID()), null);
});

test("the API and authenticated socket cannot be loaded with client exports", () => {
  for (const path of ["./lib/api/client.ts", "./lib/socket/transport.ts"]) {
    const result = spawnSync(
      process.execPath,
      ["--import", "tsx", "-e", `import("${path}")`],
      { encoding: "utf8" },
    );
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /cannot be imported from a Client Component/);
  }
});
