# Implementation and defence guide

This guide explains the main implementation decisions in a way that can be used during the WAD-18 defence.

## 1. Request flow

1. The browser loads the AngularJS single-page interface from public/index.html.
2. The interface sends JSON requests to the Express API under /api.
3. Registration and login are public. Login verifies the bcrypt password hash and returns a random bearer token.
4. Every other API route passes through the authentication middleware. The middleware hashes the supplied token, looks up the matching non-expired session and attaches the public user record to the request.
5. Project routes check project membership and project-manager privileges before reading or changing project data.
6. SQL is executed through the SQLite connection in src/db.ts using bound parameters.

Main files:
- src/server.ts — starts the HTTP server.
- src/app.ts — configures Express middleware, static files and the API router.
- src/routes/api.ts — authentication, authorization and REST operations.
- src/db.ts — SQLite connection and schema creation.
- public/index.html — AngularJS interface.

## 2. Authentication and global roles

The global role values are Administrator, Manager and Member. They map to the coursework roles as follows:

| Database role | Coursework role |
|---|---|
| Administrator | Administrator |
| Manager | Project Manager |
| Member | Team Member |

Public registration always creates a Member. A client cannot submit a role to become an administrator or project manager. An administrator changes global roles through the protected user-management endpoint.

Passwords are hashed with bcrypt. The database never stores the plaintext password. Login creates a cryptographically random token; only its SHA-256 hash is stored in auth_sessions. The token expires after seven days and logout revokes its row.

The browser stores the bearer token in sessionStorage. This is straightforward for the coursework SPA, but an HttpOnly, SameSite cookie would offer stronger protection against token theft through injected scripts.

## 3. Project-scoped authorization

Global roles and project membership roles are separate:

- Global role determines whether a user can create projects or administer all users.
- project_members determines which projects a user can access and whether the user is a project manager inside that project.
- Creating a project inserts its Owner membership in the same transaction as the project row.
- The project owner can manage the project while their global role remains Manager. A member can also receive project membership role Manager, but only if their global role is Manager. If an administrator demotes the owner to Member, project-management privileges are removed; the administrator retains global access.
- Administrators bypass project membership checks and can access every project.

This is why the backend checks project membership on each project, task, label, comment and activity request. Hiding a button in the browser is not a security control by itself.

## 4. Projects and membership consistency

Project creation uses a transaction:

1. Insert the project with the authenticated user as owner.
2. Insert the corresponding Owner membership.
3. Commit both records together.

If either insert fails, the transaction is rolled back. This prevents a project from being created without its owner membership.

A task assignee must be a member of the same project. Removing a member who is still assigned to a task is rejected until the task is reassigned. This preserves the assignee-membership invariant.
The API uses SQLite write transactions for task creation/updates, membership removal, project deletion and account deletion. Membership and assignee checks occur inside the same transaction as the write, preventing concurrent requests from creating an orphaned assignment or deleting a project while a task is being added.

Project ownership is not accepted in the ordinary project update payload. This prevents a client from transferring ownership through a normal settings update.

## 5. Tasks and status transitions

Tasks reference one project, an optional assignee, and the user who created the task. Task-label relationships are stored in the separate task_labels join table.

The status transition graph is explicit:

~~~text
todo         -> in progress
in progress  -> todo, review
review       -> in progress, done
done         -> review
~~~

Every role must follow this graph. A team member may change status only on a task assigned to them. A project manager or administrator may change status on any task in the project, but cannot skip the transition graph.

Project members can create and edit tasks in their projects. Only project managers and administrators can delete tasks or change task labels.

The API records changes to status, assignee and due date in activity_log. Each event stores the project, task, user, changed field, previous value, new value and timestamp.

## 6. Overdue tasks and My Tasks

The API calculates overdue status from the due date and current SQLite date. A task is overdue only when it has a due date before today and its status is not done. The browser uses that flag to highlight the task.

My Tasks queries all tasks assigned to the authenticated user across projects and sorts them by due date, with tasks without a due date at the end.

## 7. Deletion protection

Deleting a project is rejected with HTTP 409 if any task in that project is not done. The manager can archive the project instead.

Project deletion is therefore not a substitute for archiving unfinished work. Task and dependent records are deleted only after the open-task check passes.

## 8. FR-C implementation

C1 Search and filtering:
- assignee, label and priority filters;
- dueBefore and dueAfter date bounds;
- text search across task title and description;
- allowlisted sort columns and sort direction;
- bounded page size and page offset.

C2 Activity log:
- task status, assignee and due-date changes are recorded;
- task detail returns its activity history;
- project activity endpoint returns recent project events.

## 9. Database entities

- users: credentials and global role.
- projects: project details and owner.
- project_members: many-to-many user/project membership and project-scoped role.
- tasks: work items, status, priority, due date and assignee.
- labels and task_labels: project labels and many-to-many task tagging.
- comments: task discussion with author and timestamp.
- activity_log: task change history.
- auth_sessions: hashed bearer tokens and expiry.

See docs/ERD.md for the entity relationship diagram.

## 10. Tests and verification

Run:

~~~bash
npm ci
npm run build
npm test
npm audit
npm run seed
npm run dev
~~~

The automated tests cover:
- registration, login, profile changes, password change and logout revocation;
- role restrictions and project membership visibility;
- project creation, settings update, archiving and deletion protection;
- member management and manager-only membership role assignment;
- task creation, assignment validation, search filters, status transitions and deletion;
- label CRUD and task-label associations;
- comments, overdue calculation, My Tasks and activity events;
- demo data counts and AngularJS script syntax.

The CI workflow runs dependency audit, TypeScript build and tests on both Ubuntu and Windows.

## 11. Suggested defence walkthrough

1. Register a normal account and show that it receives the Member role.
2. Log in as manager1@kanban.demo and create a project.
3. Add a registered user, create project labels and assign a task to a project member.
4. Log in as that member, open My Tasks, move the assigned task through permitted statuses and add a comment.
5. Show task search/filter controls and the activity history.
6. Show an overdue seeded task and explain why a done task is not overdue.
7. Log in as administrator, show user administration and role changes.
8. Attempt to delete a project that still has open tasks; explain the HTTP 409 response and archive option.

All demo accounts use DemoPassword2027!; see README.md for the complete account list.

## 12. Known limitations

- The browser interface has a syntax test but has not been manually exercised in a real browser as part of this remote implementation session.
- The database schema is initialized with CREATE TABLE IF NOT EXISTS. Test upgrades against a copy of an existing local database before using the branch with important coursework data.
- The frontend uses sessionStorage bearer tokens rather than HttpOnly cookies.
- The selected FR-C items are C1 and C2; a statistics dashboard and export are not part of the selected extension scope.
