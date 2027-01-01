import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

test("AngularJS frontend contains a syntactically valid application script", () => {
  const html = readFileSync("public/index.html", "utf8");
  assert.match(html, /ng-app="kanbanApp"/);
  assert.match(html, /angularjs\/1\.8\.3/);
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0, "inline AngularJS application script should exist");
  for (const match of scripts) new Script(match[1]);
});
