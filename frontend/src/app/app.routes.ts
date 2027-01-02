import { Routes } from '@angular/router';
import { BoardComponent } from './board.component';
import { MyTasksComponent } from './my-tasks.component';
import { ProfileComponent } from './profile.component';
import { AdminComponent } from './admin.component';
export const routes:Routes=[
  {path:'',component:BoardComponent},
  {path:'my-tasks',component:MyTasksComponent},
  {path:'profile',component:ProfileComponent},
  {path:'admin',component:AdminComponent},
  {path:'**',redirectTo:''}
];
