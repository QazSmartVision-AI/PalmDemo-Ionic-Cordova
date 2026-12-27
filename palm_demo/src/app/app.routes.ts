import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  { path: 'home', loadComponent: () => import('./pages/home.page').then((m) => m.HomePage) },
  { path: 'enroll', loadComponent: () => import('./pages/enroll.page').then((m) => m.EnrollPage) },
  { path: 'identify', loadComponent: () => import('./pages/identify.page').then((m) => m.IdentifyPage) },
  { path: 'live-enroll', loadComponent: () => import('./pages/live-enroll.page').then((m) => m.LiveEnrollPage) },
  { path: 'live-identify', loadComponent: () => import('./pages/live-identify.page').then((m) => m.LiveIdentifyPage) },
  { path: 'enrolled', loadComponent: () => import('./pages/enrolled.page').then((m) => m.EnrolledPage) },
  { path: 'quickstart', loadComponent: () => import('./pages/quickstart.page').then((m) => m.QuickstartPage) },
];
