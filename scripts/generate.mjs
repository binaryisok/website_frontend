import Ajv from "ajv";
import standalone from "ajv/dist/standalone/index.js";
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
function group(path) {
  if (path.startsWith("/v1/auth/")) return "auth";
  if (path === "/v1/usage" || path.startsWith("/v1/account")) return "accounts";
  if (path.endsWith("/voice") || path.endsWith("/audio")) return "voice";
  if (path.startsWith("/v1/tutor")) return "tutor";
  return "study";
}
// Standalone v2 socket components are independent of HTTP response types.
await generate("socket-v2", { ...spec, paths: {} });
const { TutorClientFrame, TutorServerFrame, ...httpSchemas } =
  spec.components.schemas;
if (!TutorClientFrame || !TutorServerFrame)
  throw Error("Missing v2 socket components");
for (const name of ["auth", "accounts", "tutor", "voice", "study"]) {
  await generate(name, {
    ...spec,
    components: { ...spec.components, schemas: httpSchemas },
    paths: Object.fromEntries(paths.filter(([path]) => group(path) === name)),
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

const tokens = JSON.parse(await readFile("design-system/tokens.json", "utf8"));
function resolve(token) {
  const value = token.$value;
  if (typeof value !== "string" || !value.startsWith("{")) return value;
  return resolve(
    value
      .slice(1, -1)
      .split(".")
      .reduce((object, key) => object[key], tokens),
  );
}
function theme(name) {
  const colors = tokens.color[name];
  const variables = [];
  for (const [key, item] of Object.entries(colors)) {
    if (item.$value)
      variables.push("--color-" + key + ": " + resolve(item) + ";");
  }
  for (const [key, item] of Object.entries(colors.voice))
    variables.push("--voice-" + key + ": " + resolve(item) + ";");
  return "color-scheme:" + name + ";" + variables.join("\n");
}
const reading = resolve(tokens.type.reading);
// Motion durations and easings, plus the reduced-motion fade length.
const { duration, easing, reduced } = tokens.motion;
const motion = [
  ...Object.entries(duration)
    .filter(([, item]) => item.$value)
    .map(([key, item]) => "--duration-" + key + ":" + item.$value + ";"),
  ...Object.entries(easing)
    .filter(([, item]) => item.$value)
    .map(
      ([key, item]) =>
        "--ease-" + key + ":cubic-bezier(" + item.$value.join(",") + ");",
    ),
  "--duration-reduced:" + reduced["fallback-duration"].$value + ";",
].join("\n");
await writeFile(
  "styles/tokens.css",
  `/* Generated from design-system/tokens.json. */
:root, [data-theme="dark"] { ${theme("dark")}
--radius-md:${resolve(tokens.radius.md)}px;
--radius-xl:${resolve(tokens.radius.xl)}px;
--reading-size:${reading.fontSize / 16}rem;
--reading-line:${reading.lineHeight / reading.fontSize};
${motion}
}
[data-theme="light"] { ${theme("light")} }
`,
);

// Compile before bundling so the browser never needs unsafe-eval.
const ajv = new Ajv({ code: { source: true } });
await writeFile(
  "lib/api/server-validator.cjs",
  standalone(ajv, ajv.compile(await read("tutor/server"))),
);
