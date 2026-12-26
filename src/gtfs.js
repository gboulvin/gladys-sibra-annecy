// -----------------------------------------------------------------------------
// Sibra timetable: the network publishes its offer as a GTFS zip on
// data.gouv.fr (open licence, no key, no account). It holds the THEORETICAL
// timetable: there is no real-time feed, so the passages are scheduled ones.
//
// The zip is ~5 MB (32 MB unzipped), so it is read once, reduced to the stop
// the user chose, and the reduction is cached under /data.
//
// No dependency: a minimal zip reader on top of node:zlib and a small CSV
// parser are enough for the files we need.
// -----------------------------------------------------------------------------

import { inflateRawSync } from 'node:zlib';

export const GTFS_URL =
  'https://www.data.gouv.fr/api/1/datasets/r/8b12f6db-9aa7-43dc-a179-013998a1c4c0';
export const TIMEZONE = 'Europe/Paris';

/**
 * Read the entries of a zip archive, through its central directory.
 * @param {Buffer} buffer
 * @returns {Map<string, Buffer>} file name -> content
 */
export function readZip(buffer) {
  // End of central directory record: signature 0x06054b50, within the last 64 KB.
  let eocd = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 22 - 65535); i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) {
    throw new Error('Not a zip archive');
  }
  const count = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  const files = new Map();
  for (let n = 0; n < count; n += 1) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) {
      throw new Error('Corrupt zip directory');
    }
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLength);
    // The local header repeats the name and extra lengths, which may differ.
    const dataStart =
      localOffset +
      30 +
      buffer.readUInt16LE(localOffset + 26) +
      buffer.readUInt16LE(localOffset + 28);
    const data = buffer.subarray(dataStart, dataStart + compressedSize);
    if (method === 0) {
      files.set(name, data);
    } else if (method === 8) {
      files.set(name, inflateRawSync(data));
    } else {
      throw new Error(`Unsupported zip compression ${method} for ${name}`);
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return files;
}

// Split one CSV line, handling quoted fields ("a,b" and "" escapes).
function splitLine(line) {
  const cells = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      cells.push(cell);
      cell = '';
    } else {
      cell += char;
    }
  }
  cells.push(cell);
  return cells;
}

/**
 * Parse a CSV text into rows keyed by the header, lazily filtered.
 * @param {string} text
 * @param {(row: Record<string, string>) => boolean} [keep] drop rows early
 */
export function parseCsv(text, keep = () => true) {
  const lines = text.replace(/^\u{FEFF}/u, '').split(/\r?\n/);
  const header = splitLine(lines[0] ?? '');
  const rows = [];
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i] === '') {
      continue;
    }
    const cells = lines[i].includes('"') ? splitLine(lines[i]) : lines[i].split(',');
    const row = {};
    header.forEach((key, index) => {
      row[key] = cells[index] ?? '';
    });
    if (keep(row)) {
      rows.push(row);
    }
  }
  return rows;
}

const normalize = (text) =>
  String(text)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

/**
 * Stops whose name matches the query: an exact match first, else a "contains".
 * Every platform of a stop shares its name, so one query gives all its stop ids.
 * @param {Record<string, string>[]} stops rows of stops.txt
 */
export function findStops(stops, query) {
  const wanted = normalize(query);
  if (!wanted) {
    return [];
  }
  const boardable = stops.filter((stop) => stop.location_type !== '1');
  const exact = boardable.filter((stop) => normalize(stop.stop_name) === wanted);
  return exact.length > 0
    ? exact
    : boardable.filter((stop) => normalize(stop.stop_name).includes(wanted));
}

/**
 * Reduce a GTFS archive to the timetable of one stop.
 * @param {Map<string, Buffer>} files the unzipped archive
 * @param {{ stop_name: string }} query
 * @returns the compact timetable (JSON-serializable), see `nextDepartures`
 */
export function buildTimetable(files, { stop_name: stopName }) {
  const text = (name) => {
    const file = files.get(name);
    return file ? file.toString('utf8') : '';
  };
  const stops = findStops(parseCsv(text('stops.txt')), stopName);
  if (stops.length === 0) {
    throw new Error(`No stop matches "${stopName}"`);
  }
  const stopIds = new Set(stops.map((stop) => stop.stop_id));
  // The matching names: a "contains" query may reach several stops.
  const names = [...new Set(stops.map((stop) => stop.stop_name))];

  const stopTimes = parseCsv(text('stop_times.txt'), (row) => stopIds.has(row.stop_id));
  const tripIds = new Set(stopTimes.map((row) => row.trip_id));
  const trips = new Map(
    parseCsv(text('trips.txt'), (row) => tripIds.has(row.trip_id)).map((row) => [row.trip_id, row]),
  );
  const routes = new Map(parseCsv(text('routes.txt')).map((row) => [row.route_id, row]));

  const departures = [];
  const serviceIds = new Set();
  for (const row of stopTimes) {
    const trip = trips.get(row.trip_id);
    if (!trip) {
      continue;
    }
    // pickup_type 1 = no boarding here (terminus): not a departure.
    if (row.pickup_type === '1') {
      continue;
    }
    const route = routes.get(trip.route_id) ?? {};
    serviceIds.add(trip.service_id);
    departures.push({
      t: row.departure_time || row.arrival_time,
      s: trip.service_id,
      l: route.route_short_name ?? trip.route_id,
      c: route.route_color ?? '',
      h: trip.trip_headsign ?? '',
    });
  }

  const services = {};
  for (const row of parseCsv(text('calendar.txt'), (r) => serviceIds.has(r.service_id))) {
    services[row.service_id] = {
      days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(
        (day) => row[day] === '1',
      ),
      from: row.start_date,
      to: row.end_date,
      add: [],
      remove: [],
    };
  }
  for (const row of parseCsv(text('calendar_dates.txt'), (r) => serviceIds.has(r.service_id))) {
    services[row.service_id] ??= {
      days: Array(7).fill(false),
      from: '',
      to: '',
      add: [],
      remove: [],
    };
    services[row.service_id][row.exception_type === '1' ? 'add' : 'remove'].push(row.date);
  }

  return { stop_name: names.join(' / '), query: stopName, departures, services };
}

/**
 * Download the GTFS archive and reduce it.
 */
export async function fetchTimetable(config, url = GTFS_URL) {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000), redirect: 'follow' });
  if (!response.ok) {
    throw new Error(`GTFS download HTTP ${response.status}`);
  }
  const files = readZip(Buffer.from(await response.arrayBuffer()));
  return buildTimetable(files, config);
}

// Wall clock in the network's timezone, as a pseudo-UTC timestamp: both the
// departures and "now" go through it, so differences are real minutes.
// Intl formatters hold native memory the GC does not see: build it once and
// reuse it rather than creating one at every call.
const WALL_CLOCK_FORMAT = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIMEZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

function wallClock(date) {
  const parts = Object.fromEntries(
    WALL_CLOCK_FORMAT.formatToParts(date).map((part) => [part.type, part.value]),
  );
  return Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
}

const ymd = (utcMs) => new Date(utcMs).toISOString().slice(0, 10).replaceAll('-', '');
const DAY_MS = 86_400_000;

function serviceRunsOn(service, dayMs) {
  if (!service) {
    return false;
  }
  const date = ymd(dayMs);
  if (service.remove.includes(date)) {
    return false;
  }
  if (service.add.includes(date)) {
    return true;
  }
  // getUTCDay: 0 = Sunday, the GTFS columns start on Monday.
  const weekday = (new Date(dayMs).getUTCDay() + 6) % 7;
  return Boolean(service.days[weekday]) && date >= service.from && date <= service.to;
}

/**
 * Upcoming departures of the stop.
 * @param {object} timetable from buildTimetable
 * @param {{ now?: Date, count?: number, line?: string }} [options]
 * @returns {{ line: string, color: string, headsign: string, time: string, minutes: number }[]}
 */
export function nextDepartures(timetable, { now = new Date(), count = 5, line = '' } = {}) {
  const nowWall = wallClock(now);
  const today = Math.floor(nowWall / DAY_MS) * DAY_MS;
  const wantedLine = normalize(line);
  const found = [];
  // GTFS times go past 24:00:00 for a trip that belongs to the previous
  // service day: start from yesterday. Look a week ahead, so a stop with no
  // Sunday service still shows Monday's first bus.
  for (let offset = -1; offset <= 7; offset += 1) {
    const dayMs = today + offset * DAY_MS;
    for (const departure of timetable.departures) {
      if (wantedLine && normalize(departure.l) !== wantedLine) {
        continue;
      }
      const [h, m, s] = departure.t.split(':').map(Number);
      const at = dayMs + ((h * 60 + m) * 60 + (s || 0)) * 1000;
      if (
        at < nowWall - (nowWall % 60_000) ||
        !serviceRunsOn(timetable.services[departure.s], dayMs)
      ) {
        continue;
      }
      found.push({ at, departure });
    }
  }
  found.sort((a, b) => a.at - b.at);
  return found.slice(0, count).map(({ at, departure }) => ({
    line: departure.l,
    color: departure.c,
    headsign: departure.h,
    time: new Date(at).toISOString().slice(11, 16),
    minutes: Math.max(0, Math.floor((at - nowWall) / 60_000)),
  }));
}
