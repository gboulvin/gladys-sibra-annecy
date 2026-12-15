// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the `config_schema` of
// the manifest. This module provides the defaults and normalizes the received
// object, so the rest of the code never deals with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values of the manifest.
export const DEFAULT_CONFIG = {
  stop_name: 'BONLIEU',
  line: '', // empty = every line
  alert_minutes: 5,
  // Seconds between two refreshes. Gladys polls at most once a minute: slower
  // intervals are applied by skipping polls (see createPoller).
  poll_frequency: 60,
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const text = (value, fallback) => (typeof value === 'string' ? value.trim() : fallback);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    // Config may arrive as strings from a form: force the types.
    stop_name: text(raw.stop_name, DEFAULT_CONFIG.stop_name) || DEFAULT_CONFIG.stop_name,
    line: text(raw.line, DEFAULT_CONFIG.line),
    alert_minutes: Number(raw.alert_minutes ?? DEFAULT_CONFIG.alert_minutes),
    poll_frequency: Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency),
  };
}
