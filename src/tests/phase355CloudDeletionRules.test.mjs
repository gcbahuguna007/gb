import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
const schema = JSON.parse(readFileSync(new URL('../../firebase-blueprint.json', import.meta.url), 'utf8'));
const cloud = readFileSync(new URL('../engine/cloudSyncEngine.ts', import.meta.url), 'utf8');
const storage = readFileSync(new URL('../engine/kundliStorageEngine.ts', import.meta.url), 'utf8');
test('Phase355: Firestore tombstones require server timestamp and cannot be mutated/removed', () => {
  const section = rules.slice(rules.indexOf('match /kundlis/{kundliId}'));
  assert.match(section, /incoming\(\)\.deletedAt == request\.time/);
  assert.match(section, /!existing\(\)\.keys\(\)\.hasAny\(\['deletedAt'\]\)/);
  assert.match(section, /isValidCloudKundliTombstone\(incoming\(\), userId, kundliId\)/);
  assert.match(section, /allow delete: if false/);
  assert.match(section, /!incoming\(\)\.keys\(\)\.hasAny\(\['deletedAt'\]\)/);
});
test('Phase355: schema declares optional typed deletedAt and rejects unlimited arbitrary keys', () => {
  const entity = schema.entities.CloudKundliRecord;
  assert.equal(schema.entities.CloudKundliTombstone.properties.deletedAt.format, 'date-time');
  assert.ok(!entity.required.includes('deletedAt'));
  assert.equal(schema.entities.CloudKundliTombstone.additionalProperties, false);
  assert.match(rules, /data\.keys\(\)\.hasOnly\(\[/);
  assert.match(rules, /data\.deletedAt is timestamp/);
});
test('Phase355: no direct cloud hard delete; remote local removal bypasses onDelete hook', () => {
  assert.doesNotMatch(cloud, /transaction\.delete\(ref\)/);
  assert.match(cloud, /transaction\.set\(ref, \{/);
  const helper = storage.slice(storage.indexOf('export function removeKundliRecordFromCloud('), storage.indexOf('export function deleteKundliRecord('));
  assert.doesNotMatch(helper, /cloudSyncHooks\?\.onDelete/);
  assert.match(helper, /match\.updatedAt !== expectedUpdatedAt/);
});
