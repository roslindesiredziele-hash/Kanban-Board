# WAD-18 requirements traceability

This matrix is based on the teacher materials supplied in the conversation, the confirmed Path B decision and the current source on feature/wad18-angular. “Verified” means an automated test or CI check exercised the behavior; it does not mean that a manual browser demonstration has been completed.

## Authority and technical constraints

| ID | Requirement | Source / priority | Classification | Implementation | Verification |
|---|---|---|---|---|---|
| TECH-01 | Standalone Path B; Node.js + Express.js, SQLite3 and browser-based AngularJS (the assignment's wording) | Official assignment; confirmed Path B | Framework interpretation: modern Angular chosen because it is used in the lecturer's labs and lecture project, and the user reports no explicit prohibition | src/server.ts, src/app.ts, src/db.ts, frontend/src/main.ts and Angular standalone components | Angular CI build still needs a successful run; browser not manually exercised |
| TECH-02 | Parameterized SQL and separated REST/backend/database responsibilities | Official technical requirements | Mandatory | src/routes/api.ts, src/db.ts | Integration tests and code review; no dedicated SQL injection fuzz test |
| TECH-03 | Source, ERD, permission matrix and API documentation | Teacher deliverables | Mandatory | Repository, docs/ERD.md, docs/PERMISSIONS.md, docs/API.md | All deliverable files exist; review against the final browser behavior remains |

## FR-A — common requirements (Path B)

| ID | Original requirement | Classification | Implementation | Tests / verification |
|---|---|---|---|---|
| A-01 | Registration and login | Implemented and verified | POST /auth/register, POST /auth/login | Tests verify registration, forced Member role, password hash exclusion and login |
| A-02 | Session/token authentication and logout | Implemented and verified | auth_sessions table; bearer-token middleware; POST /auth/logout | Tests verify unauthenticated 401 and that logout revokes the token |
| A-03 | Backend role-based access control reflected in frontend | Implemented and partially verified | API guards and Angular role-dependent controls | Tests verify member restrictions and administrator/manager capabilities; actual browser controls still need manual exercise |
| A-04 | View/edit own profile and change password | Implemented and verified | GET/PATCH /me, PUT /me/password | Integration tests verify profile update, password change and subsequent login |
| A-05 | Administrator manages user accounts and roles | Implemented and verified for tested flows | GET /users, PATCH /users/:id/role, DELETE /users/:id | Tests verify user listing, role promotion/demotion, eligible account deletion and self-delete protection |

## FR-B — mandatory WAD-18 requirements

| ID | Original requirement | Classification | Implementation | Tests / verification |
|---|---|---|---|---|
| B-01 | Project CRUD: name, description, dates, status; project managers | Implemented and verified for API flows | Project routes; owner_id; project settings UI | Tests verify create/list/get/update/archive/delete and project deletion behavior |
| B-02 | N:M membership; PM adds registered users; users see only projects they belong to | Implemented and verified for API flows | project_members; member list/add/role update/remove routes; users/directory | Tests verify add/list, membership role changes, removal safeguards, manager-only directory and membership-scoped visibility |
| B-03 | Task CRUD; assignee must be a project member | Implemented and verified for core API flows | tasks table and task routes; assignee membership checks | Tests verify create/list/detail/edit/delete and reject a non-member assignee |
| B-04 | Four Kanban columns and allowed status transitions | Implemented and verified for transition graph | Angular board; status validation/transition graph in API | Tests exercise forward/reverse edges, reject skipped transitions for members and managers; browser interaction not manually exercised |
| B-05 | Comment thread per task | Implemented and verified | comments table; POST comment; task detail returns thread | Integration test creates and retrieves a comment |
| B-06 | Per-project label CRUD; task-label N:M | Implemented and verified for API flows | labels and task_labels; list/create/update/delete; UI label management and task assignment | Tests verify label create/update/delete, task association and manager-only label changes |
| B-07 | Highlight tasks past due and not done | Implemented and verified | SQL-derived overdue flag; overdue card styling | Integration test asserts a past-due open task is flagged |
| B-08 | My Tasks across all projects, sorted by due date | Implemented and verified | GET /my-tasks; Angular My Tasks view | Integration test verifies tasks from two projects and due-date ordering across three tasks |
| B-09 | Only PM can delete tasks, change project settings and manage labels; backend enforcement | Implemented and verified for tested restrictions | Project-scoped owner/Manager checks; API restrictions | Tests verify member cannot change project settings, manage labels or delete tasks; manager can update settings, labels and delete tasks |
| B-10 | Project with open tasks cannot be deleted; can be archived | Implemented and verified | DELETE /projects/:id returns 409; POST archive | Integration tests verify 409 while open, archive and deletion after work is complete |

## FR-C — selected extensions

| ID | Original requirement | Classification | Implementation | Tests / verification |
|---|---|---|---|---|
| C1 | Search/filter by assignee, label, priority, due date; text search, sorting and pagination | Implemented and verified | GET /projects/:id/tasks query filters; Angular controls | Integration test exercises text, assignee, label, priority, both due-date bounds, sorting and two-page pagination |
| C2 | Activity log for status, assignee and due-date changes with user and timestamp; visible on task and project | Implemented and verified | activity_log table; task update logging; task detail and project activity routes | Integration tests verify status, assignee and due-date events, actor/timestamp fields and task/project activity visibility |

## Demo data

| ID | Requirement | Classification | Implementation | Tests / verification |
|---|---|---|---|---|
| DEMO-01 | 1 administrator, 2 project managers, 6 team members | Implemented and verified | src/seed.ts | seed.test.ts checks exact role counts |
| DEMO-02 | 3 projects with different members; one archived | Implemented and verified | src/seed.ts | seed.test.ts checks project count and archived count; seed assigns distinct project membership sets |
| DEMO-03 | About 25 tasks in all statuses, some overdue, with labels and comments | Implemented and verified | src/seed.ts | seed.test.ts checks 25 tasks, all four statuses, overdue tasks, 12 labels and 25 comments |

## Cross-cutting verification

| Area | Status | Evidence / remaining work |
|---|---|---|
| TypeScript build | Verified | GitHub Actions passes on Ubuntu and Windows |
| API integration | Verified for core flows | Node test runner covers authentication, user administration, membership, project/task workflows, filters, comments, activity, permissions and deletion protection |
| Seed data | Verified | Separate temporary SQLite database checked by seed.test.ts |
| Frontend JavaScript syntax | Verified | frontend.test.ts parses inline script with node:vm |
| Dependency audit | Verified | Full npm audit completed in GitHub Actions with 0 vulnerabilities after pinning the patched transitive tar release |
| Windows CI | Verified | npm ci, audit, TypeScript build and tests pass on windows-latest |
| Browser interaction and responsive behavior | Not verified | Must be manually tested in a browser on the user's machine |
| Existing user database upgrade | Implemented but unverified | New tables are created with IF NOT EXISTS; existing records are retained. Test initialization against a copy of the user's existing SQLite file |
| Full final defence rehearsal | Not verified | Demonstrate each role and all FR-B/FR-C flows locally |
| Teacher reference implementation comparison | Not verified | The supplied GitLab repository URL was inaccessible through the available browser connector; no source-level comparison is claimed |

## Remaining work before declaring coursework fully complete

1. Manually run the app in the user's Windows environment and test the browser UI with each role and viewport size.
2. Test schema initialization against a copy of the existing local SQLite database, not only a fresh temporary database.
3. Add a multi-project/multi-task My Tasks ordering assertion and a second-page C1 pagination assertion.
4. Review the final branch diff and rehearse the demonstration and implementation explanations.
