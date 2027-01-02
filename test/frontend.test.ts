import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("frontend is a modern standalone Angular application", () => {
  const main = readFileSync("frontend/src/main.ts", "utf8");
  const component = readFileSync("frontend/src/app/app.component.ts", "utf8");
  const routes = readFileSync("frontend/src/app/app.routes.ts", "utf8");
  assert.match(main, /bootstrapApplication/);
  assert.match(main, /provideHttpClient/);
  assert.match(component, /standalone:\s*true/);
  assert.match(component, /RouterOutlet/);
  assert.match(routes, /BoardComponent/);
  assert.doesNotMatch(component, /angular\.module|ng-app/);
});
