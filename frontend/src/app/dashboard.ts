import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, apiError } from './api';
import { formatDateTime, formatEuro, rentalDays, rentalStatus } from './format';
import { Stats } from './models';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink],
  template: `
    <div class="page-head">
      <h1>Übersicht</h1>
      <a class="btn btn-primary" routerLink="/e/vermietung/neu">+ Neue Vermietung</a>
    </div>
    @if (error()) {
      <div class="alert">{{ error() }}</div>
    }
    @if (stats(); as s) {
      <div class="tiles">
        <a class="tile" routerLink="/e/vermietung"><span class="num">{{ s.aktiv }}</span>laufende Vermietungen</a>
        <a class="tile" routerLink="/e/vermietung"><span class="num">{{ s.geplant }}</span>geplante Vermietungen</a>
        <a class="tile" routerLink="/e/fahrzeug"><span class="num">{{ s.fahrzeuge }}</span>Fahrzeuge</a>
        <a class="tile" routerLink="/e/fahrzeug"><span class="num">{{ s.werkstatt }}</span>in der Werkstatt</a>
        <a class="tile" routerLink="/e/kunde"><span class="num">{{ s.kunden }}</span>Kunden</a>
      </div>

      <section class="card">
        <h2>Laufende und kommende Vermietungen</h2>
        @if (s.naechste.length) {
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>Status</th><th>Kunde</th><th>Fahrzeug</th><th>Von</th><th>Bis</th><th class="num">Preis</th></tr>
              </thead>
              <tbody>
                @for (v of s.naechste; track v.id) {
                  <tr class="clickable" [routerLink]="['/e/vermietung', v.id]">
                    <td><span class="badge" [class]="'badge badge-' + status(v)">{{ status(v) }}</span></td>
                    <td>{{ v.kunde }}</td>
                    <td>{{ v.fahrzeug }}</td>
                    <td>{{ dt(v.von) }}</td>
                    <td>{{ dt(v.bis) }}</td>
                    <td class="num">{{ euro(days(v) * v.tagespreis) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="muted">Keine laufenden oder kommenden Vermietungen.</p>
        }
      </section>
    } @else if (!error()) {
      <p class="muted">Lade …</p>
    }
  `,
})
export class Dashboard {
  private api = inject(Api);
  protected stats = signal<Stats | null>(null);
  protected error = signal('');
  protected dt = formatDateTime;
  protected euro = formatEuro;
  protected status = (v: { von: string; bis: string }) => rentalStatus(v.von, v.bis);
  protected days = (v: { von: string; bis: string }) => rentalDays(v.von, v.bis);

  constructor() {
    this.api.stats().then((s) => this.stats.set(s), (err) => this.error.set(apiError(err).message));
  }
}
