import test from 'node:test';
import assert from 'node:assert/strict';
import { computePresenceFrame, mouthFrameFor } from '../src/presence/driver.ts';
import { personaAssetsFor, presenceAssetUrls, sceneAssetsFor } from '../src/presence/assets.ts';

test('mouth frame tracks estimated speech rhythm and closes when silent', () => {
  assert.equal(mouthFrameFor({ speaking: false, speakingText: 'Hello', elapsedMs: 100 }), 'closed');
  assert.equal(mouthFrameFor({ speaking: true, speakingText: '', elapsedMs: 100 }), 'closed');

  const text = 'Hello, would you like an oat milk latte today?';
  const frames = new Set<string>();
  for (let ms = 0; ms < 9000; ms += 60) {
    frames.add(mouthFrameFor({ speaking: true, speakingText: text, elapsedMs: ms }));
  }
  assert.ok(frames.has('open'));
  assert.ok(frames.has('round'));
  assert.ok(frames.has('wide'));
  assert.ok(frames.has('closed'));
  assert.equal(mouthFrameFor({ speaking: true, speakingText: text, elapsedMs: 60000 }), 'closed');
});

test('presence frame stays static on reduced motion or missing assets', () => {
  const base = {
    speaking: true,
    speakingText: 'Could I have a cappuccino please?',
    elapsedMs: 800,
    pointerX: 0.8,
    pointerY: -0.5,
  };
  for (const [reducedMotion, assetReady] of [
    [true, true],
    [false, false],
  ] as const) {
    const frame = computePresenceFrame({ ...base, reducedMotion, assetReady });
    assert.equal(frame.active, false);
    assert.equal(frame.mouth, 'closed');
    assert.equal(frame.blinkOpacity, 0);
    assert.equal(frame.breathY, 0);
    assert.equal(frame.midX, 0);
    assert.equal(frame.nearX, 0);
  }
});

test('presence frame produces parallax and blink only when active', () => {
  const frame = computePresenceFrame({
    speaking: false,
    speakingText: null,
    reducedMotion: false,
    assetReady: true,
    elapsedMs: 60,
    pointerX: 1,
    pointerY: 1,
  });
  assert.equal(frame.active, true);
  assert.ok(frame.blinkOpacity > 0);
  assert.equal(frame.midX, 3);
  assert.equal(frame.nearX, 8);
});

test('assets resolve per persona and scenario without leaking into other ids', () => {
  const female = personaAssetsFor('female');
  const male = personaAssetsFor('male');
  assert.ok(female && male);
  assert.notEqual(female.cutout, male.cutout);
  assert.equal(personaAssetsFor(null), null);
  assert.equal(personaAssetsFor('unknown'), female);

  const cafe = sceneAssetsFor('cafe-order');
  assert.ok(cafe);
  assert.equal(cafe.far, '/assets/scenes/cafe-order-far.webp');
  assert.equal(sceneAssetsFor('unknown'), null);
  assert.equal(presenceAssetUrls(null, null).length, 0);
  assert.equal(presenceAssetUrls('female', 'cafe-order').length, 8);
});
