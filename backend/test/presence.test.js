import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as presence from '../src/presence.js';

test('andere Bearbeiter werden gemeldet, der eigene Tab nicht', () => {
  presence.heartbeat('fahrzeug', 1, 'tab-aaaaaaaa', 'fti_max');
  const others = presence.heartbeat('fahrzeug', 1, 'tab-bbbbbbbb', 'fti_tim');
  assert.deepEqual(others.map((o) => [o.user, o.sameUser]), [['fti_max', false]]);
  const own = presence.heartbeat('fahrzeug', 1, 'tab-cccccccc', 'fti_max');
  assert.equal(own.find((o) => o.user === 'fti_max').sameUser, true);
  presence.leave('fahrzeug', 1, 'tab-aaaaaaaa');
  assert.deepEqual(presence.others('fahrzeug', 1, 'tab-cccccccc', 'fti_max').map((o) => o.user), ['fti_tim']);
});

test('letzte Aenderung wird gemerkt', () => {
  assert.equal(presence.lastChange('kunde', 7), null);
  presence.recordChange('kunde', 7, 'fti_tim', 'geändert');
  assert.equal(presence.lastChange('kunde', 7).user, 'fti_tim');
});
