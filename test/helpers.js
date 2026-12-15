import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildTimetable, readZip } from '../src/gtfs.js';
import { resetTimetable, storage } from '../src/timetable.js';
import { resetNotified } from '../src/devices/stop.js';
import { gtfsZip } from './fixture.js';

/**
 * Point the timetable service at a temp dir and a fake download (no network).
 * Returns { calls, cleanup }.
 */
export async function useFakeTimetable() {
  const dir = await mkdtemp(path.join(tmpdir(), 'sibra-'));
  const calls = [];
  storage.dir = dir;
  storage.fetch = async (query) => {
    calls.push(query);
    return buildTimetable(readZip(gtfsZip()), query);
  };
  resetTimetable();
  resetNotified();
  return {
    calls,
    cleanup: () => rm(dir, { recursive: true, force: true }),
  };
}
