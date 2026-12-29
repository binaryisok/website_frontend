import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { initials, planLabel } from "../lib/account";

test("initials come from the first two parts of the email's local part", () => {
  assert.equal(initials("aarav.sharma@example.com"), "AS");
  assert.equal(initials("riya_k@example.com"), "RK");
  assert.equal(initials("dev-patel+jee@example.com"), "DP");
  assert.equal(initials("aarav@example.com"), "AA");
  assert.equal(initials("x@example.com"), "X");
  assert.equal(
    initials("1b4e28ba-2fa1-11d2-883f-0016d3cca427@example.org"),
    "12",
  );
  assert.equal(initials(".._@example.com"), "?");
  assert.equal(initials(""), "?");
});

test("plan label names the backend plan", () => {
  assert.equal(planLabel("free"), "Free plan");
  assert.equal(planLabel("pro"), "Pro plan");
});

test("account screen uses design tokens only, with no ad-hoc colours", () => {
  for (const file of ["components/Account.tsx", "app/settings/page.tsx"]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, file);
    assert.doesNotMatch(source, /(?:bg|text|border)-\[/, file);
  }
  // The account rules in the stylesheet follow the same restriction.
  const rules = (
    readFileSync("app/globals.css", "utf8").match(/\.account[^{]*\{[^}]*\}/g) ??
    []
  ).join("\n");
  assert.match(rules, /\.account dialog button\.close/);
  assert.doesNotMatch(rules, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|-\[/i);
});
