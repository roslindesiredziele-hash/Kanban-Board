import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ActivityItem, Label, Member, Project, Task, TaskPage, User } from './models';
@Injectable({providedIn:'root'})
export class ApiService {
  constructor(private http:HttpClient){}
  projects():Observable<Project[]>{return this.http.get<Project[]>('/api/projects');}
  projectCreate(data:any):Observable<Project>{return this.http.post<Project>('/api/projects',data);}
  projectUpdate(id:number,data:any):Observable<Project>{return this.http.put<Project>('/api/projects/'+id,data);}
  projectArchive(id:number):Observable<Project>{return this.http.post<Project>('/api/projects/'+id+'/archive',{});}
  projectDelete(id:number):Observable<void>{return this.http.delete<void>('/api/projects/'+id);}
  members(id:number):Observable<Member[]>{return this.http.get<Member[]>('/api/projects/'+id+'/members');}
  directory():Observable<User[]>{return this.http.get<User[]>('/api/users/directory');}
  memberAdd(pid:number,uid:number):Observable<Member>{return this.http.post<Member>('/api/projects/'+pid+'/members',{userId:uid});}
  memberRole(pid:number,uid:number,role:string):Observable<Member>{return this.http.patch<Member>('/api/projects/'+pid+'/members/'+uid,{role});}
  memberDelete(pid:number,uid:number):Observable<void>{return this.http.delete<void>('/api/projects/'+pid+'/members/'+uid);}
  labels(id:number):Observable<Label[]>{return this.http.get<Label[]>('/api/projects/'+id+'/labels');}
  labelCreate(pid:number,name:string,colour:string):Observable<Label>{return this.http.post<Label>('/api/projects/'+pid+'/labels',{name,colour});}
  labelUpdate(id:number,name:string,colour:string):Observable<Label>{return this.http.put<Label>('/api/labels/'+id,{name,colour});}
  labelDelete(id:number):Observable<void>{return this.http.delete<void>('/api/labels/'+id);}
  tasks(pid:number,filters:any):Observable<TaskPage>{let p=new HttpParams();Object.keys(filters).forEach(k=>{if(filters[k]!==''&&filters[k]!=null)p=p.set(k,String(filters[k]));});return this.http.get<TaskPage>('/api/projects/'+pid+'/tasks',{params:p});}
  taskCreate(pid:number,data:any):Observable<Task>{return this.http.post<Task>('/api/projects/'+pid+'/tasks',data);}
  task(id:number):Observable<Task>{return this.http.get<Task>('/api/tasks/'+id);}
  taskUpdate(id:number,data:any):Observable<Task>{return this.http.put<Task>('/api/tasks/'+id,data);}
  taskDelete(id:number):Observable<void>{return this.http.delete<void>('/api/tasks/'+id);}
  comment(id:number,text:string):Observable<unknown>{return this.http.post('/api/tasks/'+id+'/comments',{text});}
  myTasks():Observable<Task[]>{return this.http.get<Task[]>('/api/my-tasks');}
  activity(id:number):Observable<ActivityItem[]>{return this.http.get<ActivityItem[]>('/api/projects/'+id+'/activity');}
  profile(data:any):Observable<User>{return this.http.patch<User>('/api/me',data);}
  password(currentPassword:string,newPassword:string):Observable<unknown>{return this.http.put('/api/me/password',{currentPassword,newPassword});}
  users():Observable<User[]>{return this.http.get<User[]>('/api/users');}
  userRole(id:number,role:string):Observable<User>{return this.http.patch<User>('/api/users/'+id+'/role',{role});}
  userDelete(id:number):Observable<void>{return this.http.delete<void>('/api/users/'+id);}
}
