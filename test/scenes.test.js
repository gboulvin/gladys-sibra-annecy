import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { DEPARTURE_SOON_TRIGGER, stop } from '../src/devices/stop.js';
import { normalizeConfig } from '../src/config.js';
import { at } from './fixture.js';
import { useFakeTimetable } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig();

const declarationOf = (list, key) => manifest[list].find((entry) => entry.key === key);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

function assertDeclaredOutputs(key, outputs) {
  const declared = keysOf(declarationOf('scene_actions', key).outputs);
  assert.deepEqual(Object.keys(outputs).sort(), [...declared].sort());
}

test('departure_soon data only carries keys the trigger declares, as primitives', async (t) => {
  const { cleanup } = await useFakeTimetable();
  t.after(cleanup);
  t.mock.timers.enable({ apis: ['Date'], now: at('07:57') });
  const gladys = createFakeGladys();
  await stop.onPoll(gladys, config);
  const [{ key, data }] = gladys.fake.sceneEvents;
  assert.equal(key, DEPARTURE_SOON_TRIGGER);
  const trigger = declarationOf('scene_triggers', key);
  // The core keeps the `fields` keys (filters) and the `variables` keys.
  const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
  for (const [name, value] of Object.entries(data)) {
    assert.ok(declared.includes(name), `data.${name} is not declared, the core would drop it`);
    assert.ok(value === null || typeof value !== 'object');
  }
  // A `"source": "devices"` filter stores a device external_id.
  assert.equal(data.device, stop.deviceExternalId(gladys));
});

test('get_next_departure returns the declared outputs for the next bus', async (t) => {
  const { cleanup } = await useFakeTimetable();
  t.after(cleanup);
  t.mock.timers.enable({ apis: ['Date'], now: at('07:55') });
  const outputs = await SCENE_ACTIONS.get_next_departure(createFakeGladys(), {
    fields: {},
    config,
  });
  assert.deepEqual(outputs, {
    found: true,
    line: '1',
    headsign: 'PARC DES GLAISINS',
    time: '08:00',
    minutes: 5,
  });
  assertDeclaredOutputs('get_next_departure', outputs);
});

test('get_next_departure honours the line field, and reports no match through `found`', async (t) => {
  const { cleanup } = await useFakeTimetable();
  t.after(cleanup);
  t.mock.timers.enable({ apis: ['Date'], now: at('07:55') });
  const gladys = createFakeGladys();
  const line2 = await SCENE_ACTIONS.get_next_departure(gladys, { fields: { line: '2' }, config });
  assert.equal(line2.line, '2');
  // Not a failure: a scene action is never a condition.
  const none = await SCENE_ACTIONS.get_next_departure(gladys, { fields: { line: '99' }, config });
  assert.equal(none.found, false);
  assertDeclaredOutputs('get_next_departure', none);
});

test('refresh_timetable downloads again and returns the stop', async (t) => {
  const { calls, cleanup } = await useFakeTimetable();
  t.after(cleanup);
  const gladys = createFakeGladys();
  await SCENE_ACTIONS.get_next_departure(gladys, { fields: {}, config });
  const outputs = await SCENE_ACTIONS.refresh_timetable(gladys, { fields: {}, config });
  assert.deepEqual(outputs, { stop: 'BONLIEU' });
  assert.equal(calls.length, 2);
  assertDeclaredOutputs('refresh_timetable', outputs);
});
