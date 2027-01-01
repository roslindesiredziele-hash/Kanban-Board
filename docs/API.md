# REST API reference

Base URL: http://localhost:2001/api

All endpoints except POST /auth/register and POST /auth/login require the header:

~~~http
Authorization: Bearer <token>
~~~

Successful JSON responses use the resource object or a collection. Errors use { "error": "message" } and an appropriate HTTP status.

## Authentication and profile

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /auth/register | Register a Team Member; body: name, email, username, password |
| POST | /auth/login | Login; body: login (email or username), password; returns token and user |
| POST | /auth/logout | Revoke current session |
| GET | /me | Current user's public profile |
| PATCH | /me | Update own name, email and username |
| PUT | /me/password | Change password; body: currentPassword, newPassword |

Registration password policy: at least 12 characters and no more than 72 UTF-8 bytes. Registration cannot set a role.

## Administrator

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /users | List users (Administrator only) |
| GET | /users/directory | List registered non-administrator users for project member selection (Project Manager/Administrator) |
| PATCH | /users/:id/role | Change global role (Administrator only); role: Administrator, Manager or Member |
| DELETE | /users/:id | Delete an eligible account (Administrator only) |

A user who owns a project, created tasks or has activity history cannot be deleted through this route because those records retain foreign-key references. An administrator cannot delete their own account through this route.

## Projects and membership

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /projects | List projects visible to current user |
| POST | /projects | Create project; body: name, description, start_date, end_date, optional status |
| GET | /projects/:id | Get project details |
| PUT | /projects/:id | Update name, description, dates and status; manager/admin only |
| DELETE | /projects/:id | Delete only if no open tasks remain; manager/admin only |
| POST | /projects/:id/archive | Archive project; manager/admin only |
| GET | /projects/:id/members | List project members |
| POST | /projects/:id/members | Add registered user; body: userId |
| PATCH | /projects/:id/members/:userId | Set project membership role to Manager or Member |
| DELETE | /projects/:id/members/:userId | Remove member; owner and members with assigned tasks are protected |

Creating a project also creates its Owner membership in the same database transaction. A task assignee must be a current project member.

## Tasks, board, comments and activity

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /projects/:id/tasks | List/filter/paginate project tasks |
| POST | /projects/:id/tasks | Create task; title, description, priority, due_date, assignee_id, labelIds |
| GET | /tasks/:id | Task detail including labels, comments and activity |
| PUT | /tasks/:id | Edit task; status, title, description, priority, due_date, assignee_id |
| DELETE | /tasks/:id | Delete task; manager/admin only |
| GET | /my-tasks | Current user's assigned tasks across projects, ordered by due date |
| POST | /tasks/:id/comments | Add comment; body: text |
| GET | /projects/:id/activity | Recent activity log for a project |

GET /projects/:id/tasks accepts optional query parameters: assignee, priority, label, dueBefore, dueAfter, q (title/description text), sort (due_date, priority, created_at, title or status), order (asc/desc), page (1-based) and limit (1–100, default 50).

Task status values are todo, in progress, review and done. Team members may change status only on their own assigned tasks. Project managers/admins may change status on any task in their project. Every role must follow the configured transition graph. Status, assignee and due-date changes are recorded with actor and timestamp.

## Labels

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /projects/:id/labels | List project labels |
| POST | /projects/:id/labels | Create label; body: name, optional colour (#RRGGBB) |
| PUT | /labels/:id | Update label; body: name, colour |
| DELETE | /labels/:id | Delete label |

Label management is restricted to the project manager and administrator.

## Example responses

Login:

~~~json
{
  "token": "<opaque bearer token>",
  "user": {
    "id": 12,
    "name": "Demo Member",
    "email": "member@example.test",
    "username": "member01",
    "role": "Member"
  }
}
~~~

Task list:

~~~json
{
  "items": [
    {
      "id": 7,
      "project_id": 2,
      "title": "Review project workflow",
      "priority": "high",
      "due_date": "2027-01-15",
      "status": "in progress",
      "overdue": 0
    }
  ],
  "page": 1,
  "limit": 50,
  "total": 1
}
~~~

Common status codes: 200 success, 201 created, 204 deleted/logged out, 400 validation error, 401 missing/invalid authentication, 403 forbidden, 404 missing or inaccessible resource, 409 conflict (duplicate, protected deletion), 500 unexpected server error.
