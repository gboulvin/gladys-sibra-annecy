// -----------------------------------------------------------------------------
// Device type: BUS STOP
// One device for the stop the user configured: minutes before the next bus and
// a text summary of the next ones. Read-only, refreshed by polling.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { getDepartures, getTimetable } from '../timetable.js';

const DEVICE_TYPE = 'stop';
const logger = createLogger({ name: DEVICE_TYPE });

// The device follows the stop of the configuration: its external id is a fixed
// slot, never the stop name (a label), so the history and the scenes survive
// a change of stop.
const PLATFORM_DEVICE_ID = 'configured-stop';

export const FEATURE = { NEXT_MINUTES: 'next-minutes', SUMMARY: 'summary' };

// Key of the manifest scene trigger fired by this device.
export const DEPARTURE_SOON_TRIGGER = 'departure_soon';

// Last departure notified, to fire once per bus (one event per transition).
let lastNotified = null;

export function resetNotified() {
  lastNotified = null;
}

/** "Line 1 in 4 min (Parc des Glaisins), line 2 ..." */
export function formatSummary(departures) {
  if (departures.length === 0) {
    return 'No departure';
  }
  return departures.map((d) => `${d.line} ${d.time} ${d.headsign}`.trim()).join(' | ');
}

export const stop = {
  key: DEVICE_TYPE,
  sceneTriggers: [DEPARTURE_SOON_TRIGGER],

  deviceExternalId(gladys) {
    return gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID).device;
  },

  buildDevice(gladys, config) {
    const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
    return {
      name: `Sibra - ${config.stop_name}`,
      external_id: ids.device,
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        {
          name: 'Next departure',
          external_id: ids.feature(FEATURE.NEXT_MINUTES),
          category: DEVICE_FEATURE_CATEGORIES.DURATION,
          type: DEVICE_FEATURE_TYPES.DURATION.INTEGER,
          unit: DEVICE_FEATURE_UNITS.MINUTES,
          min: 0,
          max: 1440,
          read_only: true,
          has_feedback: false,
          keep_history: false,
        },
        {
          name: 'Next departures',
          external_id: ids.feature(FEATURE.SUMMARY),
          category: DEVICE_FEATURE_CATEGORIES.TEXT,
          type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
          min: 0,
          max: 0,
          read_only: true,
          has_feedback: false,
          keep_history: false,
        },
      ],
    };
  },

  actions: {
    // The Configuration button: tells whether the stop is found.
    async test_stop(gladys, { config }) {
      const timetable = await getTimetable(config, { force: true });
      const { departures } = await getDepartures(config, { count: 1 });
      const next = departures[0];
      return {
        en: `Stop found: ${timetable.stop_name}. ${next ? `Next: line ${next.line} at ${next.time}.` : 'No departure planned.'}`,
        fr: `Arrêt trouvé : ${timetable.stop_name}. ${next ? `Prochain : ligne ${next.line} à ${next.time}.` : 'Aucun départ prévu.'}`,
        de: `Haltestelle gefunden: ${timetable.stop_name}. ${next ? `Nächste: Linie ${next.line} um ${next.time}.` : 'Keine Abfahrt geplant.'}`,
        es: `Parada encontrada: ${timetable.stop_name}. ${next ? `Próximo: línea ${next.line} a las ${next.time}.` : 'Sin salidas previstas.'}`,
      };
    },
  },

  async onPoll(gladys, config) {
    const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
    const { stopName, departures } = await getDepartures(config, { count: 3 });
    const next = departures[0];
    logger.info(
      `Next departure at ${stopName}: ${next ? `${next.line} in ${next.minutes} min` : 'none'}`,
    );

    const states = [
      { device_feature_external_id: ids.feature(FEATURE.SUMMARY), text: formatSummary(departures) },
    ];
    // The feature is a duration of at most a day: a later departure (the
    // network sleeps on Sundays) leaves the previous state alone.
    if (next && next.minutes <= 1440) {
      states.push({
        device_feature_external_id: ids.feature(FEATURE.NEXT_MINUTES),
        state: next.minutes,
      });
    }
    await gladys.publishStates(states);

    // One event per bus: fired when it gets within the alert delay.
    if (!next || next.minutes > config.alert_minutes) {
      return;
    }
    const signature = `${next.line}@${next.time}@${new Date().toDateString()}`;
    if (signature === lastNotified) {
      return;
    }
    lastNotified = signature;
    await gladys.publishSceneEvent(DEPARTURE_SOON_TRIGGER, {
      device: ids.device,
      line: next.line,
      headsign: next.headsign,
      time: next.time,
      minutes: next.minutes,
      stop: stopName,
    });
  },
};
