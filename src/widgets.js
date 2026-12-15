// -----------------------------------------------------------------------------
// Dashboard widgets: declarative content (`status`, `text`, `button`...) the
// core renders with its own theme. Declared in the manifest `widgets`, served
// here by key; index.js registers them with onWidgetGet / onWidgetAction.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { getDepartures, getTimetable } from './timetable.js';

const logger = createLogger({ name: 'widgets' });

export const NEXT_DEPARTURES_WIDGET = 'next_departures';
const ACTIONS = { REFRESH: 'refresh_timetable' };

const NO_DEPARTURE = {
  en: 'No departure planned',
  fr: 'Aucun départ prévu',
  de: 'Keine Abfahrt geplant',
  es: 'Sin salidas previstas',
};

const clip = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

export const WIDGETS = {
  [NEXT_DEPARTURES_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${NEXT_DEPARTURES_WIDGET}`);
      const { stopName, departures } = await getDepartures(config, { count: 5 });
      const components = [{ type: 'text', text: clip(stopName, 40), variant: 'heading' }];
      if (departures.length === 0) {
        components.push({ type: 'text', text: NO_DEPARTURE });
      } else {
        components.push({
          type: 'status',
          items: departures.map((d) => ({
            label: clip(`${d.line} → ${d.headsign}`, 40),
            value: `${d.time} (${d.minutes} min)`,
            icon: 'bus',
            color:
              d.minutes <= config.alert_minutes ? WIDGET_COLORS.WARNING : WIDGET_COLORS.NEUTRAL,
          })),
        });
      }
      components.push({
        type: 'button',
        label: {
          en: 'Refresh the timetable',
          fr: "Actualiser l'horaire",
          de: 'Fahrplan aktualisieren',
          es: 'Actualizar el horario',
        },
        icon: 'refresh-cw',
        style: 'secondary',
        action: { key: ACTIONS.REFRESH },
      });
      // Scheduled times: a minute-level refresh keeps the countdown right.
      return { ttl_seconds: 60, components };
    },

    async action(gladys, { actionKey, config }) {
      logger.info(`onWidgetAction <- ${NEXT_DEPARTURES_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        const timetable = await getTimetable(config, { force: true });
        return {
          en: `Timetable updated: ${timetable.stop_name}`,
          fr: `Horaire actualisé : ${timetable.stop_name}`,
          de: `Fahrplan aktualisiert: ${timetable.stop_name}`,
          es: `Horario actualizado: ${timetable.stop_name}`,
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now (config change, reconnection). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
