import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_BLUEPRINTS,
  buildDiscoveredDevices,
  createPoller,
  findBlueprintByDevice,
} from '../src/devices/index.js';
import { DEPARTURE_SOON_TRIGGER, FEATURE, formatSummary, stop } from '../src/devices/stop.js';
import { normalizeConfig } from '../src/config.js';
import { at } from './fixture.js';
import { useFakeTimetable } from './helpers.js';

const gladys = createFakeGladys();
const config = normalizeConfig();

test('every blueprint exposes the required shape', () => {
  for (const bp of DEVICE_BLUEPRINTS) {
    assert.equal(typeof bp.key, 'string');
    assert.equal(typeof bp.deviceExternalId, 'function');
    assert.equal(typeof bp.buildDevice, 'function');
  }
});

test('Gladys accepts the discovery payload', async () => {
  const fresh = createFakeGladys();
  await fresh.publishDiscoveredDevices(buildDiscoveredDevices(fresh, config));
  assert.equal(fresh.fake.discoveredDevices.length, DEVICE_BLUEPRINTS.length);
});

test('every feature carries the columns Gladys needs to create it', () => {
  for (const device of buildDiscoveredDevices(gladys, config)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min`);
      assert.ok(Number.isFinite(feature.max), `${where}: max`);
      assert.ok(feature.min <= feature.max, `${where}: min <= max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('the device id is a fixed slot: changing the stop renames it but keeps its ids', () => {
  const a = stop.buildDevice(gladys, normalizeConfig({ stop_name: 'BONLIEU' }));
  const b = stop.buildDevice(gladys, normalizeConfig({ stop_name: 'GARE' }));
  assert.notEqual(a.name, b.name);
  assert.equal(a.external_id, b.external_id);
  assert.deepEqual(
    a.features.map((f) => f.external_id),
    b.features.map((f) => f.external_id),
  );
  assert.equal(findBlueprintByDevice(gladys, a), stop);
});

test('the polled device declares a valid poll frequency', () => {
  const device = stop.buildDevice(gladys, config);
  assert.ok(Object.values(DEVICE_POLL_FREQUENCIES).includes(device.poll_frequency));
  assert.equal(device.should_poll, true);
});

test('formatSummary lists the departures, or says there is none', () => {
  assert.equal(formatSummary([]), 'No departure');
  assert.equal(
    formatSummary([{ line: '1', time: '08:00', headsign: 'POISY', minutes: 3 }]),
    '1 08:00 POISY',
  );
});

test('onPoll publishes the minutes and the summary, and fires one event per bus', async (t) => {
  const { cleanup } = await useFakeTimetable();
  t.after(cleanup);
  t.mock.timers.enable({ apis: ['Date'], now: at('07:57') });
  const fresh = createFakeGladys();
  const ids = fresh.externalIds('stop', 'configured-stop');

  await stop.onPoll(fresh, config);
  assert.equal(fresh.fake.lastState(ids.feature(FEATURE.NEXT_MINUTES)), 3);
  assert.match(
    fresh.fake.lastState(ids.feature(FEATURE.SUMMARY)),
    /^1 08:00 PARC DES GLAISINS \| 2 08:10/,
  );
  assert.equal(fresh.fake.sceneEvents.length, 1, 'within the 5 min alert delay');
  const event = fresh.fake.sceneEvents[0];
  assert.equal(event.key, DEPARTURE_SOON_TRIGGER);
  assert.equal(event.data.line, '1');
  assert.equal(event.data.minutes, 3);
  assert.equal(event.data.device, ids.device);

  // Same bus, a minute later: no second event.
  t.mock.timers.setTime(at('07:58').getTime());
  await stop.onPoll(fresh, config);
  assert.equal(fresh.fake.sceneEvents.length, 1);
  assert.equal(fresh.fake.lastState(ids.feature(FEATURE.NEXT_MINUTES)), 2);

  // The next bus (08:10, line 2) is 9 min away at 08:01: still no event; at
  // 08:06 it is within the delay: one more.
  t.mock.timers.setTime(at('08:01').getTime());
  await stop.onPoll(fresh, config);
  assert.equal(fresh.fake.sceneEvents.length, 1);
  t.mock.timers.setTime(at('08:06').getTime());
  await stop.onPoll(fresh, config);
  assert.equal(fresh.fake.sceneEvents.length, 2);
  assert.equal(fresh.fake.sceneEvents[1].data.line, '2');
});

test('onPoll fires nothing when the next bus is beyond the alert delay', async (t) => {
  const { cleanup } = await useFakeTimetable();
  t.after(cleanup);
  t.mock.timers.enable({ apis: ['Date'], now: at('07:00') });
  const fresh = createFakeGladys();
  await stop.onPoll(fresh, config);
  assert.equal(fresh.fake.sceneEvents.length, 0);
});

test('the poller reads a device at the refresh interval of the config', async (t) => {
  const { cleanup } = await useFakeTimetable();
  t.after(cleanup);
  t.mock.timers.enable({ apis: ['Date'], now: at('07:00') });
  const fresh = createFakeGladys();
  const pollDevice = createPoller();
  const device = { external_id: stop.deviceExternalId(fresh) };
  const everyFiveMinutes = normalizeConfig({ poll_frequency: 300 });

  assert.equal(await pollDevice(fresh, device, everyFiveMinutes), true);
  for (let minute = 1; minute < 5; minute += 1) {
    t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
    assert.equal(await pollDevice(fresh, device, everyFiveMinutes), false);
  }
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES - 50);
  assert.equal(await pollDevice(fresh, device, everyFiveMinutes), true);
});

test('the poller retries a failed read at the next poll', async (t) => {
  const { cleanup } = await useFakeTimetable();
  t.after(cleanup);
  t.mock.timers.enable({ apis: ['Date'], now: at('07:00') });
  const { storage } = await import('../src/timetable.js');
  const realFetch = storage.fetch;
  storage.fetch = async () => {
    throw new Error('network down');
  };
  const pollDevice = createPoller();
  const device = { external_id: stop.deviceExternalId(gladys) };
  await assert.rejects(pollDevice(gladys, device, config), /network down/);
  storage.fetch = realFetch;
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(await pollDevice(gladys, device, config), true);
});

test('the test_stop action reports the stop in every language', async (t) => {
  const { cleanup } = await useFakeTimetable();
  t.after(cleanup);
  t.mock.timers.enable({ apis: ['Date'], now: at('07:00') });
  const message = await stop.actions.test_stop(gladys, { config });
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.match(message[lang], /BONLIEU/);
  }
});

test('an unknown stop fails the action with a readable error', async (t) => {
  const { cleanup } = await useFakeTimetable();
  t.after(cleanup);
  await assert.rejects(
    stop.actions.test_stop(gladys, { config: normalizeConfig({ stop_name: 'nowhere' }) }),
    /No stop matches/,
  );
});
