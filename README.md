# WAD-18 — Team Project Board (Kanban)

A standalone full-stack implementation of the University of Łódź Web Application Development assignment WAD-18.

## Technology and architecture

- **Backend:** Node.js, TypeScript and Express.js
- **Database:** SQLite3
- **Frontend:** browser-based AngularJS 1.8
- **Authentication:** bearer token backed by server-side SQLite sessions; passwords are bcrypt hashes
- **Architecture:** Express application, REST route layer, SQLite persistence, static AngularJS client

This is **Path B**: a standalone application. It therefore implements the common FR-A requirements as well as all WAD-18 FR-B requirements.

## Setup

Requirements: Node.js 22+ and npm.

~~~bash
npm ci
npm run build
npm test
npm run seed
npm run dev
~~~

Open http://localhost:2001.

The AngularJS application is loaded from the Google-hosted AngularJS 1.8.3 CDN, so the browser needs network access to load that library. The REST API itself runs locally.

## Demo accounts

All demo accounts use the password **DemoPassword2027!**.

| Role | Login |
|---|---|
| Administrator | admin@kanban.demo |
| Project Manager | manager1@kanban.demo |
| Project Manager | manager2@kanban.demo |
| Team Members | member1@kanban.demo … member6@kanban.demo |

The seed script creates 3 projects (one archived), 25 tasks distributed across all four statuses, overdue examples, labels and comments. The seed command skips seeding if the demo administrator account already exists.

## Implemented functionality

### FR-A — common requirements

- Registration creates a Team Member account only; public registration cannot assign elevated roles.
- Login/logout use random bearer tokens; only token hashes are stored in SQLite and sessions expire after seven days.
- Backend routes require authentication except registration and login.
- Users can view/edit their own profile and change their password.
- Administrators can list users and change global roles or delete eligible accounts.
- Role checks are enforced by the API; the UI presents role-dependent actions.

### FR-B — WAD-18 domain requirements

- Project CRUD, date validation, project status and automatic owner membership.
- Project membership management and membership-scoped project visibility.
- Task CRUD, priority, due date, assignee and status; assignees must belong to the project.
- Four Kanban states: todo, in progress, review and done.
- Every role follows the configured status transition graph. Team members can change status only on their own assigned tasks; project managers/admins can change status on any task in their project.
- Task comments, per-project labels, and task-label many-to-many links.
- Overdue is calculated by the API for tasks whose due date is before today and whose status is not done.
- My Tasks lists all tasks assigned to the signed-in user, ordered by due date.
- Only a project manager (project owner / project manager membership) or administrator can delete tasks, change project settings, manage labels or membership.
- A project with any non-done task cannot be deleted; it can be archived.

### FR-C — selected extensions

This implementation selects **C1 Search and filtering** and **C2 Activity log**.

- C1: task API supports assignee, label, priority, due-date bounds, text search, sorting and pagination.
- C2: task status, assignee and due-date changes are recorded with actor and timestamp; activity is returned with task details and can be listed for a project.

## API

The API base path is /api. Except for registration and login, endpoints require Authorization: Bearer token.

See docs/API.md, docs/PERMISSIONS.md, docs/ERD.md, docs/REQUIREMENTS-TRACEABILITY.md and docs/IMPLEMENTATION-GUIDE.md.

## Database

The database is created on first startup. Tables are created with CREATE TABLE IF NOT EXISTS; the original users/projects/project_members tables are retained and extended with sessions, tasks, labels, task_labels, comments and activity_log. SQLite foreign-key enforcement is enabled on the application connection.

The default database file is data/app.sqlite3. Set DATABASE_PATH to use a different file (the automated tests use an isolated temporary database).

## Tests and verification

- npm run build compiles the TypeScript backend.
- npm test runs API integration tests with Node's test runner and tsx.
- GitHub Actions runs the build and integration tests on feature branches and on pull requests targeting the default branch.

Do not treat a successful TypeScript build alone as proof that all UI workflows have been manually demonstrated. Verify the app locally using the demo accounts before the coursework defence.

## Important implementation notes

- The global roles are Administrator, Manager (Project Manager) and Member (Team Member). Project membership roles are separate: Owner, Manager, Member.
- Project ownership is established at creation and is not changed by the ordinary project update route.
- Project owner membership is inserted in the same transaction as project creation.
- SQL values are passed as bound parameters. Task-list SQL fragments are selected from fixed allowlists.
- Passwords are never returned by API responses. The server stores only bcrypt hashes.
- Session tokens are random and only their SHA-256 hashes are persisted.

## Coursework deliverables

- Source code: this repository.
- ERD: docs/ERD.md.
- Permission matrix: docs/PERMISSIONS.md.
- API endpoint reference: docs/API.md.
- Working presentation: demonstrate registration/login, administrator role management, project/member visibility, task workflow, comments, labels, overdue tasks, My Tasks and activity.

## Known limitations to resolve before final defence

- The UI is intentionally lightweight, but exposes the C1 search, assignee, label, priority, due-date, sorting and pagination controls.
- The frontend currently uses sessionStorage for the bearer token. This is simpler for the coursework SPA but is more exposed to script injection than an HttpOnly, SameSite cookie.
- The implementation must still be run locally against the student's actual Node/npm environment and manually exercised in a browser. Do not claim full end-to-end UI verification until that is done.
