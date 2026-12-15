import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps user values and trims the text', () => {
  const config = normalizeConfig({ stop_name: '  GARE ', line: ' 2 ' });
  assert.equal(config.stop_name, 'GARE');
  assert.equal(config.line, '2');
});

test('normalizeConfig falls back to the default stop when the name is blank', () => {
  assert.equal(normalizeConfig({ stop_name: '   ' }).stop_name, DEFAULT_CONFIG.stop_name);
});

test('normalizeConfig coerces numeric strings coming from a form', () => {
  const config = normalizeConfig({ alert_minutes: '10', poll_frequency: '600' });
  assert.equal(config.alert_minutes, 10);
  assert.equal(config.poll_frequency, 600);
});

test('normalizeConfig falls back to the default for a missing numeric field', () => {
  assert.equal(normalizeConfig({ line: '1' }).poll_frequency, DEFAULT_CONFIG.poll_frequency);
});
