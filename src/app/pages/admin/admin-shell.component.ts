import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

/** Frame for the admin area: a title, three tabs, and the page for the chosen tab. */
@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="container page">
      <div class="page-head">
        <h1>Admin</h1>
        <a class="btn btn-outline btn-small" routerLink="/stays">View the guest site</a>
      </div>
      <nav class="tabs" aria-label="Admin sections">
        <a routerLink="overview" routerLinkActive="active">Overview</a>
        <a routerLink="bookings" routerLinkActive="active">Bookings</a>
        <a routerLink="rooms" routerLinkActive="active">Rooms</a>
      </nav>
      <router-outlet />
    </div>
  `
})
export class AdminShellComponent {}
