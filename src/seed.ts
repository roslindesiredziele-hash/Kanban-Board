import bcrypt from "bcrypt";
import { db } from "./db.ts";

const demoPassword = "DemoPassword2027!";
const existing = await db.get("SELECT id FROM users WHERE email='admin@kanban.demo'");
if (existing) {
  console.log("WAD-18 demo data already exists; no changes made.");
  process.exit(0);
}
const passwordHash = await bcrypt.hash(demoPassword, 12);
const users: {id:number;role:string}[] = [];
const accounts = [
  ["Demo Administrator","admin@kanban.demo","admin","Administrator"],
  ["Project Manager One","manager1@kanban.demo","manager1","Manager"],
  ["Project Manager Two","manager2@kanban.demo","manager2","Manager"],
  ...Array.from({length:6},(_,i)=>[`Team Member ${i+1}`,`member${i+1}@kanban.demo`,`member${i+1}`,"Member"])
] as string[][];
for (const [name,email,username,role] of accounts) {
  const u = await db.get<{id:number}>("INSERT INTO users(name,email,username,passwordHash,role) VALUES(?,?,?,?,?) RETURNING id",
    [name,email,username,passwordHash,role]);
  users.push({id:u!.id,role});
}
const projects = [
  ["Website Redesign","Refresh the public website and improve accessibility.","Active","2026-11-01","2027-03-31",users[1].id],
  ["Mobile App Launch","Prepare the first release of the companion mobile application.","Active","2026-12-01","2027-04-30",users[2].id],
  ["Internal Tools Upgrade","Improve internal workflows and team productivity.","Archived","2026-09-01","2026-12-20",users[1].id]
] as (string|number)[][];
const projectIds:number[]=[];
for(const p of projects){
 const row=await db.get<{id:number}>("INSERT INTO projects(name,description,status,start_date,end_date,owner_id) VALUES(?,?,?,?,?,?) RETURNING id",p);
 projectIds.push(row!.id);
 await db.run("INSERT INTO project_members(project_id,user_id,role) VALUES(?,?,'Owner')",[row!.id,p[5]]);
}
const memberships=[
 [projectIds[0],[users[1].id,users[3].id,users[4].id,users[5].id]],
 [projectIds[1],[users[2].id,users[5].id,users[6].id,users[7].id]],
 [projectIds[2],[users[1].id,users[3].id,users[6].id]]
] as [number,number[]][];
for(const [pid,ids] of memberships)for(const uid of ids)if(!await db.get("SELECT 1 FROM project_members WHERE project_id=? AND user_id=?",[pid,uid]))await db.run("INSERT INTO project_members(project_id,user_id,role) VALUES(?,?,'Member')",[pid,uid]);
const labelNames=[["Frontend","#2563eb"],["Backend","#7c3aed"],["Design","#db2777"],["Testing","#059669"]];
const labels:number[][]=[];
for(const pid of projectIds){const ids:number[]=[];for(const [name,colour] of labelNames){const r=await db.get<{id:number}>("INSERT INTO labels(project_id,name,colour) VALUES(?,?,?) RETURNING id",[pid,name,colour]);ids.push(r!.id);}labels.push(ids);}
const taskTitles=[
 "Review project requirements","Create responsive navigation","Design landing page","Implement authentication screen","Build project overview API",
 "Add task filtering","Write API integration tests","Review accessibility","Prepare release checklist",
 "Set up mobile navigation","Implement profile screen","Connect API client","Create task detail view","Add offline state handling","Test login flow","Fix layout on small screens","Document deployment steps",
 "Audit current workflows","Refactor shared components","Add request validation","Verify database constraints","Prepare maintenance notes","Review archived tasks","Close remaining issues","Publish internal handover"
];
const states=["todo","in progress","review","done"];
let n=0;
for(let projectIndex=0;projectIndex<3;projectIndex++){
 const pid=projectIds[projectIndex];
 const count=projectIndex===0?9:projectIndex===1?8:8;
 for(let j=0;j<count;j++){
  const title=taskTitles[n];
  const status=states[n%4];
  const assignee=projectIndex===0?[users[3],users[4],users[5]][j%3].id:projectIndex===1?[users[5],users[6],users[7]][j%3].id:[users[3],users[6]][j%2].id;
  const due=n%5===0?"2026-12-01":n%5===1?"2027-01-15":"2027-02-10";
  const task=await db.get<{id:number}>("INSERT INTO tasks(project_id,title,description,priority,due_date,assignee_id,status,created_by) VALUES(?,?,?,?,?,?,?,?) RETURNING id",
   [pid,title,"Demo task for demonstrating the WAD-18 Kanban workflow.",["low","medium","high","urgent"][n%4],due,assignee,status,projects[projectIndex][5]]);
  await db.run("INSERT INTO task_labels(task_id,label_id) VALUES(?,?)",[task!.id,labels[projectIndex][n%4]]);
  await db.run("INSERT INTO comments(task_id,user_id,text) VALUES(?,?,?)",[task!.id,assignee,"Demo discussion: please review the latest task update."]);
  n++;
 }
}
console.log("WAD-18 demo data created.");
console.log("Accounts: admin@kanban.demo, manager1@kanban.demo, manager2@kanban.demo, member1@kanban.demo … member6@kanban.demo");
console.log("Shared demo password: " + demoPassword);
