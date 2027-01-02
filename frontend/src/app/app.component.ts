import { Component, signal } from '@angular/core';
import { RouterLink,RouterLinkActive,RouterOutlet } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from './auth.service';
@Component({selector:'app-root',standalone:true,imports:[RouterLink,RouterLinkActive,RouterOutlet,FormsModule],template:`
<div class="shell">
<header class="topbar"><a class="brand" routerLink="/">▦ <b>kanban<span>/board</span></b></a>
@if(auth.user();as u){<nav><a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{exact:true}">Projects</a><a routerLink="/my-tasks" routerLinkActive="active">My tasks</a>@if(u.role==='Administrator'){<a routerLink="/admin" routerLinkActive="active">Users</a>}</nav><div class="account"><span>{{u.name}} · {{u.role}}</span><a routerLink="/profile">Profile</a><button class="quiet" (click)="logout()">Sign out</button></div>}
</header>
@if(!auth.user()){<main class="auth-wrap"><section class="intro"><small>TEAM WORKSPACE</small><h1>Make progress<br><em>visible.</em></h1><p>Bring your team, tasks and priorities together in one calm workspace.</p></section><section class="auth-card"><div class="tabs"><button (click)="registering.set(false)" [class.chosen]="!registering()">Sign in</button><button (click)="registering.set(true)" [class.chosen]="registering()">Register</button></div><h2>{{registering()?'Create account':'Welcome back'}}</h2>@if(registering()){<label>Name<input [(ngModel)]="name"></label><label>Email<input type="email" [(ngModel)]="email"></label><label>Username<input [(ngModel)]="username"></label>}@else{<label>Email or username<input [(ngModel)]="loginName"></label>}<label>Password<input type="password" [(ngModel)]="password"></label><button class="primary full" (click)="submit()">{{registering()?'Create account':'Sign in'}}</button>@if(message()){<p class="error">{{message()}}</p>}</section></main>}@else{<main class="content"><router-outlet/></main>}
<footer>TEAM PROJECT BOARD <span>Make good work happen.</span></footer></div>`})
export class AppComponent{
  registering=signal(false);message=signal('');loginName='';password='';name='';email='';username='';
  constructor(public auth:AuthService){}
  submit():void{this.message.set('');if(this.registering()){this.auth.register({name:this.name,email:this.email,username:this.username,password:this.password}).subscribe({next:()=>{this.registering.set(false);this.loginName=this.email;this.password='';this.message.set('Account created. Please sign in.');},error:e=>this.message.set(e.error?.error??'Registration failed.')});}else this.auth.login(this.loginName,this.password).subscribe({next:()=>this.password='',error:e=>this.message.set(e.error?.error??'Sign in failed.')});}
  logout():void{this.auth.logout().subscribe({error:()=>this.auth.clear()});}
}
