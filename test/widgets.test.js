import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { NEXT_DEPARTURES_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { at } from './fixture.js';
import { useFakeTimetable } from './helpers.js';

const gladys = createFakeGladys();
const config = normalizeConfig();
const widget = WIDGETS[NEXT_DEPARTURES_WIDGET];

const getContent = (cfg = config) =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config: cfg });

test('the next_departures content is rendered exactly as sent', async (t) => {
  const { cleanup } = await useFakeTimetable();
  t.after(cleanup);
  t.mock.timers.enable({ apis: ['Date'], now: at('07:57') });
  const content = await getContent();
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items.length, 5);
  assert.equal(status.items[0].value, '08:00 (3 min)');
  assert.equal(status.items[0].color, 'warning', 'within the alert delay');
  assert.equal(status.items[1].color, 'neutral');
});

test('a line with no departure shows a translated message, still valid', async (t) => {
  const { cleanup } = await useFakeTimetable();
  t.after(cleanup);
  t.mock.timers.enable({ apis: ['Date'], now: at('07:57') });
  const content = await getContent(normalizeConfig({ line: '99' }));
  assert.deepEqual(validateWidgetContent(content), []);
  const text = content.components.find((c) => c.type === 'text' && c.variant !== 'heading');
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.ok(text.text[lang]);
  }
});

test('every button action of the content is handled and answers a short toast', async (t) => {
  const { cleanup, calls } = await useFakeTimetable();
  t.after(cleanup);
  t.mock.timers.enable({ apis: ['Date'], now: at('07:57') });
  const buttons = (await getContent()).components.filter((c) => c.type === 'button' && c.action);
  assert.ok(buttons.length > 0);
  for (const { action } of buttons) {
    const message = await widget.action(gladys, {
      actionKey: action.key,
      params: action.params ?? {},
      settings: {},
      config,
    });
    assert.ok(message.en && message.en.length <= 200);
  }
  assert.equal(calls.length, 2, 'the button forces a new download');
});

test('an unknown widget action fails, so the user sees the error', async () => {
  await assert.rejects(
    widget.action(gladys, { actionKey: 'unknown', params: {}, settings: {}, config }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
