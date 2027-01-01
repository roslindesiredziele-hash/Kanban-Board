# WAD-18 permission matrix

Legend: ✓ allowed; — denied. Project-scoped permissions apply only to projects the user belongs to. Administrators have global access.

| Function | Guest | Team Member | Project Manager | Administrator |
|---|:---:|:---:|:---:|:---:|
| Register / log in | ✓ | — | — | — |
| View/edit own profile and change password | — | ✓ | ✓ | ✓ |
| Create projects | — | — | ✓ | ✓ |
| View project and board | — | ✓ (member) | ✓ (member/owner) | ✓ (all) |
| Add/remove project members and manage membership roles | — | — | ✓ (own project) | ✓ |
| Create tasks in a project | — | ✓ (member) | ✓ (own project) | ✓ |
| Edit task fields | — | ✓ (project member) | ✓ (own project) | ✓ |
| Change status | — | ✓ (assigned task; allowed transitions) | ✓ (own project) | ✓ |
| Delete tasks | — | — | ✓ (own project) | ✓ |
| Create/edit/delete project labels | — | — | ✓ (own project) | ✓ |
| Comment on tasks | — | ✓ (member) | ✓ (member) | ✓ |
| View My Tasks | — | ✓ | ✓ | ✓ |
| Manage user accounts and global roles | — | — | — | ✓ |
| Delete a project with open tasks | — | — | — | — |
| Archive a project | — | — | ✓ (own project) | ✓ |

## Enforcement notes

- Public registration always assigns the global role Member. Elevated roles can only be assigned by an administrator.
- API authentication is required for every route except registration and login.
- The API checks project membership before returning project data, tasks, labels, comments or activity. Administrators are the exception and can access all projects.
- Project manager rights are scoped to a project: its owner while holding global role Manager, or a member with project membership role Manager and global role Manager, can manage project settings, members and labels.
- A project member can edit tasks in their project. A team member can change status only on their own assigned tasks and only along the transition graph: todo → in progress; in progress → todo/review; review → in progress/done; done → review.
- Project managers and administrators can change status on any task in their project, but every role must follow the same allowed transition graph.
- Project deletion is rejected with HTTP 409 while any task is not done. Archiving remains available.
- The frontend hides or shows actions based on the signed-in role; the backend remains the security boundary.
