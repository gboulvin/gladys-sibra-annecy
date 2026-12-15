// -----------------------------------------------------------------------------
// Scene actions: operations a scene author places in a scene. Declared in the
// manifest `scene_actions` (key, label, `fields`, scalar `outputs`) and handled
// here by the same `key`; index.js registers them with `gladys.onSceneAction`.
//
// Scene TRIGGERS are the other direction: the device fires them, see
// src/devices/stop.js. Never fire one as a consequence of an action received
// here: a scene bound to it would loop.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { getDepartures, getTimetable } from './timetable.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Next bus of the configured stop, optionally restricted to a line. Not a
  // condition: `found` lets the scene author gate the following actions.
  async get_next_departure(gladys, { fields, config }) {
    logger.info(`Scene action get_next_departure <- line "${fields.line ?? ''}"`);
    const { departures } = await getDepartures(config, { count: 1, line: fields.line ?? '' });
    const next = departures[0];
    if (!next) {
      return { found: false, line: '', headsign: '', time: '', minutes: 0 };
    }
    return {
      found: true,
      line: next.line,
      headsign: next.headsign,
      time: next.time,
      minutes: next.minutes,
    };
  },

  // Download the timetable again (the network publishes a new one a few times
  // a year, the integration also does it by itself every week).
  async refresh_timetable(gladys, { config }) {
    logger.info('Scene action refresh_timetable');
    const timetable = await getTimetable(config, { force: true });
    return { stop: timetable.stop_name };
  },
};
