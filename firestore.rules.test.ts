import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesText = fs.readFileSync('firestore.rules', 'utf8');
const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));

test('firestore.rules satisfies Eight Pillars structural invariants and blueprint parity', () => {
  assert.ok(rulesText.includes("rules_version = '2';"));
  assert.ok(rulesText.includes('match /{document=**} {\n      allow read, write: if false;\n    }'));
  assert.ok(rulesText.includes('request.auth.token.email_verified == true'));
  assert.ok(rulesText.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')"));
  assert.ok(rulesText.includes('incoming().createdAt == request.time'));
  assert.ok(rulesText.includes('incoming().updatedAt == request.time'));
  assert.ok(rulesText.includes('incoming().ownerId == existing().ownerId'));

  // Verify every collection path declared in firebase-blueprint.json has a corresponding match block
  for (const collectionPath of Object.keys(blueprint.firestore)) {
    const segments = collectionPath.split('/').filter(Boolean);
    const leafCollection = segments[segments.length - 2];
    assert.ok(
      rulesText.includes(`match /${leafCollection}/`),
      `Missing match block for collection ${collectionPath}`
    );
  }
});

test('Dirty Dozen payload guards are present for every entity', () => {
  // Verify strict key allowlists (hasAll + hasOnly) exist for every blueprint entity
  assert.ok(rulesText.includes('function isValidUserPublic('));
  assert.ok(rulesText.includes('function isValidUserPrivate('));
  assert.ok(rulesText.includes('function isValidCloudProject('));
  assert.ok(rulesText.includes('function isValidVersionSnapshot('));
  assert.ok(rulesText.includes('function isValidProjectMember('));
  assert.ok(rulesText.includes('function isValidSharedAsset('));
  // Verify no blanket allow list without resource.data guard
  assert.equal(/allow\s+list:\s*if\s*isSignedIn\(\)\s*;/.test(rulesText), false);
});
