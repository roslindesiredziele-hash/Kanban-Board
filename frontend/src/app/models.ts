export type GlobalRole = 'Administrator' | 'Manager' | 'Member';
export type TaskStatus = 'todo' | 'in progress' | 'review' | 'done';
export interface User { id:number; name:string; email:string; username:string; role:GlobalRole; }
export interface Project { id:number; name:string; description:string; status:string; start_date:string; end_date:string; owner_id:number; manager_name?:string; }
export interface Member { id:number; name:string; email:string; globalRole:GlobalRole; role:'Owner'|'Manager'|'Member'; }
export interface Label { id:number; project_id:number; name:string; colour:string; }
export interface Task { id:number; project_id:number; project_name?:string; title:string; description:string; priority:'low'|'medium'|'high'|'urgent'; due_date:string|null; assignee_id:number|null; assignee_name?:string; status:TaskStatus; overdue:number; labels?:Label[]; comments?:CommentItem[]; activity?:ActivityItem[]; }
export interface CommentItem { id:number; text:string; user_name:string; created_at:string; }
export interface ActivityItem { id:number; field:string; old_value:string; new_value:string; user_name:string; task_title?:string; created_at:string; }
export interface TaskPage { items:Task[]; page:number; limit:number; total:number; }
