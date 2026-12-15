// A tiny synthetic GTFS archive (no network, no real data) for the tests.
import { deflateRawSync } from 'node:zlib';

/** Build a zip archive: `files` is { name: text }, deflated. */
export function makeZip(files) {
  const locals = [];
  const central = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const nameBuf = Buffer.from(name);
    const data = deflateRawSync(Buffer.from(text));
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt16LE(nameBuf.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(8, 10);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt16LE(nameBuf.length, 28);
    entry.writeUInt32LE(offset, 42);
    locals.push(local, nameBuf, data);
    central.push(entry, nameBuf);
    offset += local.length + nameBuf.length + data.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

// Dates are in 2026-12 (a Tuesday is 2026-12-15). Service WEEK runs Monday to
// Friday; SPECIAL adds the Saturday 2026-12-19 and WEEK is removed on the 16th.
export const GTFS_FILES = {
  'stops.txt': [
    'stop_id,stop_code,stop_name,stop_desc,stop_lat,stop_lon,zone_id,location_type,parent_station',
    '0:1BON,,BONLIEU,,45.9,6.1,,0,1:BON',
    '0:2BON,,BONLIEU,,45.9,6.1,,0,1:BON',
    '1:BON,,BONLIEU,,45.9,6.1,,1,',
    '0:1GAR,,"GARE, QUAI EST",,45.9,6.1,,0,1:GAR',
  ].join('\n'),
  'routes.txt': [
    'route_id,agency_id,route_short_name,route_long_name,route_type,route_color',
    'R1,SIBRA,1,Ligne 1,3,00A13A',
    'R2,SIBRA,2,Ligne 2,3,C5751A',
  ].join('\n'),
  'trips.txt': [
    'route_id,service_id,trip_id,trip_headsign,direction_id',
    'R1,WEEK,T1,PARC DES GLAISINS,0',
    'R1,WEEK,T2,PARC DES GLAISINS,0',
    'R2,WEEK,T3,POISY,0',
    'R1,SPECIAL,T4,PARC DES GLAISINS,0',
    'R2,WEEK,T5,POISY,0',
  ].join('\n'),
  'stop_times.txt': [
    'trip_id,arrival_time,departure_time,stop_id,stop_sequence,pickup_type',
    'T1,08:00:00,08:00:00,0:1BON,1,0',
    'T2,08:30:00,08:30:00,0:2BON,1,0',
    'T3,08:10:00,08:10:00,0:1BON,1,0',
    'T4,10:00:00,10:00:00,0:1BON,1,0',
    // Past midnight: belongs to the previous service day.
    'T5,24:30:00,24:30:00,0:1BON,1,0',
    // Terminus (no boarding) and another stop: ignored.
    'T1,08:50:00,08:50:00,0:1BON,9,1',
    'T1,08:20:00,08:20:00,0:1GAR,2,0',
  ].join('\n'),
  'calendar.txt': [
    'service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date',
    'WEEK,1,1,1,1,1,0,0,20261201,20271231',
  ].join('\n'),
  'calendar_dates.txt': [
    'service_id,date,exception_type',
    'SPECIAL,20261219,1',
    'WEEK,20261216,2',
  ].join('\n'),
};

export const gtfsZip = () => makeZip(GTFS_FILES);

// 2026-12-15 is a Tuesday; Paris is UTC+1 in December.
export const at = (hhmm, day = '2026-12-15') => new Date(`${day}T${hhmm}:00+01:00`);
