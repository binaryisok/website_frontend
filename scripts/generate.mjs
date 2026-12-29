import { readFile, writeFile } from "node:fs/promises";
import openapiTS, { astToString } from "openapi-typescript";
const read = async (name) =>
  JSON.parse(await readFile("contracts/" + name + ".json", "utf8"));
const spec = await read("openapi");
async function generate(name, schema) {
  const source = astToString(await openapiTS(schema));
  await writeFile(
    "lib/api/" + name + ".d.ts",
    "// Generated from contracts. Do not edit.\n" + source,
  );
}
const paths = Object.entries(spec.paths);
for (const [name, auth] of [
  ["accounts", true],
  ["study", false],
]) {
  await generate(name, {
    ...spec,
    paths: Object.fromEntries(
      paths.filter(([path]) => path.startsWith("/v1/auth/") === auth),
    ),
  });
}
await generate("frames", {
  openapi: spec.openapi,
  info: spec.info,
  paths: {},
  components: {
    schemas: {
      Client: await read("tutor/client"),
      Server: await read("tutor/server"),
    },
  },
});
