import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sqlite3 from "sqlite3";
import { open } from "sqlite";

test("demo seed creates the required WAD-18 demo dataset", async () => {
  const temp = mkdtempSync(join(tmpdir(), "wad18-seed-"));
  const filename = join(temp, "seed.sqlite3");
  try {
    execFileSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "src/seed.ts"], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_PATH: filename },
      stdio: "pipe"
    });
    const db = await open({ filename, driver: sqlite3.Database });
    try {
      const users = await db.get<any>("SELECT COUNT(*) count FROM users");
      const admins = await db.get<any>("SELECT COUNT(*) count FROM users WHERE role='Administrator'");
      const managers = await db.get<any>("SELECT COUNT(*) count FROM users WHERE role='Manager'");
      const members = await db.get<any>("SELECT COUNT(*) count FROM users WHERE role='Member'");
      const projects = await db.get<any>("SELECT COUNT(*) count FROM projects");
      const archived = await db.get<any>("SELECT COUNT(*) count FROM projects WHERE status='Archived'");
      const membershipSets = await db.all<any>("SELECT project_id,group_concat(user_id) users FROM project_members GROUP BY project_id");
      const tasks = await db.get<any>("SELECT COUNT(*) count FROM tasks");
      const comments = await db.get<any>("SELECT COUNT(*) count FROM comments");
      const labels = await db.get<any>("SELECT COUNT(*) count FROM labels");
      const statuses = await db.all<any>("SELECT DISTINCT status FROM tasks");
      const overdue = await db.get<any>("SELECT COUNT(*) count FROM tasks WHERE due_date<date('now') AND status<>'done'");
      assert.equal(users.count, 9);
      assert.equal(admins.count, 1);
      assert.equal(managers.count, 2);
      assert.equal(members.count, 6);
      assert.equal(projects.count, 3);
      assert.equal(archived.count, 1);
      assert.equal(membershipSets.length, 3);
      assert.equal(new Set(membershipSets.map((row: any) => row.users)).size, 3);
      assert.equal(tasks.count, 25);
      assert.equal(comments.count, 25);
      assert.equal(labels.count, 12);
      assert.equal(statuses.length, 4);
      assert.ok(overdue.count > 0);
    } finally {
      await db.close();
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
