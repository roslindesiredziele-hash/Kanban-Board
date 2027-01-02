# WAD-18 — Team Project Board (Kanban)

A standalone full-stack implementation of the University of Łódź WAD-18 assignment.

## Technology and architecture

- **Frontend:** modern Angular 22, TypeScript, standalone components, Angular Router, template-driven forms and HttpClient.
- **Backend:** Node.js, TypeScript and Express.js REST API.
- **Database:** SQLite3.
- **Authentication:** bearer-token sessions stored as SHA-256 token hashes; passwords are bcrypt hashes.
- **Frontend source:** `frontend/src`; production build: `dist/kanban-frontend/browser`.
- **Backend source:** `src`; API routes: `src/routes/api.ts`.

This is **Path B**, a standalone application. The Angular frontend and Express API are built and served by the same Node.js application. Hash-based routing means client-side navigation does not require special server rewrite rules.

**Framework note:** the written common assignment uses the term *AngularJS*, while the laboratory and lecture project use modern Angular. This branch follows the modern Angular framework taught in class, based on that course context; the wording difference is recorded in `docs/REQUIREMENTS-TRACEABILITY.md`.

## Setup

Requirements: Node.js 22.12+ and npm.

```bash
npm install
npm run build
npm test
npm run seed
npm run dev
```

Open http://localhost:2001. Run `npm run build` after frontend changes before restarting the Express server. The Angular CLI writes its compiled files to `dist/kanban-frontend/browser`; Express serves that directory.

## Demo accounts

All demo accounts use **DemoPassword2027!**.

| Role | Login |
|---|---|
| Administrator | admin@kanban.demo |
| Project Manager | manager1@kanban.demo |
| Project Manager | manager2@kanban.demo |
| Team Members | member1@kanban.demo … member6@kanban.demo |

The seed script creates 3 projects (one archived), 25 tasks in all four statuses, overdue examples, labels and comments.

## Implemented functionality

### FR-A — common requirements
- Registration creates a Team Member account only; public registration cannot assign elevated roles.
- Login/logout use random bearer tokens; only token hashes are stored in SQLite and sessions expire after seven days.
- Users can view/edit their own profile and change their password.
- Administrators can list users, change global roles and delete eligible accounts.
- Role checks are enforced by the API and reflected in Angular UI navigation and controls.

### FR-B — WAD-18 domain requirements
- Project CRUD, date validation, project status and automatic owner membership.
- Membership management and membership-scoped project visibility.
- Task CRUD, priority, due date, assignee and status; assignees must belong to the project.
- Four Kanban states: todo, in progress, review and done, with enforced transitions.
- Task comments, per-project labels and task-label many-to-many links.
- Overdue highlighting and My Tasks across all projects, ordered by due date.
- Project managers/admins manage project settings, members, labels and task deletion.
- Projects with open tasks cannot be deleted; they can be archived.

### FR-C — selected extensions
- **C1 Search and filtering:** assignee, label, priority, due-date bounds, text search, sorting and pagination.
- **C2 Activity log:** task status, assignee and due-date changes are recorded with actor and timestamp; visible in task details and project activity API.

## Angular frontend structure

- `frontend/src/main.ts` bootstraps the Angular standalone application.
- `frontend/src/app/app.routes.ts` defines client-side routes.
- `app.component.ts` provides the application shell and authentication screen.
- `board.component.ts` implements project selection, task board, filtering, task details/comments and project management.
- `my-tasks.component.ts`, `profile.component.ts` and `admin.component.ts` implement dedicated views.
- `auth.service.ts` manages the current user and login lifecycle.
- `auth.interceptor.ts` attaches the bearer token to API requests.
- `api.service.ts` centralizes typed HTTP access to the Express API.

Angular standalone components and dependency injection are used; this is not AngularJS.

## Documentation

- `docs/API.md` — REST API.
- `docs/ERD.md` — database model.
- `docs/PERMISSIONS.md` — permission matrix.
- `docs/REQUIREMENTS-TRACEABILITY.md` — requirements mapping.
- `docs/IMPLEMENTATION-GUIDE.md` — implementation and defence guide.

## Database and security notes

The database is created on first startup at `data/app.sqlite3`. Set `DATABASE_PATH` to use another file. SQL values use bound parameters; task sort columns are selected from fixed allowlists. Passwords are never returned by API responses. The browser stores its bearer token in `sessionStorage`; an HttpOnly, SameSite cookie would offer stronger protection against script injection.

## Verification

The CI workflow installs dependencies, runs `npm audit`, builds both Angular and the TypeScript backend, and runs the integration tests on Ubuntu and Windows. The frontend test checks that the application uses modern Angular standalone bootstrapping and routing; a successful automated build is still not a substitute for manual browser acceptance testing.

Before using the new branch with an existing local database, retain a backup and test schema compatibility against a copy.
