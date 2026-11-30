import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, apiError } from './api';
import { formatDateTime } from './format';
import { ProtokollRow } from './models';

@Component({
  selector: 'app-protokoll',
  imports: [FormsModule],
  template: `
    <div class="page-head">
      <h1>Protokoll</h1>
      <span class="muted">Wird von der Datenbank per Trigger geschrieben, nur lesbar.</span>
    </div>
    <div class="toolbar">
      <input type="search" placeholder="Suchen (Tabelle, Art, Benutzer) …" [ngModel]="search()" (ngModelChange)="search.set($event)" />
      <select [ngModel]="limit()" (ngModelChange)="limit.set(+$event); load()">
        <option [ngValue]="100">letzte 100</option>
        <option [ngValue]="500">letzte 500</option>
        <option [ngValue]="5000">letzte 5000</option>
      </select>
    </div>
    @if (error()) {
      <div class="alert">{{ error() }}</div>
    }
    <div class="card table-wrap">
      <table>
        <thead><tr><th>Nr.</th><th>Zeitpunkt</th><th>Tabelle</th><th>Art</th><th>SQL-Benutzer</th></tr></thead>
        <tbody>
          @for (r of filtered(); track r.id) {
            <tr>
              <td>{{ r.id }}</td>
              <td>{{ dt(r.zeitpunkt) }}</td>
              <td>{{ r.tabelle }}</td>
              <td><span class="badge" [class]="'badge badge-' + r.art.toLowerCase()">{{ r.art }}</span></td>
              <td>{{ r.sql_user }}</td>
            </tr>
          } @empty {
            <tr><td colspan="5" class="muted">Keine Einträge.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class Protokoll {
  private api = inject(Api);
  protected rows = signal<ProtokollRow[]>([]);
  protected search = signal('');
  protected limit = signal(500);
  protected error = signal('');
  protected dt = formatDateTime;
  protected filtered = computed(() => {
    const s = this.search().toLowerCase().trim();
    return s ? this.rows().filter((r) => `${r.tabelle} ${r.art} ${r.sql_user}`.toLowerCase().includes(s)) : this.rows();
  });

  constructor() {
    this.load();
  }

  load() {
    this.api.protokoll(this.limit()).then((r) => this.rows.set(r), (err) => this.error.set(apiError(err).message));
  }
}
