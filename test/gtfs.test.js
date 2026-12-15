import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTimetable, findStops, nextDepartures, parseCsv, readZip } from '../src/gtfs.js';
import { GTFS_FILES, at, gtfsZip } from './fixture.js';

const timetable = () => buildTimetable(readZip(gtfsZip()), { stop_name: 'bonlieu' });

test('readZip extracts the deflated files', () => {
  const files = readZip(gtfsZip());
  assert.deepEqual([...files.keys()].sort(), Object.keys(GTFS_FILES).sort());
  assert.match(files.get('routes.txt').toString(), /Ligne 2/);
  assert.throws(() => readZip(Buffer.from('not a zip')), /Not a zip/);
});

test('parseCsv handles quoted commas and filters early', () => {
  const rows = parseCsv(GTFS_FILES['stops.txt'], (row) => row.stop_id === '0:1GAR');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].stop_name, 'GARE, QUAI EST');
});

test('findStops ignores accents and case, prefers exact names, skips stations', () => {
  const stops = parseCsv(GTFS_FILES['stops.txt']);
  assert.deepEqual(
    findStops(stops, ' Bonlieu ').map((s) => s.stop_id),
    ['0:1BON', '0:2BON'],
  );
  assert.deepEqual(
    findStops(stops, 'quai').map((s) => s.stop_id),
    ['0:1GAR'],
  );
  assert.deepEqual(findStops(stops, ''), []);
});

test('buildTimetable keeps the boardable departures of the stop only', () => {
  const t = timetable();
  assert.equal(t.stop_name, 'BONLIEU');
  assert.equal(t.departures.length, 5, 'terminus and other stops are dropped');
  assert.throws(
    () => buildTimetable(readZip(gtfsZip()), { stop_name: 'nowhere' }),
    /No stop matches/,
  );
});

test('nextDepartures lists the upcoming departures in order, with minutes left', () => {
  const list = nextDepartures(timetable(), { now: at('07:55'), count: 3 });
  assert.deepEqual(
    list.map((d) => [d.line, d.time, d.minutes, d.headsign]),
    [
      ['1', '08:00', 5, 'PARC DES GLAISINS'],
      ['2', '08:10', 15, 'POISY'],
      ['1', '08:30', 35, 'PARC DES GLAISINS'],
    ],
  );
  assert.equal(list[0].color, '00A13A');
});

test('nextDepartures filters by line, accent-insensitively', () => {
  const list = nextDepartures(timetable(), { now: at('07:55'), count: 5, line: '2' });
  assert.ok(list.length > 0 && list.every((d) => d.line === '2'));
});

test('the calendar exceptions apply: removed weekday, added Saturday', () => {
  const t = timetable();
  // Wednesday 16th: WEEK is removed, only the post-midnight trip of Tuesday remains.
  const wednesday = nextDepartures(t, { now: at('00:00', '2026-12-16'), count: 2 });
  assert.deepEqual(
    wednesday.map((d) => d.time),
    ['00:30', '08:00'],
  );
  assert.ok(wednesday[1].minutes > 24 * 60, 'Thursday morning, not Wednesday');
  // Saturday 19th: only SPECIAL runs.
  const saturday = nextDepartures(t, { now: at('06:00', '2026-12-19'), count: 1 });
  assert.equal(saturday[0].time, '10:00');
  // Sunday has no service at all: Monday's first bus is still found.
  const sunday = nextDepartures(t, { now: at('12:00', '2026-12-20'), count: 1 });
  assert.equal(sunday[0].time, '08:00');
  assert.ok(sunday[0].minutes > 12 * 60);
});

test('a trip past 24:00 shows up after midnight, as the next calendar day', () => {
  const list = nextDepartures(timetable(), { now: at('23:50'), count: 2 });
  assert.equal(list[0].time, '00:30');
  assert.equal(list[0].minutes, 40);
});

test('a departure of the current minute still counts, a past one does not', () => {
  const now = new Date(at('08:00').getTime() + 30_000);
  const list = nextDepartures(timetable(), { now, count: 1 });
  assert.equal(list[0].time, '08:00');
  assert.equal(list[0].minutes, 0);
  assert.notEqual(nextDepartures(timetable(), { now: at('08:01'), count: 1 })[0].time, '08:00');
});
