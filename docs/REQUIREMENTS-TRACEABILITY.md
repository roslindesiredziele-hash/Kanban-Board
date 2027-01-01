# WAD-18 requirements traceability

This matrix is based on the teacher materials supplied in the conversation, the confirmed Path B decision and the current source on feature/wad18-backend. “Verified” means an automated test or CI check exercised the behavior; it does not imply a manual browser demonstration.

## Authority and technical constraints

| ID | Requirement | Source / priority | Classification | Implementation | Verification |
|---|---|---|---|---|---|
| TECH-01 | Standalone Path B; Node.js + Express.js, SQLite3, browser AngularJS | Official assignment; confirmed Path B | Mandatory | src/server.ts, src/app.ts, src/db.ts, public/index.html | TypeScript build and frontend script syntax test pass; browser not manually exercised |
| TECH-02 | Parameterized SQL, separated REST/backend/database responsibilities | Official technical requirements | Mandatory | src/routes/api.ts, src/db.ts | Integration tests and code review; no automated SQL injection test |
| TECH-03 | Source, ERD, permission matrix, API documentation | Teacher deliverables | Mandatory | Repository, docs/ERD.md, docs/PERMISSIONS.md, docs/API.md | Files committed; documentation review still needed against final UI |

## FR-A — common requirements (Path B)

| ID | Original requirement | Classification | Implementation | Tests / verification |
|---|---|---|---|---|
| A-01 | Registration and login | Implemented and partially verified | POST /auth/register, POST /auth/login | Integration test verifies registration, default Member role, no password hash in response, login |
| A-02 | Session/token authentication and logout | Implemented and partially verified | auth_sessions table; bearer-token middleware; POST /auth/logout | Unauthenticated request returns 401; logout revocation not directly tested |
| A-03 | Backend role-based access control reflected in frontend | Implemented and partially verified | API guards and AngularJS role-dependent controls | Test verifies member cannot create project or delete task; administrator and manager UI paths not manually verified |
| A-04 | View/edit own profile and change password | Implemented but unverified | GET/PATCH /me, PUT /me/password | No dedicated automated test yet |
| A-05 | Administrator manages user accounts and roles | Implemented but unverified | GET /users, PATCH /users/:id/role, DELETE /users/:id | No dedicated admin integration test yet; deletion has FK-history protections |

## FR-B — mandatory WAD-18 requirements

| ID | Original requirement | Classification | Implementation | Tests / verification |
|---|---|---|---|---|
| B-01 | Project CRUD: name, description, dates, status; project managers | Implemented and partially verified | Project routes; owner_id; project settings UI | Create/list/get/delete and open-task deletion protection tested; update/archive UI not manually tested |
| B-02 | N:M membership; PM adds registered users; users see only projects they belong to | Implemented and partially verified | project_members; member list/add/role update/remove routes; users/directory | Test verifies member addition and membership-scoped visibility; role update/removal not directly tested |
| B-03 | Task CRUD; assignee must be a project member | Implemented and partially verified | tasks table and task routes; assignee membership checks | Create/list/detail/status update tested; invalid assignee, field update and manager deletion need additional tests |
| B-04 | Four Kanban columns and allowed status transitions | Implemented and partially verified | AngularJS board; status validation/transition graph in API | todo → in progress and manager completion tested; every edge and UI interaction not tested |
| B-05 | Comment thread per task | Implemented and verified for basic flow | comments table; POST comment; task detail returns thread | Integration test creates and retrieves a comment |
| B-06 | Per-project label CRUD; task-label N:M | Implemented and partially verified | labels and task_labels; list/create/update/delete; UI label management and task assignment | Integration test creates a label and associates it with a task; update/delete and cross-project rejection not directly tested |
| B-07 | Highlight tasks past due and not done | Implemented and verified for overdue calculation | SQL-derived overdue flag; overdue card styling | Integration test asserts a past-due open task is flagged |
| B-08 | My Tasks across all projects, sorted by due date | Implemented and partially verified | GET /my-tasks; AngularJS My Tasks view | Integration test checks assigned task retrieval; multi-project ordering not directly asserted |
| B-09 | Only PM can delete tasks, change project settings and manage labels; backend enforcement | Implemented and partially verified | Project-scoped owner/Manager checks; API restrictions | Test verifies member cannot delete task; manager/admin positive and all label/settings denial paths need additional tests |
| B-10 | Project with open tasks cannot be deleted; can be archived | Implemented and partially verified | DELETE /projects/:id returns 409; POST archive | Integration test verifies 409 while open and successful delete after completion; archive not directly tested |

## FR-C — selected extensions

| ID | Original requirement | Classification | Implementation | Tests / verification |
|---|---|---|---|---|
| C1 | Search/filter by assignee, label, priority, due date; text search, sorting and pagination | Implemented and partially verified | GET /projects/:id/tasks query filters; AngularJS controls | Integration test exercises text, priority and page/limit; assignee/label/date/sort combinations not all tested |
| C2 | Activity log for status, assignee and due-date changes with user and timestamp; visible on task and project | Implemented and partially verified | activity_log table; task update logging; task detail and project activity routes | Integration test verifies status event and task visibility; assignee/due-date events and project activity view not directly tested |

## Demo data

| ID | Requirement | Classification | Implementation | Tests / verification |
|---|---|---|---|---|
| DEMO-01 | 1 administrator, 2 project managers, 6 team members | Implemented and verified | src/seed.ts | seed.test.ts checks exact role counts |
| DEMO-02 | 3 projects with different members; one archived | Implemented and verified | src/seed.ts | seed.test.ts checks project count and archived count; membership distribution is generated by seed |
| DEMO-03 | About 25 tasks in all statuses, some overdue, with labels and comments | Implemented and verified | src/seed.ts | seed.test.ts checks 25 tasks, all four statuses, overdue tasks, 12 labels and 25 comments |

## Cross-cutting verification

| Area | Status | Evidence / remaining work |
|---|---|---|
| TypeScript build | Verified | GitHub Actions build step passes on the feature branch |
| API integration | Verified for core flow | Node test runner covers authentication, membership, project creation, task creation, filters, comments, activity, permissions and deletion protection |
| Seed data | Verified | Separate temporary SQLite database checked by seed.test.ts |
| Frontend JavaScript syntax | Verified | frontend.test.ts parses inline script with node:vm |
| Browser interaction and responsive behavior | Not verified | Must be manually tested in a browser on the user's machine |
| Windows environment | Not verified | CI is Ubuntu; user should run npm ci/build/test on Windows |
| Dependency audit | Partially verified | Production dependency audit is being run in CI; see latest run and its result before treating this as resolved |
| Existing user database upgrade | Implemented but unverified | New tables are created with IF NOT EXISTS; existing records are retained. Test migration against a copy of the user's existing SQLite file |
| Full final defence rehearsal | Not verified | Demonstrate each role and all FR-B/FR-C flows locally |

## Known gaps before declaring complete

1. Manually run the app in the user's Windows environment and test the browser UI with each role.
2. Expand tests for admin user management, profile/password change, project settings, membership role changes/removal, all status transitions, label update/delete, all C1 filters/sorting, and assignee/due-date activity events.
3. Test the schema initialization against a copy of the existing database, not only a fresh temporary database.
4. Review the dependency audit result and resolve or explicitly justify any remaining transitive advisory.
5. Review the complete branch diff and update the documentation if the final implementation changes.
