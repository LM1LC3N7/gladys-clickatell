import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  credentialsOf,
  integerOption,
  normalizeConfig,
  senderOf,
  validKey,
} from '../src/config.js';

test('integer options: strict, bounded, defaults on anything else', () => {
  assert.equal(integerOption(50, 'max_sms_per_day'), 50);
  assert.equal(integerOption('50', 'max_sms_per_day'), 50);
  assert.equal(integerOption(0, 'max_sms_per_day'), 1);
  assert.equal(integerOption(-5, 'max_sms_per_day'), 1);
  assert.equal(integerOption(1e9, 'max_sms_per_day'), 200);
  assert.equal(integerOption('', 'max_sms_per_day'), 20, "'' is not 0");
  assert.equal(integerOption(null, 'max_sms_per_day'), 20);
  assert.equal(integerOption(2.5, 'max_sms_per_day'), 20, 'a decimal is refused');
  assert.equal(integerOption('2.5', 'max_parts'), 3);
  assert.equal(integerOption(NaN, 'max_parts'), 3);
  assert.equal(integerOption(11, 'max_parts'), 10);
});

test('key and sender checks', () => {
  assert.ok(validKey('HCfnKCEcZygB-mDS76IhOO=='));
  for (const bad of ['short', 'with space key', 'line\nbreak-key', 'clé-accentuée-xx']) {
    assert.ok(!validKey(bad), bad);
  }
  assert.equal(senderOf('+1 415 555 0100'), '+14155550100');
  assert.equal(senderOf('0033612345678'), '+33612345678');
  for (const bad of ['MyHouse', '0612345678', '+12', '+0612345678']) {
    assert.equal(senderOf(bad), undefined, bad);
  }
});

test('normalizeConfig: issues by code, never the value', () => {
  const c = normalizeConfig({
    api_key: ' HCfnKCEcZygBmDS76 ',
    recipients: '+33612345678',
    from_number: ' ',
  });
  assert.deepEqual(c.issues, []);
  assert.equal(c.apiKey, 'HCfnKCEcZygBmDS76');
  assert.equal(c.sender, '');
  assert.deepEqual(c.recipients, ['+33612345678']);
  assert.equal(credentialsOf(c), 'HCfnKCEcZygBmDS76');
  assert.equal(normalizeConfig({ from_number: '+1 415 555 0100' }).sender, '+14155550100');
  const bad = normalizeConfig({
    api_key: 'bad key',
    from_number: 'MyHouse',
    recipients: '0612345678',
    accents: '__proto__',
  });
  assert.deepEqual(bad.issues.sort(), ['bad_key', 'bad_recipients', 'bad_sender']);
  assert.equal(bad.apiKey, '');
  assert.equal(bad.sender, '');
  assert.equal(bad.accents, 'keep');
  assert.deepEqual(normalizeConfig({}).issues.sort(), ['no_key', 'no_recipients']);
  assert.deepEqual(normalizeConfig({ from_number: 42 }).issues.sort(), ['no_key', 'no_recipients']);
});
