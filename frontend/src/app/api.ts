import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { EntityMeta, Option, ProtokollRow, Row, Stats } from './models';

export type DeletedFilter = '0' | '1' | 'all';

@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);
  private metaPromise?: Promise<EntityMeta[]>;

  meta(): Promise<EntityMeta[]> {
    this.metaPromise ??= firstValueFrom(this.http.get<EntityMeta[]>('/api/meta')).catch((err) => {
      this.metaPromise = undefined;
      throw err;
    });
    return this.metaPromise;
  }

  async entity(name: string): Promise<EntityMeta | undefined> {
    return (await this.meta()).find((e) => e.name === name);
  }

  list(entity: string, deleted: DeletedFilter = '0') {
    return firstValueFrom(this.http.get<Row[]>(`/api/e/${entity}`, { params: { deleted } }));
  }
  options(entity: string) {
    return firstValueFrom(this.http.get<Option[]>(`/api/e/${entity}/options`));
  }
  get(entity: string, id: number) {
    return firstValueFrom(this.http.get<Row>(`/api/e/${entity}/${id}`));
  }
  create(entity: string, body: Record<string, unknown>) {
    return firstValueFrom(this.http.post<Row>(`/api/e/${entity}`, body));
  }
  update(entity: string, id: number, body: Record<string, unknown>) {
    return firstValueFrom(this.http.put<Row>(`/api/e/${entity}/${id}`, body));
  }
  remove(entity: string, id: number, version: string) {
    return firstValueFrom(this.http.delete<void>(`/api/e/${entity}/${id}`, { params: { version } }));
  }
  restore(entity: string, id: number, version: string) {
    return firstValueFrom(this.http.post<Row>(`/api/e/${entity}/${id}/restore`, { _version: version }));
  }
  stats() {
    return firstValueFrom(this.http.get<Stats>('/api/stats'));
  }
  protokoll(limit = 500) {
    return firstValueFrom(this.http.get<ProtokollRow[]>('/api/protokoll', { params: { limit } }));
  }
}

/** Fehlermeldung und Feldfehler aus einer API-Antwort */
export interface ApiError {
  message: string;
  errors: Record<string, string>;
  /** true: Datensatz wurde seit dem Laden geaendert (HTTP 409 Kollision) */
  conflict: boolean;
}

export function apiError(err: unknown): ApiError {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as { message?: string; errors?: Record<string, string>; conflict?: boolean } | null;
    if (err.status === 0) return { message: 'Server nicht erreichbar.', errors: {}, conflict: false };
    return { message: body?.message ?? `Fehler ${err.status}`, errors: body?.errors ?? {}, conflict: !!body?.conflict };
  }
  return { message: 'Unbekannter Fehler.', errors: {}, conflict: false };
}
