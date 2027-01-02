import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { User } from './models';
interface LoginResult { token:string; user:User; }
@Injectable({providedIn:'root'})
export class AuthService {
  readonly user=signal<User|null>(null);
  constructor(private http:HttpClient){if(sessionStorage.getItem('kanbanToken'))this.refresh().subscribe({error:()=>this.clear()});}
  login(login:string,password:string):Observable<LoginResult>{return this.http.post<LoginResult>('/api/auth/login',{login,password}).pipe(tap(r=>{sessionStorage.setItem('kanbanToken',r.token);this.user.set(r.user);}));}
  register(data:{name:string;email:string;username:string;password:string}):Observable<User>{return this.http.post<User>('/api/auth/register',data);}
  refresh():Observable<User>{return this.http.get<User>('/api/me').pipe(tap(u=>this.user.set(u)));}
  logout():Observable<void>{return this.http.post<void>('/api/auth/logout',{}).pipe(tap(()=>this.clear()));}
  clear():void{sessionStorage.removeItem('kanbanToken');this.user.set(null);}
}
