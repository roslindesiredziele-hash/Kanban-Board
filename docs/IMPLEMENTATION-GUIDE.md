# Implementation and defence guide

## 1. Application architecture

The browser frontend is a modern Angular standalone application. Angular bootstraps from `frontend/src/main.ts`, provides HttpClient and the router, and renders standalone components. The Express server serves the compiled Angular application from `dist/kanban-frontend/browser` and exposes the REST API under `/api`.

Main frontend files:
- `frontend/src/main.ts` — Angular bootstrap and providers.
- `frontend/src/app/app.routes.ts` — route definitions.
- `frontend/src/app/app.component.ts` — shell, navigation, login and registration.
- `frontend/src/app/board.component.ts` — projects, tasks, Kanban board, comments and project management.
- `frontend/src/app/my-tasks.component.ts` — personal task list.
- `frontend/src/app/profile.component.ts` — profile and password form.
- `frontend/src/app/admin.component.ts` — user and role administration.
- `frontend/src/app/api.service.ts` — typed HTTP access to the REST API.
- `frontend/src/app/auth.service.ts` — current-user and session lifecycle.
- `frontend/src/app/auth.interceptor.ts` — adds the bearer token to API requests.

Main backend files:
- `src/server.ts` — starts the HTTP server.
- `src/app.ts` — configures Express middleware, static hosting and API router.
- `src/routes/api.ts` — authentication, authorization and REST operations.
- `src/db.ts` — SQLite connection and schema creation.

## 2. Angular design decisions

The application uses standalone components rather than AngularJS controllers and scopes. Standalone components declare their own imports, which makes their dependencies explicit. Angular Router separates the board, My Tasks, profile and administrator views. Services are provided through Angular dependency injection and centralize API and authentication logic.

The HTTP interceptor reads the session token from sessionStorage and adds an Authorization bearer header only to requests targeting the local `/api/` endpoints. Components do not manually construct authentication headers. The backend remains the authority for permissions; hiding a control in Angular is only a usability measure.

The UI uses Angular template control flow (`@if`, `@for`) and two-way form binding. The production Angular CLI build emits optimized browser assets. Express serves these assets before the public fallback directory.

## 3. Authentication and global roles

Global roles are Administrator, Manager and Member. They map to the coursework roles as follows:

| Database role | Coursework role |
|---|---|
| Administrator | Administrator |
| Manager | Project Manager |
| Member | Team Member |

Public registration always creates a Member. A client cannot submit a role to become an administrator or project manager. Passwords are hashed with bcrypt. Login creates a cryptographically random token; only its SHA-256 hash is stored in `auth_sessions`. Sessions expire after seven days and logout revokes the token row.

The browser stores the bearer token in sessionStorage. This is straightforward for the coursework SPA, but an HttpOnly, SameSite cookie would offer stronger protection against token theft through injected scripts.

## 4. Project-scoped authorization

Global roles and project membership roles are separate. Global role determines whether a user can create projects or administer all users. `project_members` determines which projects a user can access and whether the user is a project manager inside that project. Creating a project inserts its Owner membership in the same transaction as the project row. Administrators bypass project membership checks and can access every project.

The backend checks project membership on project, task, label, comment and activity requests. Hiding a button in the browser is not a security control by itself.

## 5. Tasks and status transitions

Tasks reference one project, an optional assignee, and the user who created the task. Task-label relationships are stored in the separate `task_labels` join table. The assignee must be a member of the same project.

The status transition graph is explicit:

```text
todo         -> in progress
in progress  -> todo, review
review       -> in progress, done
done         -> review
```

A team member may change status only on a task assigned to them. A project manager or administrator may change status on any task in the project, but cannot skip the transition graph. Project members can create and edit tasks in their projects. Only project managers and administrators can delete tasks or change task labels.

The API records changes to status, assignee and due date in `activity_log`. Each event stores the project, task, user, changed field, previous value, new value and timestamp.

## 6. Overdue tasks, My Tasks and deletion protection

The API calculates overdue status from the due date and current SQLite date. A task is overdue only when it has a due date before today and its status is not done. My Tasks queries all tasks assigned to the authenticated user across projects and sorts them by due date.

Deleting a project is rejected with HTTP 409 if any task in that project is not done. The manager can archive the project instead.

## 7. FR-C implementation

C1 Search and filtering supports assignee, label, priority, due-date bounds, text search, allowlisted sorting and bounded pagination. C2 Activity log records task status, assignee and due-date changes and exposes task and project activity.

## 8. Build, tests and defence walkthrough

Run:

```bash
npm install
npm run build
npm test
npm audit
npm run seed
npm run dev
```

The build compiles the Angular frontend and the TypeScript backend. Automated tests cover the API, demo dataset and Angular standalone application structure. Manually exercise the application in a browser with all three roles before the defence.

Suggested walkthrough:
1. Register a normal account and show that it receives the Member role.
2. Log in as a project manager and create a project.
3. Add a registered user, create labels and assign a task to a project member.
4. Log in as that member, open My Tasks, move an assigned task through permitted statuses and add a comment.
5. Demonstrate filtering, overdue highlighting and task activity.
6. Log in as administrator and show user administration and role changes.
7. Attempt to delete a project with open tasks; explain the HTTP 409 response and archive option.

All demo accounts use `DemoPassword2027!`; see README.md for the account list.

## 9. Known limitations

- The Angular migration needs a fresh dependency install and full browser acceptance testing on the student's machine.
- The database schema is initialized with CREATE TABLE IF NOT EXISTS. Test upgrades against a copy of an existing local database before using the branch with important coursework data.
- The frontend uses sessionStorage bearer tokens rather than HttpOnly cookies.
- The selected FR-C items are C1 and C2; export and a statistics dashboard are outside the selected extension scope.
