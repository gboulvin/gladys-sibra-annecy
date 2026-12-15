import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { getDepartures, getTimetable, resetTimetable, storage } from '../src/timetable.js';
import { normalizeConfig } from '../src/config.js';
import { at } from './fixture.js';
import { useFakeTimetable } from './helpers.js';

const config = normalizeConfig();

test('the timetable is downloaded once, cached in memory and on disk', async (t) => {
  const { calls, cleanup } = await useFakeTimetable();
  t.after(cleanup);
  await Promise.all([getTimetable(config), getTimetable(config)]);
  await getTimetable(config);
  assert.equal(calls.length, 1, 'concurrent and later calls share one download');
  const onDisk = JSON.parse(await readFile(path.join(storage.dir, 'timetable.json'), 'utf8'));
  assert.equal(onDisk.timetable.query, 'BONLIEU');

  // A restart reads the disk cache instead of downloading again.
  resetTimetable();
  await getTimetable(config);
  assert.equal(calls.length, 1);
});

test('a new stop, or a forced refresh, downloads again', async (t) => {
  const { calls, cleanup } = await useFakeTimetable();
  t.after(cleanup);
  await getTimetable(config);
  await getTimetable(normalizeConfig({ stop_name: 'GARE, QUAI' }));
  assert.equal(calls.length, 2);
  await getTimetable(normalizeConfig({ stop_name: 'GARE, QUAI' }), { force: true });
  assert.equal(calls.length, 3);
});

test('a week-old timetable is downloaded again', async (t) => {
  const { calls, cleanup } = await useFakeTimetable();
  t.after(cleanup);
  t.mock.timers.enable({ apis: ['Date'], now: at('07:00') });
  await getTimetable(config);
  t.mock.timers.tick(8 * 86_400_000);
  await getTimetable(config);
  assert.equal(calls.length, 2);
});

test('an unwritable cache directory does not fail the refresh', async (t) => {
  const { cleanup } = await useFakeTimetable();
  t.after(cleanup);
  // A directory below a regular file can never be created (ENOTDIR).
  const blocker = path.join(storage.dir, 'blocker');
  await writeFile(blocker, '');
  storage.dir = path.join(blocker, 'sibra');
  assert.equal((await getTimetable(config)).stop_name, 'BONLIEU');
});

test('getDepartures returns the stop name and the upcoming departures', async (t) => {
  const { cleanup } = await useFakeTimetable();
  t.after(cleanup);
  const result = await getDepartures(config, { count: 2, now: at('07:55') });
  assert.equal(result.stopName, 'BONLIEU');
  assert.deepEqual(
    result.departures.map((d) => d.time),
    ['08:00', '08:10'],
  );
});
