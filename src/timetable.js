// -----------------------------------------------------------------------------
// Timetable service shared by the device, the scene actions and the widget.
//
// Holds the reduced timetable of the configured stop in memory and on disk
// (/data is the only writable volume of the container), and refreshes it from
// the GTFS archive when the stop changes or the data is a week old.
// -----------------------------------------------------------------------------

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createLogger } from '@gladysassistant/integration-sdk';
import { fetchTimetable, nextDepartures } from './gtfs.js';

const logger = createLogger({ name: 'timetable' });

const MAX_AGE_MS = 7 * 86_400_000;

// Overridable for the tests.
export const storage = { dir: process.env.DATA_DIR ?? '/data', fetch: fetchTimetable };

let current = null; // { timetable, fetchedAt }
let pending = null;

const cacheFile = () => path.join(storage.dir, 'timetable.json');

/** Forget the in-memory timetable (tests). */
export function resetTimetable() {
  current = null;
  pending = null;
}

async function readCache() {
  try {
    return JSON.parse(await readFile(cacheFile(), 'utf8'));
  } catch {
    return null;
  }
}

async function writeCache(entry) {
  try {
    await mkdir(storage.dir, { recursive: true });
    await writeFile(cacheFile(), JSON.stringify(entry));
  } catch (err) {
    // The cache is an optimisation: never fail a refresh for it.
    logger.warn(`Cannot write the timetable cache: ${err.message}`);
  }
}

const isFresh = (entry, config) =>
  entry?.timetable?.query === config.stop_name && Date.now() - entry.fetchedAt < MAX_AGE_MS;

/**
 * The timetable of the configured stop: memory, then disk, then download.
 * @param {{ stop_name: string }} config
 * @param {{ force?: boolean }} [options] force a new download
 */
export async function getTimetable(config, { force = false } = {}) {
  if (!force && isFresh(current, config)) {
    return current.timetable;
  }
  if (pending) {
    await pending.catch(() => {});
    if (isFresh(current, config)) {
      return current.timetable;
    }
  }
  pending = (async () => {
    if (!force) {
      const cached = await readCache();
      if (isFresh(cached, config)) {
        current = cached;
        return;
      }
    }
    logger.info(`Downloading the Sibra timetable for "${config.stop_name}"...`);
    const timetable = await storage.fetch({ stop_name: config.stop_name });
    current = { timetable, fetchedAt: Date.now() };
    await writeCache(current);
  })();
  try {
    await pending;
  } finally {
    pending = null;
  }
  return current.timetable;
}

/**
 * Upcoming departures of the configured stop.
 * @returns {Promise<{ stopName: string, departures: object[] }>}
 */
export async function getDepartures(config, { count = 5, line = config.line, now } = {}) {
  const timetable = await getTimetable(config);
  return {
    stopName: timetable.stop_name,
    departures: nextDepartures(timetable, { count, line, now }),
  };
}
