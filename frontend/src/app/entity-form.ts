import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, apiError } from './api';
import { Auth } from './auth';
import { formatDate, formatDateTime, formatEuro, rentalDays } from './format';
import { FieldDiff, analyze, toFormValue } from './merge';
import { Editor, EntityMeta, Field, LastChange, Option, Row } from './models';

interface ConflictView {
  diffs: FieldDiff[];
  current: Row;
  lastChange: LastChange | null;
}

@Component({
  selector: 'app-entity-form',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    @if (meta(); as m) {
      <div class="page-head">
        <h1>{{ m.label }} {{ id() ? 'bearbeiten' : 'anlegen' }}</h1>
        @if (row()?.deleted) {
          <span class="badge badge-beendet">gelöscht</span>
        }
        @if (lastChange(); as lc) {
          <span class="muted small">Zuletzt {{ lc.art }} von {{ lc.user }} am {{ when(lc.at) }}</span>
        }
      </div>

      @if (otherEditors().length) {
        <div class="alert warn">
          @for (o of otherEditors(); track $index) {
            <div>
              @if (o.sameUser) {
                Du hast diesen Datensatz zusätzlich in einem anderen Fenster geöffnet (seit {{ time(o.since) }}).
              } @else {
                <strong>{{ o.user }}</strong> bearbeitet diesen Datensatz gerade (seit {{ time(o.since) }}).
              }
            </div>
          }
          <small>Wer zuerst speichert, gewinnt. Bei Überschneidungen kannst du dann Feld für Feld entscheiden.</small>
        </div>
      }

      @if (notice()) {
        <div class="alert info">{{ notice() }}</div>
      }

      @if (conflictView(); as cv) {
        <div class="alert conflict">
          <strong>Kollision: Der Datensatz wurde inzwischen geändert.</strong>
          <div>
            @if (cv.lastChange; as lc) {
              {{ lc.user === me() ? 'Du selbst (in einem anderen Fenster)' : lc.user }} hat ihn am {{ when(lc.at) }} {{ lc.art }}.
            } @else {
              Geändert von einem anderen Benutzer oder in einem anderen Fenster.
            }
            Deine Eingaben sind noch da und wurden nicht gespeichert.
          </div>
          @if (cv.current.deleted) {
            <div>Der Datensatz wurde inzwischen <strong>gelöscht</strong>. Speichern ist nicht mehr möglich.</div>
          } @else {
            <div class="table-wrap conflict-table">
              <table>
                <thead>
                  <tr><th>Feld</th><th>Beim Öffnen</th><th>Deine Eingabe</th><th>Jetzt gespeichert</th><th>Übernehmen</th></tr>
                </thead>
                <tbody>
                  @for (d of changedDiffs(); track d.field.name) {
                    <tr [class.conflict-row]="d.conflict">
                      <td>{{ d.field.label }}</td>
                      <td class="muted">{{ show(d.field, d.original) }}</td>
                      <td [class.changed]="d.mineChanged">{{ show(d.field, d.mine) }}</td>
                      <td [class.changed]="d.theirsChanged">{{ show(d.field, d.theirs) }}</td>
                      <td>
                        @if (d.conflict) {
                          <label class="choice"><input type="radio" [name]="'c_' + d.field.name" [checked]="choice(d) === 'mine'" (change)="choose(d, 'mine')" /> meine</label>
                          <label class="choice"><input type="radio" [name]="'c_' + d.field.name" [checked]="choice(d) === 'theirs'" (change)="choose(d, 'theirs')" /> gespeicherte</label>
                        } @else if (d.mineChanged) {
                          <span class="muted">deine Änderung</span>
                        } @else {
                          <span class="muted">gespeicherte Änderung</span>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
          <div class="form-actions">
            @if (!cv.current.deleted) {
              <button class="btn btn-primary btn-small" type="button" (click)="resolve()" [disabled]="busy()">Zusammenführen und speichern</button>
              <button class="btn btn-small" type="button" (click)="applyToForm()">Ins Formular übernehmen (noch nicht speichern)</button>
            }
            <button class="btn btn-ghost btn-small" type="button" (click)="reload()">Eigene Eingaben verwerfen und neu laden</button>
          </div>
        </div>
      } @else if (error()) {
        <div class="alert">{{ error() }}</div>
      }

      <form class="card form" [formGroup]="form" (ngSubmit)="save()">
        @for (f of m.fields; track f.name) {
          @if (f.type === 'bool') {
            <label class="check">
              <input type="checkbox" [formControlName]="f.name" />
              {{ f.label }}
            </label>
          } @else {
            <label>
              <span>{{ f.label }}@if (f.required) {<span class="req">*</span>}</span>
              @switch (f.type) {
                @case ('ref') {
                  <select [formControlName]="f.name" [class.invalid]="fieldErrors()[f.name]">
                    <option [ngValue]="null">– bitte wählen –</option>
                    @for (o of choices(f); track o.id) {
                      <option [ngValue]="o.id">{{ o.label }}{{ o.deleted ? ' (gelöscht)' : '' }}</option>
                    }
                  </select>
                }
                @case ('date') {
                  <input type="date" [formControlName]="f.name" [class.invalid]="fieldErrors()[f.name]" />
                }
                @case ('datetime') {
                  <input type="datetime-local" [formControlName]="f.name" [class.invalid]="fieldErrors()[f.name]" />
                }
                @case ('decimal') {
                  <input type="number" step="0.01" min="0" [formControlName]="f.name" [class.invalid]="fieldErrors()[f.name]" />
                }
                @default {
                  <input type="text" [formControlName]="f.name" [attr.maxlength]="f.maxLength" [class.invalid]="fieldErrors()[f.name]" />
                }
              }
              @if (fieldErrors()[f.name]) {
                <small class="field-error">{{ fieldErrors()[f.name] }}</small>
              }
            </label>
          }
        }
        @if (m.name === 'vermietung' && priceHint()) {
          <p class="hint">{{ priceHint() }}</p>
        }
        <div class="form-actions">
          <button class="btn btn-primary" type="submit" [disabled]="busy() || !!conflictView() || !!row()?.deleted">
            {{ busy() ? 'Speichern …' : 'Speichern' }}
          </button>
          <a class="btn btn-ghost" [routerLink]="['/e', m.name]">Abbrechen</a>
        </div>
      </form>
    } @else if (error()) {
      <div class="alert">{{ error() }}</div>
    }
  `,
})
export class EntityForm {
  private api = inject(Api);
  private router = inject(Router);

  readonly entity = input.required<string>();
  readonly id = input<string>();

  protected meta = signal<EntityMeta | null>(null);
  /** Stand beim Oeffnen (bzw. nach dem letzten Zusammenfuehren): Grundlage fuer Version und Vergleich */
  protected row = signal<Row | null>(null);
  protected options = signal<Record<string, Option[]>>({});
  protected form = new FormGroup<Record<string, FormControl>>({});
  protected error = signal('');
  protected notice = signal('');
  protected fieldErrors = signal<Record<string, string>>({});
  protected busy = signal(false);
  protected priceHint = signal('');
  protected lastChange = signal<LastChange | null>(null);
  protected otherEditors = signal<Editor[]>([]);
  /** Kollision, die der Benutzer selbst aufloesen muss */
  protected conflictView = signal<ConflictView | null>(null);
  private choices_ = signal<Record<string, 'mine' | 'theirs'>>({});
  protected changedDiffs = computed(() => this.conflictView()?.diffs.filter((d) => d.mineChanged || d.theirsChanged) ?? []);
  protected me = inject(Auth).user;
  private prices = new Map<number, number>();

  /** Kennung dieses Tabs fuer "wer bearbeitet gerade" */
  private readonly clientId = crypto.randomUUID();
  private heartbeat?: ReturnType<typeof setInterval>;
  private editingKey: { entity: string; id: number } | null = null;

  constructor() {
    effect(() => {
      const name = this.entity();
      const id = this.id();
      untracked(() => this.load(name, id ? Number(id) : null));
    });
    const onUnload = () => this.stopEditing();
    window.addEventListener('pagehide', onUnload);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('pagehide', onUnload);
      this.stopEditing();
    });
  }

  /** Auswahl fuer Fremdschluessel: nicht geloeschte Eintraege plus der aktuell gesetzte */
  protected choices(f: Field): Option[] {
    const current = this.row()?.[f.name];
    const cv = this.conflictView()?.current[f.name];
    return (this.options()[f.name] ?? []).filter((o) => !o.deleted || o.id === current || o.id === cv);
  }

  protected reload() {
    const id = this.id();
    this.load(this.entity(), id ? Number(id) : null);
  }

  private async load(name: string, id: number | null) {
    this.error.set('');
    this.notice.set('');
    this.conflictView.set(null);
    this.fieldErrors.set({});
    try {
      const m = await this.api.entity(name);
      if (!m) {
        this.router.navigate(['/']);
        return;
      }
      const refs = m.fields.filter((f) => f.type === 'ref');
      const [row, ...opts] = await Promise.all([
        id ? this.api.get(name, id) : Promise.resolve(null),
        ...refs.map((f) => this.api.options(f.ref!)),
      ]);
      const options: Record<string, Option[]> = {};
      refs.forEach((f, i) => (options[f.name] = opts[i]));

      const controls: Record<string, FormControl> = {};
      for (const f of m.fields) {
        controls[f.name] = new FormControl(toFormValue(f, row ? row[f.name] : null), f.required ? Validators.required : []);
      }
      this.form = new FormGroup(controls);
      this.options.set(options);
      this.row.set(row);
      this.lastChange.set(row?._lastChange ?? null);
      this.meta.set(m);
      this.startEditing(name, id);

      if (name === 'vermietung') {
        const cars = await this.api.list('fahrzeug', 'all');
        this.prices = new Map(cars.map((c) => [c.id, Number(c['tagespreis'])]));
        this.form.valueChanges.subscribe(() => this.updatePrice());
        this.updatePrice();
      }
    } catch (err) {
      this.error.set(apiError(err).message);
    }
  }

  // ------------------------------------------------------------ wer bearbeitet gerade?
  private startEditing(entity: string, id: number | null) {
    if (this.editingKey && (this.editingKey.entity !== entity || this.editingKey.id !== id)) this.stopEditing();
    if (!id) return;
    this.editingKey = { entity, id };
    const beat = () =>
      this.api.editing(entity, id, this.clientId).then(
        (r) => {
          this.otherEditors.set(r.others);
          if (r.lastChange) this.lastChange.set(r.lastChange);
        },
        () => {},
      );
    beat();
    clearInterval(this.heartbeat);
    this.heartbeat = setInterval(beat, 15_000);
  }

  private stopEditing() {
    clearInterval(this.heartbeat);
    if (this.editingKey) this.api.stopEditing(this.editingKey.entity, this.editingKey.id, this.clientId);
    this.editingKey = null;
  }

  private updatePrice() {
    const { von, bis, fahrzeug_id } = this.form.getRawValue() as Record<string, string | number | null>;
    const preis = this.prices.get(Number(fahrzeug_id));
    if (!von || !bis || preis === undefined || String(bis) <= String(von)) return this.priceHint.set('');
    const tage = rentalDays(String(von), String(bis));
    this.priceHint.set(`${tage} Tag${tage === 1 ? '' : 'e'} × ${formatEuro(preis)} = ${formatEuro(tage * preis)}`);
  }

  // ------------------------------------------------------------ Speichern
  async save(autoMerged = false): Promise<void> {
    const m = this.meta();
    if (!m) return;
    if (this.form.invalid) {
      const errs: Record<string, string> = {};
      for (const f of m.fields) if (this.form.controls[f.name]?.invalid) errs[f.name] = `${f.label} ist ein Pflichtfeld.`;
      this.fieldErrors.set(errs);
      this.error.set('Bitte die markierten Felder prüfen.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.fieldErrors.set({});
    try {
      const body = this.form.getRawValue();
      const row = this.row();
      // Version vom Oeffnen mitschicken: Die API lehnt ab, wenn der Datensatz inzwischen geaendert wurde
      if (row) await this.api.update(m.name, row.id, { ...body, _version: row._version });
      else await this.api.create(m.name, body);
      this.stopEditing();
      this.router.navigate(['/e', m.name], {
        state: autoMerged ? { notice: `${m.label} gespeichert. Zwischenzeitliche Änderungen anderer wurden automatisch übernommen.` } : {},
      });
    } catch (err) {
      const e = apiError(err);
      if (e.conflict && e.current) await this.onConflict(m, e.current, e.lastChange ?? null, autoMerged);
      else {
        this.error.set(e.message);
        this.fieldErrors.set(e.errors);
      }
    } finally {
      this.busy.set(false);
    }
  }

  /** Kollision: automatisch zusammenfuehren, wenn moeglich, sonst Vergleich anzeigen */
  private async onConflict(m: EntityMeta, current: Row, lastChange: LastChange | null, alreadyRetried: boolean) {
    const original = this.row() ?? current;
    const result = analyze(m.fields, original, this.form.getRawValue(), current);
    if (lastChange) this.lastChange.set(lastChange);
    if (result.autoMergeable && !alreadyRetried) {
      // Nur Felder geaendert, die man selbst nicht angefasst hat: eigene Aenderungen auf den neuen Stand legen
      this.form.patchValue(result.merged);
      this.row.set(current);
      this.busy.set(false);
      await this.save(true);
      return;
    }
    const choices: Record<string, 'mine' | 'theirs'> = {};
    for (const d of result.diffs) if (d.conflict) choices[d.field.name] = 'mine';
    this.choices_.set(choices);
    this.conflictView.set({ diffs: result.diffs, current, lastChange });
  }

  protected choice(d: FieldDiff) {
    return this.choices_()[d.field.name] ?? 'mine';
  }
  protected choose(d: FieldDiff, c: 'mine' | 'theirs') {
    this.choices_.update((x) => ({ ...x, [d.field.name]: c }));
  }

  /** Auswahl ins Formular schreiben und den aktuellen Stand zur neuen Grundlage machen */
  protected applyToForm() {
    const cv = this.conflictView();
    if (!cv) return;
    const values: Record<string, unknown> = {};
    for (const d of cv.diffs) {
      const useMine = d.conflict ? this.choice(d) === 'mine' : d.mineChanged;
      values[d.field.name] = useMine ? d.mine : toFormValue(d.field, d.theirs);
    }
    this.form.patchValue(values);
    this.row.set(cv.current);
    this.conflictView.set(null);
    this.notice.set('Zusammengeführt. Bitte prüfen und speichern.');
  }

  protected async resolve() {
    this.applyToForm();
    this.notice.set('');
    await this.save();
  }

  // ------------------------------------------------------------ Anzeige
  protected show(f: Field, v: unknown): string {
    if (v === null || v === undefined || v === '') return '–';
    switch (f.type) {
      case 'ref':
        return this.options()[f.name]?.find((o) => o.id === Number(v))?.label ?? `#${v}`;
      case 'bool':
        return v === true || v === 1 || v === '1' ? 'ja' : 'nein';
      case 'date':
        return formatDate(v);
      case 'datetime':
        return formatDateTime(String(v).replace('T', ' '));
      case 'decimal':
        return formatEuro(String(v).replace(',', '.'));
      default:
        return String(v);
    }
  }
  protected when(iso: string) {
    return new Date(iso).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
  }
  protected time(iso: string) {
    return new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  }
}
