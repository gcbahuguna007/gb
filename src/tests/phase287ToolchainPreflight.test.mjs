import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isSupportedNode, inspectToolchain, REQUIRED_PACKAGES } from '../../scripts/check-phase287-toolchain.mjs';

describe('Phase287 TS/TSX and production build fail-fast prerequisites', () => {
  it('requires Node >= 24.12.0, not Node 22 or 24.11', () => {
    assert.equal(isSupportedNode('22.16.0'), false);
    assert.equal(isSupportedNode('24.11.99'), false);
    assert.equal(isSupportedNode('24.12.0'), true);
    assert.equal(isSupportedNode('24.13.0'), true);
    assert.equal(isSupportedNode('25.0.0'), true);
    assert.equal(isSupportedNode('unknown'), false);
  });
  it('detects every missing release package and does not use a global compiler by mistake', () => {
    const issues = inspectToolchain({ version: '24.12.0', resolver: () => { throw new Error('not installed'); } });
    assert.equal(issues.length, REQUIRED_PACKAGES.length);
    assert.ok(issues.some(x => x.includes('tsx')));
    assert.ok(issues.some(x => x.includes('vite')));
  });
  it('checks Firebase modular imports instead of the unexported Firebase root', () => {
    assert.equal(REQUIRED_PACKAGES.includes('firebase'), false);
    for (const name of ['firebase/app', 'firebase/auth', 'firebase/firestore']) {
      assert.equal(REQUIRED_PACKAGES.includes(name), true);
    }
    const resolves = (name) => {
      if (name === 'firebase') throw new Error('Firebase bare root is not exported');
      return '/installed/node_modules/' + name;
    };
    assert.deepEqual(inspectToolchain({ version: '26.13.1', resolver: resolves }), []);
  });
  it('fails when Firebase Auth module is genuinely unavailable', () => {
    const issues = inspectToolchain({ version: '26.13.1', resolver: name => {
      if (name === 'firebase/auth') throw new Error('not installed');
      return '/installed/node_modules/' + name;
    }});
    assert.equal(issues.length, 1);
    assert.match(issues[0], /firebase\/auth/);
  });
  it('allows complete Node+dependency toolchain', () => {
    assert.deepEqual(inspectToolchain({ version:'24.12.0', resolver: () => '/fake/local/node_modules/mod' }), []);
  });
});
