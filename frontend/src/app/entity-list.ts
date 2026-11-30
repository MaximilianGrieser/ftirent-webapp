import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, DeletedFilter, apiError } from './api';
import { formatDate, formatDateTime, formatEuro, rentalDays, rentalStatus } from './format';
import { EntityMeta, Field, Row } from './models';

interface Column {
  key: string;
  label: string;
  num?: boolean;
  value: (r: Row) => string | number;
  /** Wert zum Sortieren (Zahl oder ISO-Datum), sonst der Anzeigetext */
  sortValue?: (r: Row) => string | number;
  badge?: boolean;
}

@Component({
  selector: 'app-entity-list',
  imports: [FormsModule, RouterLink],
  template: `
    @if (meta(); as m) {
      <div class="page-head">
        <h1>{{ m.plural }}</h1>
        @if (deleted() === '0') {
          <a class="btn btn-primary" [routerLink]="['/e', m.name, 'neu']">+ {{ m.label }} anlegen</a>
        }
      </div>
      <div class="toolbar">
        <input type="search" placeholder="Suchen …" [ngModel]="search()" (ngModelChange)="search.set($event)" />
        <div class="segmented">
          <button [class.on]="deleted() === '0'" (click)="setDeleted('0')">Aktiv</button>
          <button [class.on]="deleted() === '1'" (click)="setDeleted('1')">Gelöscht</button>
        </div>
        <span class="muted">{{ filtered().length }} Einträge</span>
      </div>
      @if (notice()) {
        <div class="alert info">{{ notice() }}</div>
      }
      @if (error()) {
        <div class="alert">{{ error() }}</div>
      }
      <div class="card table-wrap">
        <table>
          <thead>
            <tr>
              @for (c of columns(); track c.key) {
                <th [class.num]="c.num" class="sortable" (click)="sortBy(c.key)">
                  {{ c.label }}
                  @if (sort().key === c.key) {
                    <span class="sort">{{ sort().dir === 1 ? '▲' : '▼' }}</span>
                  }
                </th>
              }
              <th class="actions"></th>
            </tr>
          </thead>
          <tbody>
            @for (r of filtered(); track r.id) {
              <tr>
                @for (c of columns(); track c.key) {
                  <td [class.num]="c.num">
                    @if (c.badge) {
                      <span [class]="'badge badge-' + c.value(r)">{{ c.value(r) }}</span>
                    } @else {
                      {{ c.value(r) }}
                    }
                  </td>
                }
                <td class="actions">
                  @if (r.deleted) {
                    <button class="btn btn-small" (click)="restore(r)">Wiederherstellen</button>
                  } @else {
                    <a class="btn btn-small" [routerLink]="['/e', m.name, r.id]">Bearbeiten</a>
                    @if (confirmId() === r.id) {
                      <button class="btn btn-small btn-danger" (click)="remove(r)">Wirklich löschen?</button>
                      <button class="btn btn-small btn-ghost" (click)="confirmId.set(null)">Nein</button>
                    } @else {
                      <button class="btn btn-small btn-ghost" (click)="confirmId.set(r.id)">Löschen</button>
                    }
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td [attr.colspan]="columns().length + 1" class="muted">{{ loading() ? 'Lade …' : 'Keine Einträge.' }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else if (error()) {
      <div class="alert">{{ error() }}</div>
    }
  `,
})
export class EntityList {
  private api = inject(Api);
  private router = inject(Router);

  readonly entity = input.required<string>();

  protected meta = signal<EntityMeta | null>(null);
  protected rows = signal<Row[]>([]);
  /** Anzeigetexte fuer Fremdschluessel: Feldname -> id -> Text */
  protected labels = signal<Record<string, Map<number, string>>>({});
  /** Tagespreise der Fahrzeuge (fuer den Preis einer Vermietung) */
  private prices = signal(new Map<number, number>());
  protected deleted = signal<DeletedFilter>('0');
  protected search = signal('');
  protected sort = signal<{ key: string; dir: 1 | -1 }>({ key: '', dir: 1 });
  protected confirmId = signal<number | null>(null);
  protected error = signal('');
  /** Hinweis aus dem Formular, z. B. nach automatischem Zusammenfuehren */
  protected notice = signal<string>((history.state as { notice?: string } | null)?.notice ?? '');
  protected loading = signal(false);

  protected columns = computed<Column[]>(() => {
    const m = this.meta();
    if (!m) return [];
    const labels = this.labels();
    const cols: Column[] = m.fields.map((f) => ({
      key: f.name,
      label: f.label,
      num: f.type === 'decimal',
      value: (r: Row) => this.display(f, r[f.name], labels),
      sortValue: ['date', 'datetime', 'decimal'].includes(f.type) ? (r: Row) => r[f.name] ?? '' : undefined,
    }));
    cols.unshift({ key: 'id', label: 'Nr.', value: (r) => r.id });
    if (m.name === 'vermietung') {
      const prices = this.prices();
      const price = (r: Row) =>
        rentalDays(String(r['von']), String(r['bis'])) * (prices.get(Number(r['fahrzeug_id'])) ?? NaN);
      cols.push(
        { key: '_status', label: 'Status', badge: true, value: (r) => rentalStatus(String(r['von']), String(r['bis'])) },
        {
          key: '_preis',
          label: 'Preis',
          num: true,
          value: (r) => formatEuro(price(r)),
          sortValue: price,
        },
      );
    }
    return cols;
  });

  protected filtered = computed(() => {
    const cols = this.columns();
    const s = this.search().toLowerCase().trim();
    let rows = this.rows();
    if (s) rows = rows.filter((r) => cols.some((c) => String(c.value(r)).toLowerCase().includes(s)));
    const { key, dir } = this.sort();
    const col = cols.find((c) => c.key === key);
    if (col) {
      const val = col.sortValue ?? col.value;
      rows = [...rows].sort((a, b) => {
        const x = val(a);
        const y = val(b);
        const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'de', { numeric: true });
        return cmp * dir;
      });
    }
    return rows;
  });

  constructor() {
    effect(() => {
      const name = this.entity();
      untracked(() => {
        this.search.set('');
        this.deleted.set('0');
        this.sort.set({ key: '', dir: 1 });
        this.load(name);
      });
    });
  }

  private async load(name: string) {
    this.error.set('');
    this.loading.set(true);
    this.rows.set([]);
    try {
      const m = await this.api.entity(name);
      if (!m) {
        this.router.navigate(['/']);
        return;
      }
      this.meta.set(m);
      const refs = m.fields.filter((f) => f.type === 'ref');
      const [rows, ...opts] = await Promise.all([
        this.api.list(name, this.deleted()),
        ...refs.map((f) => this.api.options(f.ref!)),
      ]);
      const labels: Record<string, Map<number, string>> = {};
      refs.forEach((f, i) => (labels[f.name] = new Map(opts[i].map((o) => [o.id, o.label]))));
      this.labels.set(labels);
      this.rows.set(rows);
      if (name === 'vermietung') {
        const cars = await this.api.list('fahrzeug', 'all');
        this.prices.set(new Map(cars.map((c) => [c.id, Number(c['tagespreis'])])));
      }
    } catch (err) {
      this.error.set(apiError(err).message);
    } finally {
      this.loading.set(false);
    }
  }

  private display(f: Field, v: unknown, labels: Record<string, Map<number, string>>): string {
    if (v === null || v === undefined) return '';
    switch (f.type) {
      case 'ref':
        return labels[f.name]?.get(Number(v)) ?? `#${v}`;
      case 'date':
        return formatDate(v);
      case 'datetime':
        return formatDateTime(v);
      case 'decimal':
        return formatEuro(v);
      case 'bool':
        return v ? 'ja' : 'nein';
      default:
        return String(v);
    }
  }

  setDeleted(d: DeletedFilter) {
    this.deleted.set(d);
    this.load(this.entity());
  }

  sortBy(key: string) {
    const s = this.sort();
    this.sort.set({ key, dir: s.key === key && s.dir === 1 ? -1 : 1 });
  }

  async remove(r: Row) {
    this.confirmId.set(null);
    try {
      await this.api.remove(this.entity(), r.id, r._version);
      this.rows.update((rows) => rows.filter((x) => x.id !== r.id));
    } catch (err) {
      this.handleError(err);
    }
  }

  async restore(r: Row) {
    try {
      await this.api.restore(this.entity(), r.id, r._version);
      this.rows.update((rows) => rows.filter((x) => x.id !== r.id));
    } catch (err) {
      this.handleError(err);
    }
  }

  /** Bei einer Kollision ist die Liste veraltet: Meldung zeigen und neu laden */
  private async handleError(err: unknown) {
    const e = apiError(err);
    if (e.conflict) {
      await this.load(this.entity());
      this.error.set('Der Datensatz wurde inzwischen geändert. Die Liste wurde neu geladen, bitte erneut versuchen.');
    } else {
      this.error.set(e.message);
    }
  }
}
