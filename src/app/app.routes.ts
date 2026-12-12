import { Routes } from '@angular/router';

import { adminGuard, authGuard } from './core/auth.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Rysen Stays | Rooms, suites and villas by the sea',
    loadComponent: () => import('./pages/home.component').then(m => m.HomeComponent)
  },
  {
    path: 'stays',
    title: 'Stays | Rysen Stays',
    loadComponent: () => import('./pages/stays.component').then(m => m.StaysComponent)
  },
  {
    path: 'stays/:id',
    title: 'Your stay | Rysen Stays',
    loadComponent: () => import('./pages/stay-detail.component').then(m => m.StayDetailComponent)
  },
  {
    path: 'pay/:bookingId',
    title: 'Checkout | Rysen Stays',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/checkout.component').then(m => m.CheckoutComponent)
  },
  {
    path: 'trips',
    title: 'My trips | Rysen Stays',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/trips.component').then(m => m.TripsComponent)
  },
  {
    path: 'saved',
    title: 'Saved stays | Rysen Stays',
    loadComponent: () => import('./pages/saved.component').then(m => m.SavedComponent)
  },
  {
    path: 'account',
    title: 'Account and security | Rysen Stays',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/account.component').then(m => m.AccountComponent)
  },
  {
    path: 'admin',
    title: 'Admin | Rysen Stays',
    canActivate: [adminGuard],
    loadComponent: () => import('./pages/admin/admin-shell.component').then(m => m.AdminShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
      {
        path: 'overview',
        loadComponent: () => import('./pages/admin/admin-overview.component').then(m => m.AdminOverviewComponent)
      },
      {
        path: 'bookings',
        loadComponent: () => import('./pages/admin/admin-bookings.component').then(m => m.AdminBookingsComponent)
      },
      {
        path: 'rooms',
        loadComponent: () => import('./pages/admin/admin-rooms.component').then(m => m.AdminRoomsComponent)
      }
    ]
  },
  {
    path: 'login',
    title: 'Sign in | Rysen Stays',
    loadComponent: () => import('./pages/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'register',
    title: 'Create your account | Rysen Stays',
    loadComponent: () => import('./pages/register.component').then(m => m.RegisterComponent)
  },
  // Links from earlier versions of the site keep working.
  { path: 'rooms', pathMatch: 'full', redirectTo: 'stays' },
  { path: 'rooms/:id/book', redirectTo: 'stays/:id' },
  { path: 'bookings', redirectTo: 'trips' },
  { path: 'account/security', redirectTo: 'account' },
  {
    path: '**',
    title: 'Page not found | Rysen Stays',
    loadComponent: () => import('./pages/not-found.component').then(m => m.NotFoundComponent)
  }
];
