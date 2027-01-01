import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import bcrypt from "bcrypt";

const temp = mkdtempSync(join(tmpdir(), "wad18-api-"));
process.env.DATABASE_PATH = join(temp, "test.sqlite3");
const [{ app }, { db }] = await Promise.all([import("../src/app.ts"), import("../src/db.ts")]);
const server = app.listen(0);
const address = server.address();
if (!address || typeof address === "string") throw new Error("Test server did not bind");
const base = "http://127.0.0.1:" + address.port + "/api";
async function request(path: string, method = "GET", body?: unknown, token?: string) {
  const response = await fetch(base + path, {
    method,
    headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  const data = response.status === 204 ? null : await response.json();
  return { response, data };
}

test("WAD-18 authentication, project membership, tasks, comments, labels and activity", async () => {
  const unauth = await request("/projects");
  assert.equal(unauth.response.status, 401);
  const malformed = await fetch(base + "/auth/login", {
    method: "POST", headers: { "content-type": "application/json" }, body: "{"
  });
  assert.equal(malformed.status, 400);
  const malformedBody = await malformed.json();
  assert.equal(malformedBody.error, "Invalid request body");

  const registration = await request("/auth/register", "POST", {
    name: "Team Member", email: "member@example.test", username: "member01", password: "StrongPassword2027!"
  });
  assert.equal(registration.response.status, 201);
  assert.equal(registration.data.role, "Member");
  assert.equal("passwordHash" in registration.data, false);
  const duplicateRegistration = await request("/auth/register", "POST", {
    name: "Duplicate Member", email: "member@example.test", username: "member02", password: "StrongPassword2027!"
  });
  assert.equal(duplicateRegistration.response.status, 409);

  const managerHash = await bcrypt.hash("ManagerPassword2027!", 10);
  const adminHash = await bcrypt.hash("AdminPassword2027!", 10);
  await db.run("INSERT INTO users(name,email,username,passwordHash,role) VALUES(?,?,?,?,?)",
    ["Administrator", "admin@example.test", "admin01", adminHash, "Administrator"]);
  const adminLogin = await request("/auth/login", "POST", { login: "admin01", password: "AdminPassword2027!" });
  assert.equal(adminLogin.response.status, 200);
  const adminToken = adminLogin.data.token;
  await db.run("INSERT INTO users(name,email,username,passwordHash,role) VALUES(?,?,?,?,?)",
    ["Project Manager", "manager@example.test", "manager01", managerHash, "Manager"]);

  const managerLogin = await request("/auth/login", "POST", { login: "manager01", password: "ManagerPassword2027!" });
  assert.equal(managerLogin.response.status, 200);
  const managerToken = managerLogin.data.token;
  const memberLogin = await request("/auth/login", "POST", { login: "member@example.test", password: "StrongPassword2027!" });
  assert.equal(memberLogin.response.status, 200);
  const memberToken = memberLogin.data.token;

  const ownProfile = await request("/me", "GET", undefined, memberToken);
  assert.equal(ownProfile.response.status, 200);
  const updatedProfile = await request("/me", "PATCH", {
    name: "Updated Team Member", email: "member.updated@example.test", username: "member01"
  }, memberToken);
  assert.equal(updatedProfile.response.status, 200);
  const changedPassword = await request("/me/password", "PUT", {
    currentPassword: "StrongPassword2027!", newPassword: "UpdatedStrongPassword2027!"
  }, memberToken);
  assert.equal(changedPassword.response.status, 200);
  const relogin = await request("/auth/login", "POST", {
    login: "member01", password: "UpdatedStrongPassword2027!"
  });
  assert.equal(relogin.response.status, 200);

  const forbiddenProject = await request("/projects", "POST", {
    name: "Member project", description: "A project created by a non-manager member.", start_date: "2027-01-01", end_date: "2027-03-01"
  }, memberToken);
  assert.equal(forbiddenProject.response.status, 403);

  const created = await request("/projects", "POST", {
    name: "Course Kanban", description: "Project created for the WAD-18 integration test.", start_date: "2027-01-01", end_date: "2027-03-01"
  }, managerToken);
  assert.equal(created.response.status, 201);
  const projectId = created.data.id;
  const managerRecord = await db.get<any>("SELECT id FROM users WHERE username='manager01'");
  const demoteOwner = await request("/users/" + managerRecord.id + "/role", "PATCH", { role: "Member" }, adminToken);
  assert.equal(demoteOwner.response.status, 200);
  const formerOwnerUpdate = await request("/projects/" + projectId, "PUT", {
    name: "Former owner update", description: "A demoted global member cannot change project settings.",
    start_date: "2027-01-01", end_date: "2027-03-01", status: "Active"
  }, managerToken);
  assert.equal(formerOwnerUpdate.response.status, 403);
  const restoreOwner = await request("/users/" + managerRecord.id + "/role", "PATCH", { role: "Manager" }, adminToken);
  assert.equal(restoreOwner.response.status, 200);
  const projectUpdate = await request("/projects/" + projectId, "PUT", {
    name: "Course Kanban Updated", description: "Updated project details for the WAD-18 integration test.",
    start_date: "2027-01-01", end_date: "2027-03-01", status: "Active"
  }, managerToken);
  assert.equal(projectUpdate.response.status, 200);
  const memberId = registration.data.id;
  const secondProject = await request("/projects", "POST", {
    name: "Cross Project", description: "Second project for the My Tasks integration test.", start_date: "2027-01-01", end_date: "2027-04-30"
  }, managerToken);
  assert.equal(secondProject.response.status, 201);
  const secondProjectId = secondProject.data.id;

  const addMember = await request("/projects/" + projectId + "/members", "POST", { userId: memberId }, managerToken);
  assert.equal(addMember.response.status, 201);
  const addMemberSecondProject = await request("/projects/" + secondProjectId + "/members", "POST", { userId: memberId }, managerToken);
  assert.equal(addMemberSecondProject.response.status, 201);

  const peerRegistration = await request("/auth/register", "POST", {
    name: "Peer Member", email: "peer@example.test", username: "peer01", password: "PeerPassword2027!"
  });
  assert.equal(peerRegistration.response.status, 201);
  const peerAdd = await request("/projects/" + projectId + "/members", "POST", { userId: peerRegistration.data.id }, managerToken);
  assert.equal(peerAdd.response.status, 201);
  const peerLogin = await request("/auth/login", "POST", { login: "peer01", password: "PeerPassword2027!" });
  assert.equal(peerLogin.response.status, 200);
  const peerToken = peerLogin.data.token;
  const directory = await request("/users/directory", "GET", undefined, managerToken);
  assert.equal(directory.response.status, 200);
  assert.ok(directory.data.some((u: any) => u.username === "peer01"));
  const memberDirectory = await request("/users/directory", "GET", undefined, memberToken);
  assert.equal(memberDirectory.response.status, 403);

  const adminUsers = await request("/users", "GET", undefined, adminToken);
  assert.equal(adminUsers.response.status, 200);
  assert.ok(adminUsers.data.some((u: any) => u.username === "peer01"));
  const promotePeer = await request("/users/" + peerRegistration.data.id + "/role", "PATCH", { role: "Manager" }, adminToken);
  assert.equal(promotePeer.response.status, 200);
  const projectManagerRole = await request("/projects/" + projectId + "/members/" + peerRegistration.data.id, "PATCH", { role: "Manager" }, managerToken);
  assert.equal(projectManagerRole.response.status, 200);
  const projectMemberRole = await request("/projects/" + projectId + "/members/" + peerRegistration.data.id, "PATCH", { role: "Member" }, managerToken);
  assert.equal(projectMemberRole.response.status, 200);
  const demotePeer = await request("/users/" + peerRegistration.data.id + "/role", "PATCH", { role: "Member" }, adminToken);
  assert.equal(demotePeer.response.status, 200);
  const visible = await request("/projects", "GET", undefined, memberToken);
  assert.equal(visible.data.length, 2);
  const memberProjectEdit = await request("/projects/" + projectId, "PUT", {
    name: "Unauthorized update", description: "A team member must not change project settings.",
    start_date: "2027-01-01", end_date: "2027-03-01", status: "Active"
  }, memberToken);
  assert.equal(memberProjectEdit.response.status, 403);
  const memberLabelCreate = await request("/projects/" + projectId + "/labels", "POST", { name: "Forbidden" }, memberToken);
  assert.equal(memberLabelCreate.response.status, 403);
  const adminProjectList = await request("/projects", "GET", undefined, adminToken);
  assert.equal(adminProjectList.data.length, 2);

  const label = await request("/projects/" + projectId + "/labels", "POST", { name: "Testing", colour: "#2563eb" }, managerToken);
  assert.equal(label.response.status, 201);
  const task = await request("/projects/" + projectId + "/tasks", "POST", {
    title: "Verify project workflow", description: "Check assignee, due date, labels and status transitions.",
    priority: "high", due_date: "2026-12-01", assignee_id: memberId, labelIds: [label.data.id]
  }, managerToken);
  assert.equal(task.response.status, 201);
  const taskId = task.data.id;
  const task2 = await request("/projects/" + projectId + "/tasks", "POST", {
    title: "Another workflow task", description: "Second task for pagination and My Tasks ordering.",
    priority: "low", due_date: "2027-02-01", assignee_id: memberId
  }, managerToken);
  assert.equal(task2.response.status, 201);
  const task2Id = task2.data.id;
  const task3 = await request("/projects/" + secondProjectId + "/tasks", "POST", {
    title: "Cross-project assigned task", description: "This task must appear in My Tasks across projects.",
    priority: "medium", due_date: "2027-01-10", assignee_id: memberId
  }, managerToken);
  assert.equal(task3.response.status, 201);
  const invalidAssignee = await request("/projects/" + projectId + "/tasks", "POST", {
    title: "Invalid assignee task", description: "The assignee is not a member of this project.",
    priority: "medium", assignee_id: 99999
  }, managerToken);
  assert.equal(invalidAssignee.response.status, 400);

  const peerTaskEdit = await request("/tasks/" + taskId, "PUT", { title: "Peer-updated project workflow" }, peerToken);
  assert.equal(peerTaskEdit.response.status, 200);
  const peerLabelEdit = await request("/tasks/" + taskId, "PUT", { labelIds: [] }, peerToken);
  assert.equal(peerLabelEdit.response.status, 403);
  const peerCannotChangeStatus = await request("/tasks/" + taskId, "PUT", { status: "done" }, peerToken);
  assert.equal(peerCannotChangeStatus.response.status, 403);

  const labelUpdate = await request("/labels/" + label.data.id, "PUT", { name: "Quality", colour: "#0f766e" }, managerToken);
  assert.equal(labelUpdate.response.status, 200);

  const board = await request("/projects/" + projectId + "/tasks?q=workflow&priority=high&page=1&limit=10", "GET", undefined, memberToken);
  assert.equal(board.response.status, 200);
  assert.equal(board.data.total, 1);
  assert.equal(board.data.items[0].overdue, 1);

  const advancedFilter = await request("/projects/" + projectId + "/tasks?assignee=" + memberId + "&label=" + label.data.id + "&dueAfter=2026-11-30&dueBefore=2026-12-31&sort=title&order=asc&page=1&limit=1", "GET", undefined, memberToken);
  assert.equal(advancedFilter.response.status, 200);
  assert.equal(advancedFilter.data.total, 1);
  const firstPage = await request("/projects/" + projectId + "/tasks?q=workflow&sort=title&order=asc&page=1&limit=1", "GET", undefined, memberToken);
  const secondPage = await request("/projects/" + projectId + "/tasks?q=workflow&sort=title&order=asc&page=2&limit=1", "GET", undefined, memberToken);
  assert.equal(firstPage.data.total, 2);
  assert.equal(firstPage.data.items.length, 1);
  assert.equal(secondPage.data.items.length, 1);
  assert.notEqual(firstPage.data.items[0].id, secondPage.data.items[0].id);

  const comment = await request("/tasks/" + taskId + "/comments", "POST", { text: "I have started this task." }, memberToken);
  assert.equal(comment.response.status, 201);
  const moved = await request("/tasks/" + taskId, "PUT", { status: "in progress" }, memberToken);
  assert.equal(moved.response.status, 200);
  const invalidTransition = await request("/tasks/" + taskId, "PUT", { status: "done" }, memberToken);
  assert.equal(invalidTransition.response.status, 409);
  const movedBack = await request("/tasks/" + taskId, "PUT", { status: "todo" }, memberToken);
  assert.equal(movedBack.response.status, 200);
  const movedForwardAgain = await request("/tasks/" + taskId, "PUT", { status: "in progress" }, memberToken);
  assert.equal(movedForwardAgain.response.status, 200);

  const deniedDelete = await request("/tasks/" + taskId, "DELETE", undefined, memberToken);
  assert.equal(deniedDelete.response.status, 403);
  const detail = await request("/tasks/" + taskId, "GET", undefined, memberToken);
  assert.equal(detail.data.comments.length, 1);
  assert.ok(detail.data.activity.some((item: any) => item.field === "status"));
  assert.equal(detail.data.labels[0].name, "Quality");

  const blockedDelete = await request("/projects/" + projectId, "DELETE", undefined, managerToken);
  assert.equal(blockedDelete.response.status, 409);
  const managerSkip = await request("/tasks/" + taskId, "PUT", { status: "done" }, managerToken);
  assert.equal(managerSkip.response.status, 409);
  const reviewed = await request("/tasks/" + taskId, "PUT", { status: "review" }, managerToken);
  assert.equal(reviewed.response.status, 200);
  const returnedToProgress = await request("/tasks/" + taskId, "PUT", { status: "in progress" }, managerToken);
  assert.equal(returnedToProgress.response.status, 200);
  const reviewedAgain = await request("/tasks/" + taskId, "PUT", { status: "review" }, managerToken);
  assert.equal(reviewedAgain.response.status, 200);
  const completed = await request("/tasks/" + taskId, "PUT", { status: "done" }, managerToken);
  assert.equal(completed.response.status, 200);
  const reopened = await request("/tasks/" + taskId, "PUT", { status: "review" }, managerToken);
  assert.equal(reopened.response.status, 200);
  const completedAgain = await request("/tasks/" + taskId, "PUT", { status: "done" }, managerToken);
  assert.equal(completedAgain.response.status, 200);
  const myTasks = await request("/my-tasks", "GET", undefined, memberToken);
  assert.equal(myTasks.data.length, 3);
  assert.equal(myTasks.data[0].project_id, secondProjectId);
  assert.equal(myTasks.data[1].id, taskId);
  assert.equal(myTasks.data[1].status, "done");
  assert.equal(myTasks.data[2].id, task2Id);
  assert.ok(myTasks.data[0].due_date < myTasks.data[1].due_date);
  assert.ok(myTasks.data[1].due_date < myTasks.data[2].due_date);

  const managerDeleteSecondTask = await request("/tasks/" + task2Id, "DELETE", undefined, managerToken);
  assert.equal(managerDeleteSecondTask.response.status, 204);
  const blockedRemoval = await request("/projects/" + projectId + "/members/" + memberId, "DELETE", undefined, managerToken);
  assert.equal(blockedRemoval.response.status, 409);
  const unassign = await request("/tasks/" + taskId, "PUT", { assignee_id: null }, managerToken);
  assert.equal(unassign.response.status, 200);
  const dueChange = await request("/tasks/" + taskId, "PUT", { due_date: "2027-01-20" }, managerToken);
  assert.equal(dueChange.response.status, 200);
  const updatedActivity = await request("/tasks/" + taskId, "GET", undefined, managerToken);
  assert.ok(updatedActivity.data.activity.some((item: any) => item.field === "assignee_id"));
  assert.ok(updatedActivity.data.activity.some((item: any) => item.field === "due_date"));
  assert.ok(updatedActivity.data.activity.some((item: any) => item.user_id === managerLogin.data.user.id && item.created_at));
  const projectActivity = await request("/projects/" + projectId + "/activity", "GET", undefined, managerToken);
  assert.ok(projectActivity.data.length >= 3);
  const memberRemoval = await request("/projects/" + projectId + "/members/" + memberId, "DELETE", undefined, managerToken);
  assert.equal(memberRemoval.response.status, 204);
  const managerDeleteTask = await request("/tasks/" + taskId, "DELETE", undefined, managerToken);
  assert.equal(managerDeleteTask.response.status, 204);
  const labelRemoval = await request("/labels/" + label.data.id, "DELETE", undefined, managerToken);
  assert.equal(labelRemoval.response.status, 204);

  const archived = await request("/projects/" + secondProjectId + "/archive", "POST", {}, managerToken);
  assert.equal(archived.response.status, 200);
  assert.equal(archived.data.status, "Archived");
  const privateProject = await request("/projects", "POST", {
    name: "Private project", description: "This project is not visible to the first member.", start_date: "2027-01-01", end_date: "2027-04-01"
  }, managerToken);
  assert.equal(privateProject.response.status, 201);
  const hidden = await request("/projects/" + privateProject.data.id, "GET", undefined, memberToken);
  assert.equal(hidden.response.status, 404);

  const removed = await request("/projects/" + projectId, "DELETE", undefined, managerToken);
  assert.equal(removed.response.status, 204);
  const logout = await request("/auth/logout", "POST", {}, memberToken);
  assert.equal(logout.response.status, 204);
  const revoked = await request("/me", "GET", undefined, memberToken);
  assert.equal(revoked.response.status, 401);
  const deletePeer = await request("/users/" + peerRegistration.data.id, "DELETE", undefined, adminToken);
  assert.equal(deletePeer.response.status, 204);
  const selfDelete = await request("/users/" + adminLogin.data.user.id, "DELETE", undefined, adminToken);
  assert.equal(selfDelete.response.status, 409);
});

test.after(async () => {
  await new Promise<void>(resolve => server.close(() => resolve()));
  await db.close();
  rmSync(temp, { recursive: true, force: true });
});
