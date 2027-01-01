import { Router, Request, Response, NextFunction } from "express";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcrypt";
import { db } from "../db.ts";

export const apiRouter = Router();
type User = { id:number; name:string; email:string; username:string; role:"Administrator"|"Manager"|"Member" };
type Req = Request & { user?:User };
const hash=(v:string)=>createHash("sha256").update(v).digest("hex");
const fail=(r:Response,s:number,e:string)=>r.status(s).json({error:e});
const isUniqueError=(e:any)=>e?.code==="SQLITE_CONSTRAINT_UNIQUE"||(e?.code==="SQLITE_CONSTRAINT"&&/UNIQUE constraint failed/.test(e?.message||""));
const id=(v:string|string[])=>typeof v==="string"&&/^[1-9]\d*$/.test(v)?Number(v):NaN;
const states=["todo","in progress","review","done"];
const priorities=["low","medium","high","urgent"];
const validDate=(v:any)=>v==null||(typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v);
const transitions:Record<string,string[]>={"todo":["in progress"],"in progress":["todo","review"],"review":["in progress","done"],"done":["review"]};

async function auth(req:Req,res:Response,next:NextFunction){
 const h=req.header("authorization")||"",token=h.startsWith("Bearer ")?h.slice(7):"";
 if(!token)return fail(res,401,"Authentication required");
 const u=await db.get<User>("SELECT u.id,u.name,u.email,u.username,u.role FROM auth_sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>datetime('now')",hash(token));
 if(!u)return fail(res,401,"Session invalid or expired");req.user=u;next();
}
async function access(pid:number,u:User){
 if(u.role==="Administrator")return {member:true,manager:true};
 const p=await db.get<any>("SELECT p.owner_id,pm.role FROM projects p LEFT JOIN project_members pm ON pm.project_id=p.id AND pm.user_id=? WHERE p.id=?",[u.id,pid]);
 return p?{member:p.role!==null,manager:u.role==="Manager"&&(p.owner_id===u.id||p.role==="Owner"||p.role==="Manager")}:{member:false,manager:false};
}
async function guard(pid:number,req:Req,res:Response,manager=false){
 const a=await access(pid,req.user!);if(!a.member){fail(res,404,"Project not found");return false;}if(manager&&!a.manager){fail(res,403,"Project manager permission required");return false;}return true;
}
apiRouter.post("/auth/register",async(req,res)=>{
 const b=req.body||{};
 if(typeof b.name!=="string"||!b.name.trim()||typeof b.email!=="string"||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)||typeof b.username!=="string"||!/^[A-Za-z0-9._-]{3,20}$/.test(b.username)||typeof b.password!=="string"||b.password.length<12||Buffer.byteLength(b.password,"utf8")>72)return fail(res,400,"Invalid registration data; password must be 12–72 UTF-8 bytes");
 try{const u=await db.get<User>("INSERT INTO users(name,email,username,passwordHash,role) VALUES(?,?,?,?, 'Member') RETURNING id,name,email,username,role",[b.name.trim(),b.email.trim().toLowerCase(),b.username.trim(),await bcrypt.hash(b.password,12)]);res.status(201).json(u);}catch(e:any){if(isUniqueError(e))return fail(res,409,"Email or username already exists");throw e;}
});
apiRouter.post("/auth/login",async(req,res)=>{
 const b=req.body||{};if(typeof b.login!=="string"||typeof b.password!=="string")return fail(res,400,"Login and password required");
 const u=await db.get<any>("SELECT * FROM users WHERE lower(email)=lower(?) OR username=?",[b.login.trim(),b.login.trim()]);
 if(!u||!(await bcrypt.compare(b.password,u.passwordHash)))return fail(res,401,"Invalid login or password");
 const token=randomBytes(32).toString("hex");await db.run("INSERT INTO auth_sessions(token_hash,user_id,expires_at) VALUES(?,?,datetime('now','+7 days'))",[hash(token),u.id]);
 res.json({token,user:{id:u.id,name:u.name,email:u.email,username:u.username,role:u.role}});
});
apiRouter.use(auth);
apiRouter.post("/auth/logout",async(req:Req,res)=>{await db.run("DELETE FROM auth_sessions WHERE token_hash=?",hash((req.header("authorization")||"").slice(7)));res.status(204).end();});
apiRouter.get("/me",(req:Req,res)=>res.json(req.user));
apiRouter.patch("/me",async(req:Req,res)=>{
 const b=req.body||{};if(typeof b.name!=="string"||!b.name.trim()||typeof b.email!=="string"||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)||typeof b.username!=="string"||!/^[A-Za-z0-9._-]{3,20}$/.test(b.username))return fail(res,400,"Invalid profile data");
 try{res.json(await db.get<User>("UPDATE users SET name=?,email=?,username=? WHERE id=? RETURNING id,name,email,username,role",[b.name.trim(),b.email.trim().toLowerCase(),b.username.trim(),req.user!.id]));}catch(e:any){if(isUniqueError(e))return fail(res,409,"Email or username already exists");throw e;}
});
apiRouter.put("/me/password",async(req:Req,res)=>{
 const b=req.body||{},u=await db.get<any>("SELECT passwordHash FROM users WHERE id=?",req.user!.id);
 if(typeof b.currentPassword!=="string"||!(await bcrypt.compare(b.currentPassword,u.passwordHash)))return fail(res,400,"Current password incorrect");
 if(typeof b.newPassword!=="string"||b.newPassword.length<12||Buffer.byteLength(b.newPassword,"utf8")>72)return fail(res,400,"New password must be 12–72 UTF-8 bytes");
 await db.run("UPDATE users SET passwordHash=? WHERE id=?",[await bcrypt.hash(b.newPassword,12),req.user!.id]);
 await db.run("DELETE FROM auth_sessions WHERE user_id=? AND token_hash<>?",[req.user!.id,hash((req.header("authorization")||"").slice(7))]);res.json({message:"Password changed"});
});
apiRouter.get("/users/directory",async(req:Req,res)=>{if(!["Administrator","Manager"].includes(req.user!.role))return fail(res,403,"Project manager permission required");res.json(await db.all("SELECT id,name,email,username,role FROM users WHERE id<>? AND role<>?",[req.user!.id,"Administrator"]));});
apiRouter.get("/users",async(req:Req,res)=>{if(req.user!.role!=="Administrator")return fail(res,403,"Administrator role required");res.json(await db.all("SELECT id,name,email,username,role FROM users ORDER BY name"));});
apiRouter.patch("/users/:id/role",async(req:Req,res)=>{if(req.user!.role!=="Administrator")return fail(res,403,"Administrator role required");const uid=id(req.params.id);if(!Number.isInteger(uid)||!["Administrator","Manager","Member"].includes(req.body?.role))return fail(res,400,"Invalid user ID or role");const u=await db.get("UPDATE users SET role=? WHERE id=? RETURNING id,name,email,username,role",[req.body.role,uid]);if(!u)return fail(res,404,"User not found");res.json(u);});

apiRouter.get("/projects",async(req:Req,res)=>{
 const sql=req.user!.role==="Administrator"?"SELECT p.*,u.name manager_name FROM projects p JOIN users u ON u.id=p.owner_id ORDER BY p.name":"SELECT DISTINCT p.*,u.name manager_name FROM projects p JOIN users u ON u.id=p.owner_id JOIN project_members pm ON pm.project_id=p.id WHERE pm.user_id=? ORDER BY p.name";
 res.json(await db.all(sql,req.user!.role==="Administrator"?[]:[req.user!.id]));
});
apiRouter.post("/projects",async(req:Req,res)=>{
 if(!["Administrator","Manager"].includes(req.user!.role))return fail(res,403,"Project manager permission required");
 const b=req.body||{};if(typeof b.name!=="string"||b.name.trim().length<5||typeof b.description!=="string"||b.description.trim().length<20||!validDate(b.start_date)||!validDate(b.end_date)||!b.start_date||!b.end_date||b.end_date<b.start_date||!["Active","Pending","Completed","Archived"].includes(b.status||"Active"))return fail(res,400,"Invalid project details");
 await db.exec("BEGIN");try{const p=await db.get<any>("INSERT INTO projects(name,description,status,start_date,end_date,owner_id) VALUES(?,?,?,?,?,?) RETURNING *",[b.name.trim(),b.description.trim(),b.status||"Active",b.start_date,b.end_date,req.user!.id]);await db.run("INSERT INTO project_members(project_id,user_id,role) VALUES(?,?,'Owner')",[p.id,req.user!.id]);await db.exec("COMMIT");res.status(201).json(p);}catch(e){await db.exec("ROLLBACK");throw e;}
});
apiRouter.get("/projects/:id",async(req:Req,res)=>{const pid=id(req.params.id);if(!Number.isInteger(pid))return fail(res,400,"Invalid project ID");if(!await guard(pid,req,res))return;res.json(await db.get("SELECT * FROM projects WHERE id=?",pid));});
apiRouter.put("/projects/:id",async(req:Req,res)=>{const pid=id(req.params.id);if(!Number.isInteger(pid))return fail(res,400,"Invalid project ID");if(!await guard(pid,req,res,true))return;const b=req.body||{};if(typeof b.name!=="string"||b.name.trim().length<5||typeof b.description!=="string"||b.description.trim().length<20||!validDate(b.start_date)||!validDate(b.end_date)||!b.start_date||!b.end_date||b.end_date<b.start_date||!["Active","Pending","Completed","Archived"].includes(b.status))return fail(res,400,"Invalid project details");res.json(await db.get("UPDATE projects SET name=?,description=?,start_date=?,end_date=?,status=? WHERE id=? RETURNING *",[b.name.trim(),b.description.trim(),b.start_date,b.end_date,b.status,pid]));});
apiRouter.delete("/projects/:id",async(req:Req,res)=>{
 const pid=id(req.params.id);if(!Number.isInteger(pid))return fail(res,400,"Invalid project ID");
 if(!await guard(pid,req,res,true))return;
 await db.exec("BEGIN IMMEDIATE");
 try{
  const n=await db.get<any>("SELECT COUNT(*) count FROM tasks WHERE project_id=? AND status<>'done'",pid);
  if(n.count){await db.exec("ROLLBACK");return fail(res,409,"Project has open tasks; archive it instead");}
  await db.run("DELETE FROM projects WHERE id=?",pid);
  await db.exec("COMMIT");res.status(204).end();
 }catch(e){await db.exec("ROLLBACK");throw e;}
});
apiRouter.post("/projects/:id/archive",async(req:Req,res)=>{const pid=id(req.params.id);if(!Number.isInteger(pid))return fail(res,400,"Invalid project ID");if(!await guard(pid,req,res,true))return;res.json(await db.get("UPDATE projects SET status='Archived' WHERE id=? RETURNING *",pid));});
apiRouter.get("/projects/:id/members",async(req:Req,res)=>{const pid=id(req.params.id);if(!Number.isInteger(pid))return fail(res,400,"Invalid project ID");if(!await guard(pid,req,res))return;res.json(await db.all("SELECT u.id,u.name,u.email,u.username,u.role AS globalRole,pm.role FROM project_members pm JOIN users u ON u.id=pm.user_id WHERE pm.project_id=? ORDER BY u.name",pid));});
apiRouter.post("/projects/:id/members",async(req:Req,res)=>{const pid=id(req.params.id),uid=req.body?.userId;if(!Number.isInteger(pid)||!Number.isInteger(uid)||uid<=0)return fail(res,400,"Invalid IDs");if(!await guard(pid,req,res,true))return;if(!await db.get("SELECT id FROM users WHERE id=?",uid))return fail(res,404,"User not found");try{res.status(201).json(await db.get("INSERT INTO project_members(project_id,user_id,role) VALUES(?,?,'Member') RETURNING project_id AS projectId,user_id AS userId,role",[pid,uid]));}catch(e:any){if(e?.code?.startsWith("SQLITE_CONSTRAINT"))return fail(res,409,"Already a project member");throw e;}});

apiRouter.delete("/projects/:id/members/:userId",async(req:Req,res)=>{
 const pid=id(req.params.id),uid=id(req.params.userId);
 if(!Number.isInteger(pid)||!Number.isInteger(uid))return fail(res,400,"Invalid ID");
 if(!await guard(pid,req,res,true))return;
 await db.exec("BEGIN IMMEDIATE");
 try{
  const p=await db.get<any>("SELECT owner_id FROM projects WHERE id=?",pid);
  if(!p){await db.exec("ROLLBACK");return fail(res,404,"Project not found");}
  if(p.owner_id===uid){await db.exec("ROLLBACK");return fail(res,409,"Cannot remove project owner");}
  const assigned=await db.get<any>("SELECT COUNT(*) count FROM tasks WHERE project_id=? AND assignee_id=?",[pid,uid]);
  if(assigned.count){await db.exec("ROLLBACK");return fail(res,409,"Reassign this member's tasks before removing them");}
  const result=await db.run("DELETE FROM project_members WHERE project_id=? AND user_id=?",[pid,uid]);
  if(!result.changes){await db.exec("ROLLBACK");return fail(res,404,"Membership not found");}
  await db.exec("COMMIT");res.status(204).end();
 }catch(e){await db.exec("ROLLBACK");throw e;}
});
const taskSelect="SELECT t.*,p.name project_name,u.name assignee_name,CASE WHEN t.due_date IS NOT NULL AND t.due_date<date('now') AND t.status<>'done' THEN 1 ELSE 0 END overdue,(SELECT group_concat(l.name,', ') FROM task_labels tl JOIN labels l ON l.id=tl.label_id WHERE tl.task_id=t.id) labels FROM tasks t LEFT JOIN users u ON u.id=t.assignee_id JOIN projects p ON p.id=t.project_id";
apiRouter.get("/projects/:id/tasks",async(req:Req,res)=>{
 const pid=id(req.params.id);if(!Number.isInteger(pid))return fail(res,400,"Invalid project ID");if(!await guard(pid,req,res))return;
 const w=["t.project_id=?"],v:any[]=[pid];for(const k of ["assignee","priority"]){if(req.query[k]){w.push(k==="assignee"?"t.assignee_id=?":"t.priority=?");v.push(k==="assignee"?Number(req.query[k]):String(req.query[k]));}}
 if(req.query.label){w.push("EXISTS(SELECT 1 FROM task_labels x WHERE x.task_id=t.id AND x.label_id=?)");v.push(Number(req.query.label));}
 if(req.query.q){w.push("(t.title LIKE ? OR t.description LIKE ?)");v.push("%"+String(req.query.q)+"%","%"+String(req.query.q)+"%");}
 if(req.query.dueBefore){w.push("t.due_date<=?");v.push(String(req.query.dueBefore));}if(req.query.dueAfter){w.push("t.due_date>=?");v.push(String(req.query.dueAfter));}
 const page=Math.max(1,Math.min(100000,Math.floor(Number(req.query.page)||1))),limit=Math.min(100,Math.max(1,Math.floor(Number(req.query.limit)||50))),sort=["due_date","priority","created_at","title","status"].includes(String(req.query.sort))?String(req.query.sort):"due_date",order=String(req.query.order).toLowerCase()==="desc"?"DESC":"ASC";
 const sortExpr=sort==="priority"?"CASE t.priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END":"t."+sort;
 const items=await db.all(taskSelect+" WHERE "+w.join(" AND ")+" ORDER BY "+sortExpr+" "+order+",t.id LIMIT ? OFFSET ?",[...v,limit,(page-1)*limit]);const total=await db.get<any>("SELECT COUNT(*) total FROM tasks t WHERE "+w.join(" AND "),v);res.json({items,page,limit,total:total.total});
});
apiRouter.post("/projects/:id/tasks",async(req:Req,res)=>{
 const pid=id(req.params.id);if(!Number.isInteger(pid))return fail(res,400,"Invalid project ID");
 const b=req.body||{};
 if(typeof b.title!=="string"||!b.title.trim()||typeof (b.description??"")!=="string"||!priorities.includes(b.priority||"medium")||!validDate(b.due_date)||!Array.isArray(b.labelIds||[]))return fail(res,400,"Invalid task data");
 await db.exec("BEGIN IMMEDIATE");
 try{
  const current=await access(pid,req.user!);
  if(!current.member)throw new Error("NO_PROJECT_ACCESS");
  if(b.assignee_id!=null&&!await db.get("SELECT 1 FROM project_members WHERE project_id=? AND user_id=?",[pid,b.assignee_id]))throw new Error("BAD_ASSIGNEE");
  const t=await db.get<any>("INSERT INTO tasks(project_id,title,description,priority,due_date,assignee_id,created_by) VALUES(?,?,?,?,?,?,?) RETURNING *",[pid,b.title.trim(),b.description||"",b.priority||"medium",b.due_date||null,b.assignee_id||null,req.user!.id]);
  for(const lid of b.labelIds||[]){if(!await db.get("SELECT id FROM labels WHERE id=? AND project_id=?",[lid,pid]))throw new Error("BAD_LABEL");await db.run("INSERT INTO task_labels(task_id,label_id) VALUES(?,?)",[t.id,lid]);}
  await db.exec("COMMIT");res.status(201).json(t);
 }catch(e:any){
  await db.exec("ROLLBACK");
  if(e.message==="NO_PROJECT_ACCESS")return fail(res,404,"Project not found");
  if(e.message==="BAD_ASSIGNEE")return fail(res,400,"Assignee must be a project member");
  if(e.message==="BAD_LABEL")return fail(res,400,"Label must belong to this project");
  throw e;
 }
});
apiRouter.get("/tasks/:id",async(req:Req,res)=>{
 const tid=id(req.params.id);if(!Number.isInteger(tid))return fail(res,400,"Invalid task ID");
 const t=await db.get<any>(taskSelect+" WHERE t.id=?",tid);if(!t)return fail(res,404,"Task not found");
 if(!await guard(t.project_id,req,res))return;
 const labels=await db.all("SELECT l.* FROM labels l JOIN task_labels tl ON tl.label_id=l.id WHERE tl.task_id=?",tid);
 const comments=await db.all("SELECT c.*,u.name user_name FROM comments c JOIN users u ON u.id=c.user_id WHERE c.task_id=? ORDER BY c.created_at",tid);
 const activity=await db.all("SELECT a.*,u.name user_name FROM activity_log a JOIN users u ON u.id=a.user_id WHERE a.task_id=? ORDER BY a.created_at DESC",tid);
 res.json({...t,labels,comments,activity});
});
apiRouter.put("/tasks/:id",async(req:Req,res)=>{
 const tid=id(req.params.id);if(!Number.isInteger(tid))return fail(res,400,"Invalid task ID");
 const b=req.body||{};
 await db.exec("BEGIN IMMEDIATE");
 try{
  const old=await db.get<any>("SELECT * FROM tasks WHERE id=?",tid);
  if(!old){await db.exec("ROLLBACK");return fail(res,404,"Task not found");}
  const a=await access(old.project_id,req.user!);
  if(!a.member){await db.exec("ROLLBACK");return fail(res,404,"Task not found");}
  const status=b.status??old.status,title=b.title??old.title,description=b.description??old.description,priority=b.priority??old.priority;
  const due=b.due_date===undefined?old.due_date:b.due_date,assignee=b.assignee_id===undefined?old.assignee_id:b.assignee_id;
  if(!states.includes(status)||!priorities.includes(priority)||typeof title!=="string"||!title.trim()||typeof description!=="string"||!validDate(due)||!Array.isArray(b.labelIds??[])){await db.exec("ROLLBACK");return fail(res,400,"Invalid task data");}
  if(b.status!==undefined&&status!==old.status){
   if(!a.manager&&old.assignee_id!==req.user!.id){await db.exec("ROLLBACK");return fail(res,403,"Only the assignee may change task status");}
   if(!transitions[old.status].includes(status)){await db.exec("ROLLBACK");return fail(res,409,"Status transition is not allowed");}
  }
  if(assignee!=null&&!await db.get("SELECT 1 FROM project_members WHERE project_id=? AND user_id=?",[old.project_id,assignee])){await db.exec("ROLLBACK");return fail(res,400,"Assignee must be a project member");}
  if(b.labelIds!==undefined&&!a.manager){await db.exec("ROLLBACK");return fail(res,403,"Only project managers can change task labels");}
  const t=await db.get<any>("UPDATE tasks SET title=?,description=?,priority=?,due_date=?,assignee_id=?,status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? RETURNING *",[title.trim(),description,priority,due,assignee,status,tid]);
  for(const field of ["status","assignee_id","due_date"])if(old[field]!==t[field])await db.run("INSERT INTO activity_log(project_id,task_id,user_id,field,old_value,new_value) VALUES(?,?,?,?,?,?)",[old.project_id,tid,req.user!.id,field,String(old[field]??""),String(t[field]??"")]);
  if(Array.isArray(b.labelIds)&&b.labelIds!==undefined){
   await db.run("DELETE FROM task_labels WHERE task_id=?",tid);
   for(const lid of b.labelIds){if(!await db.get("SELECT id FROM labels WHERE id=? AND project_id=?",[lid,old.project_id]))throw new Error("BAD_LABEL");await db.run("INSERT INTO task_labels(task_id,label_id) VALUES(?,?)",[tid,lid]);}
  }
  await db.exec("COMMIT");res.json(t);
 }catch(e:any){
  await db.exec("ROLLBACK");
  if(e.message==="BAD_LABEL")return fail(res,400,"Labels must belong to this project");
  throw e;
 }
});
apiRouter.delete("/tasks/:id",async(req:Req,res)=>{const tid=id(req.params.id);if(!Number.isInteger(tid))return fail(res,400,"Invalid task ID");const t=await db.get<any>("SELECT project_id FROM tasks WHERE id=?",tid);if(!t)return fail(res,404,"Task not found");if(!await guard(t.project_id,req,res,true))return;await db.run("DELETE FROM tasks WHERE id=?",tid);res.status(204).end();});
apiRouter.get("/my-tasks",async(req:Req,res)=>res.json(await db.all(taskSelect+" WHERE t.assignee_id=? ORDER BY t.due_date IS NULL,t.due_date,t.id",req.user!.id)));
apiRouter.get("/projects/:id/labels",async(req:Req,res)=>{const pid=id(req.params.id);if(!Number.isInteger(pid))return fail(res,400,"Invalid project ID");if(!await guard(pid,req,res))return;res.json(await db.all("SELECT * FROM labels WHERE project_id=? ORDER BY name",pid));});
apiRouter.post("/projects/:id/labels",async(req:Req,res)=>{const pid=id(req.params.id);if(!Number.isInteger(pid))return fail(res,400,"Invalid project ID");if(!await guard(pid,req,res,true))return;const b=req.body||{};if(typeof b.name!=="string"||!b.name.trim()||!/^#[0-9a-fA-F]{6}$/.test(b.colour||"#64748b"))return fail(res,400,"Invalid label");try{res.status(201).json(await db.get("INSERT INTO labels(project_id,name,colour) VALUES(?,?,?) RETURNING *",[pid,b.name.trim(),b.colour||"#64748b"]));}catch(e:any){if(isUniqueError(e))return fail(res,409,"Label already exists");throw e;}});
apiRouter.delete("/labels/:id",async(req:Req,res)=>{const lid=id(req.params.id);if(!Number.isInteger(lid))return fail(res,400,"Invalid label ID");const l=await db.get<any>("SELECT project_id FROM labels WHERE id=?",lid);if(!l)return fail(res,404,"Label not found");if(!await guard(l.project_id,req,res,true))return;await db.run("DELETE FROM labels WHERE id=?",lid);res.status(204).end();});
apiRouter.post("/tasks/:id/comments",async(req:Req,res)=>{const tid=id(req.params.id);if(!Number.isInteger(tid))return fail(res,400,"Invalid task ID");const t=await db.get<any>("SELECT project_id FROM tasks WHERE id=?",tid);if(!t)return fail(res,404,"Task not found");if(!await guard(t.project_id,req,res))return;const text=req.body?.text;if(typeof text!=="string"||!text.trim()||text.length>5000)return fail(res,400,"Comment must contain 1–5000 characters");res.status(201).json(await db.get("INSERT INTO comments(task_id,user_id,text) VALUES(?,?,?) RETURNING *",[tid,req.user!.id,text.trim()]));});
apiRouter.get("/projects/:id/activity",async(req:Req,res)=>{const pid=id(req.params.id);if(!Number.isInteger(pid))return fail(res,400,"Invalid project ID");if(!await guard(pid,req,res))return;res.json(await db.all("SELECT a.*,u.name user_name,t.title task_title FROM activity_log a JOIN users u ON u.id=a.user_id JOIN tasks t ON t.id=a.task_id WHERE a.project_id=? ORDER BY a.created_at DESC LIMIT 200",pid));});

apiRouter.delete("/users/:id",async(req:Req,res)=>{
 if(req.user!.role!=="Administrator")return fail(res,403,"Administrator role required");
 const uid=id(req.params.id);if(!Number.isInteger(uid))return fail(res,400,"Invalid user ID");
 if(uid===req.user!.id)return fail(res,409,"Cannot delete your own account");
 await db.exec("BEGIN IMMEDIATE");
 try{
  if(await db.get("SELECT 1 FROM projects WHERE owner_id=? LIMIT 1",uid)){await db.exec("ROLLBACK");return fail(res,409,"User owns a project");}
  if(await db.get("SELECT 1 FROM tasks WHERE created_by=? LIMIT 1",uid)){await db.exec("ROLLBACK");return fail(res,409,"User created tasks; reassign task ownership before deleting this account");}
  if(await db.get("SELECT 1 FROM activity_log WHERE user_id=? LIMIT 1",uid)){await db.exec("ROLLBACK");return fail(res,409,"User has activity history and cannot be deleted");}
  const result=await db.run("DELETE FROM users WHERE id=?",uid);
  if(!result.changes){await db.exec("ROLLBACK");return fail(res,404,"User not found");}
  await db.exec("COMMIT");res.status(204).end();
 }catch(e){await db.exec("ROLLBACK");throw e;}
});
apiRouter.patch("/projects/:id/members/:userId",async(req:Req,res)=>{
 const pid=id(req.params.id),uid=id(req.params.userId),role=req.body?.role;
 if(!Number.isInteger(pid)||!Number.isInteger(uid)||!["Manager","Member"].includes(role))return fail(res,400,"Invalid member role or ID");
 if(!await guard(pid,req,res,true))return;
 const project=await db.get<any>("SELECT owner_id FROM projects WHERE id=?",pid);
 if(uid===project.owner_id)return fail(res,409,"Project owner role cannot be changed");
 if(role==="Manager"&&!await db.get("SELECT id FROM users WHERE id=? AND role IN ('Manager','Administrator')",uid))return fail(res,400,"Only a project manager account can hold the Manager membership role");
 const updated=await db.get("UPDATE project_members SET role=? WHERE project_id=? AND user_id=? RETURNING project_id AS projectId,user_id AS userId,role",[role,pid,uid]);
 if(!updated)return fail(res,404,"Membership not found");res.json(updated);
});
apiRouter.put("/labels/:id",async(req:Req,res)=>{
 const lid=id(req.params.id);if(!Number.isInteger(lid))return fail(res,400,"Invalid label ID");
 const label=await db.get<any>("SELECT project_id FROM labels WHERE id=?",lid);if(!label)return fail(res,404,"Label not found");
 if(!await guard(label.project_id,req,res,true))return;
 const b=req.body||{};if(typeof b.name!=="string"||!b.name.trim()||!/^#[0-9a-fA-F]{6}$/.test(b.colour||""))return fail(res,400,"Invalid label data");
 try{res.json(await db.get("UPDATE labels SET name=?,colour=? WHERE id=? RETURNING *",[b.name.trim(),b.colour,lid]));}catch(e:any){if(isUniqueError(e))return fail(res,409,"Label name already exists");throw e;}
});

apiRouter.use((err:any,_req:Request,res:Response,_next:NextFunction)=>{console.error(err);res.status(500).json({error:"Internal server error"});});
