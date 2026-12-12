import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { AuthService } from './core/auth.service';
import { IconComponent } from './ui/icon.component';
import { LogoComponent } from './ui/logo.component';
import { OverlaysComponent } from './ui/overlays.component';
import { SearchPillComponent } from './ui/search-pill.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, LogoComponent, OverlaysComponent, SearchPillComponent],
  template: `
    <a class="skip-link" href="#main">Skip to content</a>

    @if (showChrome()) {
    <header class="site-header">
      <div class="container nav-row">
        <app-logo tone="ink" />
        <app-search-pill />

        <nav class="nav-links" aria-label="Main">
          <a routerLink="/saved" routerLinkActive="active">Saved</a>
          @if (auth.session()) { <a routerLink="/trips" routerLinkActive="active">My trips</a> }
          @if (auth.isAdmin()) { <a routerLink="/admin" routerLinkActive="active">Admin</a> }
        </nav>

        <div class="nav-actions">
          @if (auth.session(); as s) {
            <div class="user-menu desktop-only">
              <button type="button" class="avatar" (click)="toggleUser($event)" [attr.aria-expanded]="userOpen()" aria-haspopup="menu" aria-label="Account menu">{{ initials() }}</button>
              @if (userOpen()) {
                <div class="menu-panel" role="menu">
                  <div class="who"><strong>{{ s.role === 'ADMIN' ? 'Administrator' : 'Signed in' }}</strong>{{ s.email }}</div>
                  <a routerLink="/trips" role="menuitem"><app-icon name="calendar" style="width:18px;height:18px" />My trips</a>
                  <a routerLink="/saved" role="menuitem"><app-icon name="heart" style="width:18px;height:18px" />Saved stays</a>
                  <a routerLink="/account" role="menuitem"><app-icon name="sliders" style="width:18px;height:18px" />Account and security</a>
                  @if (auth.isAdmin()) {
                    <a routerLink="/admin" role="menuitem"><app-icon name="dashboard" style="width:18px;height:18px" />Admin</a>
                  }
                  <button type="button" role="menuitem" (click)="signOut()"><app-icon name="logout" style="width:18px;height:18px" />Sign out</button>
                </div>
              }
            </div>
          } @else {
            <a routerLink="/login" class="btn btn-quiet desktop-only">Sign in</a>
            <a routerLink="/register" class="btn btn-mint btn-small desktop-only">Create account</a>
          }
          <button type="button" class="menu-toggle" (click)="toggleMenu($event)" [attr.aria-expanded]="menuOpen()" aria-label="Menu">
            <app-icon [name]="menuOpen() ? 'x' : 'menu'" style="width:22px;height:22px" />
          </button>
        </div>
      </div>
    </header>
    }

    @if (menuOpen()) {
      <div class="mobile-menu" (click)="$event.stopPropagation()">
        <a routerLink="/stays">Stays</a>
        <a routerLink="/saved">Saved</a>
        @if (auth.session()) {
          <a routerLink="/trips">My trips</a>
          <a routerLink="/account">Account and security</a>
          @if (auth.isAdmin()) { <a routerLink="/admin">Admin</a> }
          <button type="button" class="item" (click)="signOut()">Sign out</button>
        } @else {
          <a routerLink="/login">Sign in</a>
          <a routerLink="/register" class="btn btn-mint btn-block">Create account</a>
        }
      </div>
    }

    <main id="main">
      <router-outlet />
    </main>

    @if (showChrome()) {
      <footer class="site-footer">
        <div class="container">
          <div class="footer-grid">
            <div>
              <app-logo tone="light" />
              <p>Rooms, suites and private villas by the sea.</p>
            </div>
            <div>
              <h4>Explore</h4>
              <ul>
                <li><a routerLink="/stays">All stays</a></li>
                <li><a routerLink="/stays" [queryParams]="{ type: 'VILLA' }">Villas</a></li>
                <li><a routerLink="/stays" [queryParams]="{ type: 'SUITE' }">Suites</a></li>
              </ul>
            </div>
            <div>
              <h4>Your account</h4>
              <ul>
                <li><a routerLink="/trips">My trips</a></li>
                <li><a routerLink="/saved">Saved stays</a></li>
                <li><a routerLink="/account">Account and security</a></li>
              </ul>
            </div>
          </div>
          <div class="footer-base">&copy; {{ year }} Rysen Stays. All rights reserved.</div>
        </div>
      </footer>
    }

    <app-overlays />
  `
})
export class AppComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly year = new Date().getFullYear();
  protected readonly scrolled = signal(false);
  protected readonly url = signal(this.router.url);
  protected readonly menuOpen = signal(false);
  protected readonly userOpen = signal(false);

  protected readonly onHome = computed(() => this.url().split('?')[0] === '/');
  protected readonly overHero = computed(() => this.onHome() && !this.scrolled() && !this.menuOpen());
  protected readonly showChrome = computed(() => !/^\/(login|register)/.test(this.url()));
  protected readonly initials = computed(() => (this.auth.session()?.email ?? '?').slice(0, 1).toUpperCase());

  constructor() {
    let lastPath = this.router.url.split('?')[0];
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(e => {
      const url = (e as NavigationEnd).urlAfterRedirects;
      this.url.set(url);
      this.menuOpen.set(false);
      this.userOpen.set(false);
      // Only a change of page scrolls to the top. Filter changes just update the query string.
      const path = url.split('?')[0];
      if (path !== lastPath) {
        lastPath = path;
        window.scrollTo({ top: 0 });
      }
    });
  }

  @HostListener('window:scroll')
  onScroll(): void {
    this.scrolled.set(window.scrollY > 24);
  }

  @HostListener('document:click')
  closeMenus(): void {
    this.userOpen.set(false);
    this.menuOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeMenus();
  }

  protected toggleUser(event: Event): void {
    event.stopPropagation();
    this.userOpen.update(v => !v);
  }

  protected toggleMenu(event: Event): void {
    event.stopPropagation();
    this.menuOpen.update(v => !v);
  }

  protected signOut(): void {
    this.auth.logout();
  }
}
