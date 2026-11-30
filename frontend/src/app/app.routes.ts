import { Routes } from '@angular/router';
import { authGuard } from './auth';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./login').then((m) => m.Login), title: 'Anmelden' },
  {
    path: '',
    canActivate: [authGuard],
    children: [
      { path: '', loadComponent: () => import('./dashboard').then((m) => m.Dashboard), title: 'Übersicht' },
      { path: 'protokoll', loadComponent: () => import('./protokoll').then((m) => m.Protokoll), title: 'Protokoll' },
      { path: 'e/:entity', loadComponent: () => import('./entity-list').then((m) => m.EntityList) },
      { path: 'e/:entity/neu', loadComponent: () => import('./entity-form').then((m) => m.EntityForm) },
      { path: 'e/:entity/:id', loadComponent: () => import('./entity-form').then((m) => m.EntityForm) },
    ],
  },
  { path: '**', redirectTo: '' },
];
