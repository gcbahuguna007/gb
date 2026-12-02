/**
 * Round 1 Security Test Suite:
 * Authentication, Session Security, PBKDF2 Credential Hashing,
 * Separated Authorization State, Role Escalation Prevention & LocalStorage Anti-Tampering.
 */

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

class SecurityMockLocalStorage {
  public store: Record<string, string> = {};

  getItem(key: string): string | null {
    return Object.prototype.hasOwnProperty.call(this.store, key) ? this.store[key] : null;
  }
  setItem(key: string, val: string): void {
    this.store[key] = String(val);
  }
  removeItem(key: string): void {
    delete this.store[key];
  }
  clear(): void {
    this.store = {};
  }
  dumpValues(): string[] {
    return Object.values(this.store);
  }
  dumpKeys(): string[] {
    return Object.keys(this.store);
  }
}

const mockStorage = new SecurityMockLocalStorage();
(globalThis as any).window = globalThis;
(globalThis as any).localStorage = mockStorage;

import {
  registerUser,
  loginUser,
  logoutUser,
  getActiveUser,
  updateUserProfile,
  isCurrentUserAdmin,
  toggleAdminRole,
  getAuthenticationState,
  getAuthorizationState,
  hasPermission,
  createPasswordCredential,
  verifyPasswordCredential,
  expireCurrentSession,
  setSessionTtlMs,
  DEFAULT_SESSION_TTL_MS,
  setOfficialAppLogo,
  resetOfficialAppLogo
} from '../engine/authSystem.ts';

describe('Round 1 — Authentication, Session Security & Role Authorization Suite', () => {

  test('1. Zero Plaintext Password Storage & PBKDF2-HMAC-SHA256 Salted Hashing', () => {
    mockStorage.clear();
    const secretPassword = 'Vedic$ecure#Password2026!';

    const reg = registerUser({
      loginName: 'Acharya Devendra',
      email: 'devendra@jyotish.org',
      password: secretPassword,
      professionalName: 'ज्योतिषाचार्य देवेन्द्र'
    });

    assert.equal(reg.success, true);
    assert.ok(reg.user);

    // Ensure plaintext password never appears anywhere in localStorage keys or values
    for (const val of mockStorage.dumpValues()) {
      assert.equal(
        val.includes(secretPassword),
        false,
        'Plaintext password must NEVER be stored in localStorage'
      );
    }

    for (const key of mockStorage.dumpKeys()) {
      assert.equal(
        key.startsWith('jyotish_auth_pwd_'),
        false,
        'Legacy plaintext password key prefix must never be written'
      );
    }

    // Verify stored credential structure
    const credRaw = mockStorage.getItem(`jyotish_auth_cred_${reg.user.id}`);
    assert.ok(credRaw, 'Salted PBKDF2 credential record must exist');
    const cred = JSON.parse(credRaw);
    assert.equal(cred.algorithm, 'PBKDF2-HMAC-SHA256-v1');
    assert.ok(cred.iterations >= 1000);
    assert.equal(cred.salt.length, 32);
    assert.equal(cred.hash.length, 64);
    assert.notEqual(cred.hash, secretPassword);

    // Two credentials created from the same password must have unique random salts and unique hashes
    const credA = createPasswordCredential(secretPassword);
    const credB = createPasswordCredential(secretPassword);
    assert.notEqual(credA.salt, credB.salt, 'Each credential must use a unique random salt');
    assert.notEqual(credA.hash, credB.hash, 'Salted hashes for identical passwords must differ');
    assert.equal(verifyPasswordCredential(secretPassword, credA), true);
    assert.equal(verifyPasswordCredential('WrongPassword123', credA), false);
  });

  test('2. No Hardcoded Demo/Admin Passwords in Production Code', () => {
    const authEngineSrc = fs.readFileSync(path.resolve('src/engine/authSystem.ts'), 'utf8');
    const authModalSrc = fs.readFileSync(path.resolve('src/components/AuthProfileModal.tsx'), 'utf8');

    assert.equal(authEngineSrc.includes('jyotish123'), false, 'authSystem.ts must not contain hardcoded demo password');
    assert.equal(authModalSrc.includes('jyotish123'), false, 'AuthProfileModal.tsx must not display hardcoded demo password');
  });

  test('3. Valid Login, Invalid Credentials Rejection & Safe Logout', () => {
    mockStorage.clear();

    registerUser({
      loginName: 'Pandit Madhava',
      email: 'madhava@vedic.in',
      password: 'CorrectHorseBattery99'
    });

    // Logout clears session completely
    logoutUser();
    assert.equal(getActiveUser(), null);
    assert.equal(getAuthenticationState().isAuthenticated, false);
    assert.equal(getAuthorizationState().role, 'guest');
    assert.equal(mockStorage.getItem('jyotish_active_session_user_id'), null);
    assert.equal(mockStorage.getItem('jyotish_auth_session_v2'), null);

    // Invalid password attempt
    const badPwdRes = loginUser('madhava@vedic.in', 'WrongPassword99');
    assert.equal(badPwdRes.success, false);
    assert.equal(getActiveUser(), null);
    assert.equal(getAuthenticationState().isAuthenticated, false);

    // Non-existent user attempt
    const unknownUserRes = loginUser('nobody@vedic.in', 'CorrectHorseBattery99');
    assert.equal(unknownUserRes.success, false);
    assert.equal(getActiveUser(), null);

    // Valid login succeeds
    const validRes = loginUser('madhava@vedic.in', 'CorrectHorseBattery99');
    assert.equal(validRes.success, true);
    assert.equal(validRes.user?.email, 'madhava@vedic.in');
    assert.equal(getAuthenticationState().isAuthenticated, true);
    assert.ok(getAuthenticationState().sessionId);
  });

  test('4. Separation of Authentication State from Authorization/Role State', () => {
    mockStorage.clear();

    // Newly registered user is authenticated, but has 'user' role and zero admin permissions
    const reg = registerUser({
      loginName: 'Standard Jyotishi',
      email: 'user@jyotish.in',
      password: 'UserPass#2026'
    });
    assert.equal(reg.success, true);

    const authn = getAuthenticationState();
    const authz = getAuthorizationState();

    assert.equal(authn.isAuthenticated, true);
    assert.equal(authn.userId, reg.user?.id);
    assert.equal(authn.isExpired, false);

    assert.equal(authz.userId, reg.user?.id);
    assert.equal(authz.role, 'user');
    assert.equal(authz.isAuthorizedAdmin, false);
    assert.equal(authz.permissions.length, 0);
    assert.equal(isCurrentUserAdmin(), false);
    assert.equal(hasPermission('branding:official_logo'), false);
    assert.equal(hasPermission('audit:inspect'), false);
  });

  test('5. Role Escalation Prevention & Protection of Admin-Only Actions', () => {
    mockStorage.clear();

    const reg = registerUser({
      loginName: 'Unprivileged User',
      email: 'normal@jyotish.in',
      password: 'NormalUserPass123'
    });
    const uid = reg.user!.id;

    // 1. Attempt self-promotion via toggleAdminRole
    const toggleAttempt = toggleAdminRole(uid);
    assert.equal(toggleAttempt, false, 'Non-admin user must NOT be able to toggle their own admin role');
    assert.equal(isCurrentUserAdmin(), false);

    // 2. Attempt privilege escalation or identity spoofing via updateUserProfile
    const updateAttempt = updateUserProfile({
      role: 'admin',
      id: 'usr_ganesh_demo_001',
      email: 'gcbahuguna007@yahoo.com',
      loginName: 'Updated Normal Name'
    });
    assert.equal(updateAttempt.success, true);
    assert.equal(updateAttempt.user?.role, 'user', 'Role escalation via updateUserProfile must be stripped');
    assert.equal(updateAttempt.user?.id, uid, 'User ID spoofing via updateUserProfile must be blocked');
    assert.equal(updateAttempt.user?.email, 'normal@jyotish.in', 'Email spoofing via updateUserProfile must be blocked');
    assert.equal(isCurrentUserAdmin(), false);

    // 3. Attempt official brand logo modification as non-admin
    assert.equal(setOfficialAppLogo('data:image/png;base64,FAKE'), false);
    assert.equal(resetOfficialAppLogo(), false);
  });

  test('6. Tampered LocalStorage Detection (Role Tampering, Session Hijacking, Token Forgery)', () => {
    mockStorage.clear();

    const reg = registerUser({
      loginName: 'Regular Account',
      email: 'regular@jyotish.in',
      password: 'RegularPassword123'
    });
    const uid = reg.user!.id;
    assert.equal(isCurrentUserAdmin(), false);

    // Attack A: Tamper with user JSON in localStorage to set role = "admin"
    const rawUserJson = JSON.parse(mockStorage.getItem(`jyotish_user_${uid}`)!);
    rawUserJson.role = 'admin';
    mockStorage.setItem(`jyotish_user_${uid}`, JSON.stringify(rawUserJson));

    assert.equal(isCurrentUserAdmin(), false, 'Tampered role="admin" in localStorage must NOT grant admin');
    assert.equal(getActiveUser(), null, 'Tampered profile role in localStorage must invalidate session');

    // Re-login legitimately
    const relogin = loginUser('regular@jyotish.in', 'RegularPassword123');
    assert.equal(relogin.success, true);
    assert.equal(isCurrentUserAdmin(), false);

    // Attack B: Tamper with user email in localStorage to match founder admin email
    const rawUserJson2 = JSON.parse(mockStorage.getItem(`jyotish_user_${uid}`)!);
    rawUserJson2.email = 'gcbahuguna007@yahoo.com';
    mockStorage.setItem(`jyotish_user_${uid}`, JSON.stringify(rawUserJson2));

    assert.equal(isCurrentUserAdmin(), false, 'Tampered email in localStorage must NOT grant admin');
    assert.equal(getActiveUser(), null, 'Tampered email in localStorage must fail profile MAC check');

    // Fix stored email & re-login legitimately
    rawUserJson2.email = 'regular@jyotish.in';
    mockStorage.setItem(`jyotish_user_${uid}`, JSON.stringify(rawUserJson2));
    assert.equal(loginUser('regular@jyotish.in', 'RegularPassword123').success, true);

    // Attack C: Tamper with jyotish_active_session_user_id to point to admin ID 'usr_ganesh_demo_001'
    mockStorage.setItem('jyotish_active_session_user_id', 'usr_ganesh_demo_001');
    assert.equal(isCurrentUserAdmin(), false, 'Swapping active session user ID in localStorage must NOT grant admin');
    assert.equal(getActiveUser(), null, 'Mismatched active session user ID must invalidate session');

    // Attack D: Forge session token in localStorage
    const forgedToken = {
      sessionId: 'sess_forged_123',
      userId: 'usr_ganesh_demo_001',
      issuedAt: Date.now(),
      expiresAt: Date.now() + 3600000,
      profileIntegrityMac: '00'.repeat(32),
      signature: 'ff'.repeat(32)
    };
    mockStorage.setItem('jyotish_active_session_user_id', 'usr_ganesh_demo_001');
    mockStorage.setItem('jyotish_auth_session_v2', JSON.stringify(forgedToken));

    assert.equal(isCurrentUserAdmin(), false, 'Forged session token must be rejected');
    assert.equal(getActiveUser(), null);
  });

  test('7. Safe Session Expiration Handling', () => {
    mockStorage.clear();

    const reg = registerUser({
      loginName: 'Session Test User',
      email: 'session@jyotish.in',
      password: 'SessionPass123'
    });
    assert.equal(reg.success, true);
    assert.equal(getAuthenticationState().isAuthenticated, true);

    // Expire current session
    expireCurrentSession();

    const authnAfterExpiry = getAuthenticationState();
    assert.equal(authnAfterExpiry.isAuthenticated, false, 'Expired session must not be authenticated');
    assert.equal(authnAfterExpiry.isExpired, true, 'Expired session must report isExpired = true');
    assert.equal(getActiveUser(), null, 'getActiveUser() must return null when session expires');
    assert.equal(isCurrentUserAdmin(), false);

    // Restore default TTL
    setSessionTtlMs(DEFAULT_SESSION_TTL_MS);
  });
});
