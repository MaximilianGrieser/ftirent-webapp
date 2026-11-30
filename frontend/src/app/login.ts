import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { apiError } from './api';
import { Auth } from './auth';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  template: `
    <div class="login-page">
      <form class="card login-card" (ngSubmit)="submit()">
        <h1 class="brand">FTI<span>rent</span></h1>
        <p class="muted">Anmeldung mit dem Datenbank-Benutzer (z. B. <code>fti_max</code>).</p>
        @if (error()) {
          <div class="alert">{{ error() }}</div>
        }
        <label>
          Benutzername
          <input name="username" [(ngModel)]="username" autocomplete="username" required autofocus />
        </label>
        <label>
          Passwort
          <input name="password" type="password" [(ngModel)]="password" autocomplete="current-password" required />
        </label>
        <button class="btn btn-primary" type="submit" [disabled]="busy() || !username || !password">
          {{ busy() ? 'Anmelden …' : 'Anmelden' }}
        </button>
      </form>
    </div>
  `,
})
export class Login {
  private auth = inject(Auth);
  private router = inject(Router);
  protected username = '';
  protected password = '';
  protected busy = signal(false);
  protected error = signal('');

  async submit() {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.login(this.username.trim(), this.password);
      this.router.navigate(['/']);
    } catch (err) {
      this.error.set(apiError(err).message);
    } finally {
      this.busy.set(false);
    }
  }
}
