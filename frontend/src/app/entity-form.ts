import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, apiError } from './api';
import { formatEuro, rentalDays, toDateTimeLocal } from './format';
import { EntityMeta, Field, Option, Row } from './models';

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
      </div>
      @if (conflict()) {
        <div class="alert conflict">
          <strong>Speichern nicht möglich: Kollision.</strong>
          {{ error() }}
          <div class="form-actions">
            <button class="btn btn-primary btn-small" type="button" (click)="reload()">Neu laden (eigene Eingaben verwerfen)</button>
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
          <button class="btn btn-primary" type="submit" [disabled]="busy() || conflict() || !!row()?.deleted">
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
  protected row = signal<Row | null>(null);
  protected options = signal<Record<string, Option[]>>({});
  protected form = new FormGroup<Record<string, FormControl>>({});
  protected error = signal('');
  protected fieldErrors = signal<Record<string, string>>({});
  protected busy = signal(false);
  /** Datensatz wurde seit dem Oeffnen geaendert: Speichern gesperrt bis zum Neuladen */
  protected conflict = signal(false);
  protected priceHint = signal('');
  private prices = new Map<number, number>();

  constructor() {
    effect(() => {
      const name = this.entity();
      const id = this.id();
      untracked(() => this.load(name, id ? Number(id) : null));
    });
  }

  /** Auswahl fuer Fremdschluessel: nicht geloeschte Eintraege plus der aktuell gesetzte */
  protected choices(f: Field): Option[] {
    const current = this.row()?.[f.name];
    return (this.options()[f.name] ?? []).filter((o) => !o.deleted || o.id === current);
  }

  protected reload() {
    const id = this.id();
    this.load(this.entity(), id ? Number(id) : null);
  }

  private async load(name: string, id: number | null) {
    this.error.set('');
    this.conflict.set(false);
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
        let v: unknown = row ? row[f.name] : null;
        if (f.type === 'bool') v = !!v;
        else if (f.type === 'datetime') v = toDateTimeLocal(v);
        controls[f.name] = new FormControl(v ?? (f.type === 'ref' ? null : ''), f.required ? Validators.required : []);
      }
      this.form = new FormGroup(controls);
      this.options.set(options);
      this.row.set(row);
      this.meta.set(m);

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

  private updatePrice() {
    const { von, bis, fahrzeug_id } = this.form.getRawValue() as Record<string, string | number | null>;
    const preis = this.prices.get(Number(fahrzeug_id));
    if (!von || !bis || preis === undefined || String(bis) <= String(von)) return this.priceHint.set('');
    const tage = rentalDays(String(von), String(bis));
    this.priceHint.set(`${tage} Tag${tage === 1 ? '' : 'e'} × ${formatEuro(preis)} = ${formatEuro(tage * preis)}`);
  }

  async save() {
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
      this.router.navigate(['/e', m.name]);
    } catch (err) {
      const e = apiError(err);
      this.conflict.set(e.conflict);
      this.error.set(e.message);
      this.fieldErrors.set(e.errors);
    } finally {
      this.busy.set(false);
    }
  }
}
