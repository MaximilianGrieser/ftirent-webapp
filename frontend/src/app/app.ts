import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Api } from './api';
import { Auth } from './auth';
import { EntityMeta } from './models';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (auth.user()) {
      <div class="shell" [class.nav-open]="navOpen()">
        <header class="topbar">
          <button class="icon-btn menu" (click)="navOpen.set(!navOpen())" aria-label="Menü">☰</button>
          <a routerLink="/" class="brand">FTI<span>rent</span></a>
          <span class="spacer"></span>
          <span class="user" title="Angemeldet als Datenbank-Benutzer">{{ auth.user() }}</span>
          <button class="btn btn-ghost" (click)="logout()">Abmelden</button>
        </header>
        <nav class="sidebar" (click)="navOpen.set(false)">
          <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Übersicht</a>
          @for (g of groups(); track g.name) {
            <div class="nav-group">{{ g.name }}</div>
            @for (e of g.entities; track e.name) {
              <a [routerLink]="['/e', e.name]" routerLinkActive="active">{{ e.plural }}</a>
            }
          }
          <div class="nav-group">System</div>
          <a routerLink="/protokoll" routerLinkActive="active">Protokoll</a>
        </nav>
        <main class="content"><router-outlet /></main>
      </div>
    } @else {
      <router-outlet />
    }
  `,
})
export class App {
  protected auth = inject(Auth);
  private api = inject(Api);
  private router = inject(Router);
  protected navOpen = signal(false);
  private meta = signal<EntityMeta[]>([]);

  protected groups = computed(() => {
    const groups: { name: string; entities: EntityMeta[] }[] = [];
    for (const e of this.meta()) {
      let g = groups.find((x) => x.name === e.group);
      if (!g) groups.push((g = { name: e.group, entities: [] }));
      g.entities.push(e);
    }
    return groups;
  });

  constructor() {
    // Navigation laden, sobald jemand angemeldet ist
    effect(() => {
      if (this.auth.user()) this.api.meta().then((m) => this.meta.set(m)).catch(() => {});
    });
  }

  async logout() {
    await this.auth.logout();
    this.router.navigate(['/login']);
  }
}
