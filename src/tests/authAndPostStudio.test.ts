/**
 * Automated Unit Tests for Login-Based Automatic Post Branding Engine & Data Isolation
 */

import test from 'node:test';
import assert from 'node:assert/strict';

// Mock browser LocalStorage for pure Node.js test environment
class MockLocalStorage {
  private store: Record<string, string> = {};

  getItem(key: string): string | null {
    return this.store[key] || null;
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
}

// Attach mock window and localStorage
(globalThis as any).window = globalThis;
(globalThis as any).localStorage = new MockLocalStorage();

import {
  registerUser,
  loginUser,
  logoutUser,
  getActiveUser,
  getEffectiveBrandingName,
  updateUserProfile,
  savePosterToHistory,
  getUserPosters
} from '../engine/authSystem.ts';
import { POSTER_TEMPLATES } from '../engine/posterTemplates.ts';

test('1. User Registration with Login Name', () => {
  localStorage.clear();

  const regRes = registerUser({
    loginName: 'Ganesh Bahuguna',
    email: 'ganesh@vedic.com',
    password: 'password123',
    professionalName: 'ज्योतिषाचार्य गणेश बहुगुणा',
    designation: 'वैदिक ज्योतिष शोधकर्ता',
    organization: 'उत्तराखण्ड ज्योतिष परिषद',
    phone: '+91 9876543210'
  });

  assert.equal(regRes.success, true);
  assert.ok(regRes.user);
  assert.equal(regRes.user.loginName, 'Ganesh Bahuguna');
  assert.equal(regRes.user.email, 'ganesh@vedic.com');
  assert.equal(regRes.user.professionalName, 'ज्योतिषाचार्य गणेश बहुगुणा');

  // Verify active session matches
  const active = getActiveUser();
  assert.ok(active);
  assert.equal(active.id, regRes.user.id);
});

test('2. Professional Display Name overrides Login Name for branding when enabled', () => {
  const active = getActiveUser();
  assert.ok(active);

  // When professionalName is present and showProfessionalName is true:
  const brandingName = getEffectiveBrandingName(active);
  assert.equal(brandingName, 'ज्योतिषाचार्य गणेश बहुगुणा');

  // If user disables showProfessionalName, it falls back to loginName
  active.branding.showProfessionalName = false;
  const fallbackName = getEffectiveBrandingName(active);
  assert.equal(fallbackName, 'Ganesh Bahuguna');
});

test('3. Privacy & Consent: Phone number is opt-in (default false)', () => {
  const active = getActiveUser();
  assert.ok(active);

  // showPhone must default to false for strict privacy protection
  assert.equal(active.branding.showPhone, false);

  // Updating privacy setting explicitly
  const updateRes = updateUserProfile({
    branding: {
      ...active.branding,
      showPhone: true
    }
  });

  assert.equal(updateRes.success, true);
  const updatedActive = getActiveUser();
  assert.equal(updatedActive?.branding.showPhone, true);
});

test('4. Multiple Accounts and Data Isolation', () => {
  // Currently User 1 is logged in
  const user1 = getActiveUser();
  assert.ok(user1);

  // Save a poster record for User 1
  savePosterToHistory({
    userId: user1.id,
    title: 'User 1 Morning Prayer',
    category: 'सुप्रभात',
    brandingSnapshot: {
      nameUsed: user1.professionalName || user1.loginName,
      designationUsed: user1.designation,
      organizationUsed: user1.organization,
      phoneIncluded: false,
      photoIncluded: true
    }
  });

  const user1Posters = getUserPosters(user1.id);
  assert.equal(user1Posters.length, 1);
  assert.equal(user1Posters[0].title, 'User 1 Morning Prayer');

  // Register User 2
  const regUser2 = registerUser({
    loginName: 'Ramesh Sharma',
    email: 'ramesh@vedic.com',
    password: 'password456',
    professionalName: 'पण्डित रमेश शर्मा',
    designation: 'वास्तु विशेषज्ञ'
  });

  assert.equal(regUser2.success, true);
  const activeUser2 = getActiveUser();
  assert.ok(activeUser2);
  assert.equal(activeUser2.id, regUser2.user?.id);
  assert.equal(activeUser2.loginName, 'Ramesh Sharma');

  // Verify User 2 cannot see User 1's saved posters
  const user2Posters = getUserPosters(activeUser2.id);
  assert.equal(user2Posters.length, 0); // Strictly isolated!

  // User 2 cannot modify User 1's profile
  updateUserProfile({
    loginName: 'Ramesh Updated'
  });
  const refreshedUser2 = getActiveUser();
  assert.equal(refreshedUser2?.loginName, 'Ramesh Updated');

  // Log back into User 1 and ensure User 1 data was not modified
  const loginUser1Res = loginUser('ganesh@vedic.com', 'password123');
  assert.equal(loginUser1Res.success, true);
  const activeUser1Again = getActiveUser();
  assert.equal(activeUser1Again?.id, user1.id);
  assert.equal(activeUser1Again?.loginName, 'Ganesh Bahuguna');

  // Verify User 1's poster is still intact
  const user1PostersAgain = getUserPosters(user1.id);
  assert.equal(user1PostersAgain.length, 1);
  assert.equal(user1PostersAgain[0].title, 'User 1 Morning Prayer');
});

test('5. Logout: Clears active user from session', () => {
  assert.ok(getActiveUser());
  logoutUser();
  assert.equal(getActiveUser(), null);
});

test('6. Poster Templates Repository Integrity', () => {
  assert.ok(POSTER_TEMPLATES.length >= 6);
  const categories = POSTER_TEMPLATES.map(p => p.category);
  assert.ok(categories.includes('suprabhat'));
  assert.ok(categories.includes('festival'));
  assert.ok(categories.includes('jyotish'));
  assert.ok(categories.includes('panchang'));
  assert.ok(categories.includes('vastu'));
});
