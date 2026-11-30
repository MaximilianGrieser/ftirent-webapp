import { HttpClient, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, firstValueFrom, throwError } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class Auth {
  private http = inject(HttpClient);
  /** Angemeldeter Datenbank-Benutzer, null = nicht angemeldet, undefined = noch nicht geprueft */
  readonly user = signal<string | null | undefined>(undefined);

  async check(): Promise<boolean> {
    if (this.user() === undefined) {
      try {
        const res = await firstValueFrom(this.http.get<{ user: string }>('/api/auth/me'));
        this.user.set(res.user);
      } catch {
        this.user.set(null);
      }
    }
    return !!this.user();
  }

  async login(username: string, password: string) {
    const res = await firstValueFrom(this.http.post<{ user: string }>('/api/auth/login', { username, password }));
    this.user.set(res.user);
  }

  async logout() {
    await firstValueFrom(this.http.post('/api/auth/logout', {})).catch(() => {});
    this.user.set(null);
  }
}

export const authGuard: CanActivateFn = async () => {
  // inject() nur vor dem ersten await (Injection-Kontext)
  const auth = inject(Auth);
  const router = inject(Router);
  return (await auth.check()) || router.createUrlTree(['/login']);
};

/** Abgelaufene Sitzung (401) fuehrt zurueck zur Anmeldung */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(Auth);
  const router = inject(Router);
  return next(req).pipe(
    catchError((err) => {
      if (err?.status === 401 && !req.url.startsWith('/api/auth/')) {
        auth.user.set(null);
        router.navigate(['/login']);
      }
      return throwError(() => err);
    }),
  );
};
