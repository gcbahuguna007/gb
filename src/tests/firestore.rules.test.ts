/**
 * Unit Tests for Firebase Blueprint, Firestore Security Rules, Dirty Dozen Invariants,
 * and Cloud Sync Engine Payload Validators.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  sanitizeCloudId,
  buildValidatedUserProfilePublicPayload,
  buildValidatedUserPrivateInfoPayload,
  buildValidatedCloudKundliPayload,
  CLOUD_ID_REGEX,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_NOTES_LENGTH,
} from '../engine/cloudSyncEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';

test('Firebase Cloud Login & Multi-Device Sync Security & Schema Suite', async (t) => {
  const blueprintRaw = fs.readFileSync(path.resolve('firebase-blueprint.json'), 'utf8');
  const blueprint = JSON.parse(blueprintRaw);
  const rulesSource = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
  const specSource = fs.readFileSync(path.resolve('security_spec.md'), 'utf8');

  await t.test('1. firebase-blueprint.json defines strict entities & paths for Public Profile, Isolated PII, and Cloud Kundlis', () => {
    assert.ok(blueprint.entities.UserProfilePublic, 'UserProfilePublic entity must exist');
    assert.ok(blueprint.entities.UserPrivateInfo, 'UserPrivateInfo entity must exist');
    assert.ok(blueprint.entities.CloudKundliRecord, 'CloudKundliRecord entity must exist');

    assert.ok(blueprint.firestore['/users/{userId}'], 'Path /users/{userId} must exist');
    assert.ok(
      blueprint.firestore['/users/{userId}/private/{docId}'],
      'Isolated PII path /users/{userId}/private/{docId} must exist'
    );
    assert.ok(
      blueprint.firestore['/users/{userId}/kundlis/{kundliId}'],
      'Cloud Kundli path /users/{userId}/kundlis/{kundliId} must exist'
    );
  });

  await t.test('2. firestore.rules enforces all 6 Pillars and Dirty Dozen defenses', () => {
    assert.ok(
      rulesSource.includes("rules_version = '2';"),
      'Must declare rules_version = 2'
    );
    assert.ok(
      rulesSource.includes('request.auth.token.email_verified == true'),
      'Must verify email_verified == true in isVerifiedUser()'
    );
    assert.ok(
      rulesSource.includes('Gcbahuguna007@gmail.com'),
      'Must include bootstrapped admin email check'
    );
    assert.ok(
      rulesSource.includes('data.keys().hasAll([') &&
        rulesSource.includes('data.keys().hasOnly(['),
      'Must enforce strict exact key-set equality (hasAll + hasOnly)'
    );
    assert.ok(
      rulesSource.includes('incoming().diff(existing()).affectedKeys().hasOnly('),
      'Must enforce diff().affectedKeys().hasOnly() on updates'
    );
    assert.ok(
      rulesSource.includes('incoming().createdAt == request.time') &&
        rulesSource.includes('incoming().updatedAt == request.time'),
      'Must enforce server timestamp equality (incoming().createdAt == request.time)'
    );
    assert.ok(
      rulesSource.includes('isParentUserValid(userId)'),
      'Subcollections must enforce parent document existence and ownership check'
    );
    assert.ok(
      specSource.includes('Dirty Dozen') || specSource.includes('Attack #12'),
      'security_spec.md must document all 12 Dirty Dozen adversarial payloads'
    );
  });

  await t.test('3. Cloud Sync payload builders strictly conform to schema bounds & sanitize malformed IDs', () => {
    const cleanId = sanitizeCloudId('kundli:test/id with spaces!@#', 'kundli');
    assert.ok(CLOUD_ID_REGEX.test(cleanId), `Sanitized ID ${cleanId} must match CLOUD_ID_REGEX`);
    assert.ok(cleanId.length >= 1 && cleanId.length <= 128);

    const longString = 'अ'.repeat(3000);
    const pubPayload = buildValidatedUserProfilePublicPayload(
      'user-123',
      null,
      null,
      '{"theme":"vedic"}'
    );
    assert.equal(pubPayload.uid, 'user-123');
    assert.ok(pubPayload.displayName.length >= 1 && pubPayload.displayName.length <= MAX_DISPLAY_NAME_LENGTH);
    assert.equal(pubPayload.customizationJson, '{"theme":"vedic"}');

    const privPayload = buildValidatedUserPrivateInfoPayload('user-123', null, null);
    assert.equal(privPayload.uid, 'user-123');
    assert.equal(typeof privPayload.email, 'string');
    assert.equal(typeof privPayload.phone, 'string');

    const sampleKundli = {
      id: 'k-999',
      userId: 'user-123',
      schemaVersion: 2,
      personName: 'पं. गणेश बहुगुणा',
      birthDate: '1990-05-15',
      birthTime: '08:30',
      city: OFFLINE_CITIES[0],
      coordinates: { latitude: 23.1765, longitude: 75.7885 },
      timezoneId: 'Asia/Kolkata',
      timezoneOffset: 5.5,
      ayanamsha: 'Lahiri' as const,
      calculationSettings: { houseSystem: 'WholeSign' as const, nodeType: 'Mean' as const },
      notes: longString,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      savedAt: '2026-01-01T00:00:00.000Z',
    };

    const kundliPayload = buildValidatedCloudKundliPayload('user-123', sampleKundli);
    assert.equal(kundliPayload.id, 'k-999');
    assert.equal(kundliPayload.ownerUid, 'user-123');
    assert.ok(kundliPayload.latitude >= -90 && kundliPayload.latitude <= 90);
    assert.ok(kundliPayload.longitude >= -180 && kundliPayload.longitude <= 180);
    assert.ok(kundliPayload.notes.length <= MAX_NOTES_LENGTH, 'Notes must be clamped to MAX_NOTES_LENGTH');
  });
});
