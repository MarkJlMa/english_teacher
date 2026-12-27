import test from 'node:test';
import assert from 'node:assert/strict';
import { computePresenceFrame, mouthIntensityFor } from '../src/presence/driver.ts';
import { personaAssetsFor, presenceAssetUrls, sceneAssetsFor } from '../src/presence/assets.ts';

test('mouth intensity is continuous, subtle and fades in/out with speech', () => {
  assert.equal(mouthIntensityFor({ speaking: false, speakingText: 'Hello', elapsedMs: 100 }), 0);
  assert.equal(mouthIntensityFor({ speaking: true, speakingText: '', elapsedMs: 100 }), 0);

  const text = 'Hello, would you like an oat milk latte today?';
  const samples: number[] = [];
  for (let ms = 0; ms < 9000; ms += 60) {
    samples.push(mouthIntensityFor({ speaking: true, speakingText: text, elapsedMs: ms }));
  }
  assert.ok(samples.every((value) => value >= 0 && value <= 1));
  const distinct = new Set(samples.map((value) => value.toFixed(3)));
  assert.ok(distinct.size > 30, 'mouth intensity should vary continuously rather than snapping');
  assert.equal(mouthIntensityFor({ speaking: true, speakingText: text, elapsedMs: 60000 }), 0);

  const frame = computePresenceFrame({
    speaking: true,
    speakingText: text,
    reducedMotion: false,
    assetReady: true,
    elapsedMs: 2000,
    pointerX: 0,
    pointerY: 0,
  });
  assert.ok(frame.mouthOpacity > 0 && frame.mouthOpacity <= 0.48);
  assert.ok(frame.mouthScaleY >= 0.96 && frame.mouthScaleY <= 1.03);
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
    assert.equal(frame.mouthOpacity, 0);
    assert.equal(frame.blinkOpacity, 0);
    assert.equal(frame.breathY, 0);
    assert.equal(frame.headY, 0);
    assert.equal(frame.midX, 0);
    assert.equal(frame.nearX, 0);
  }
});

test('presence frame produces parallax, head motion and blink only when active', () => {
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
  assert.ok(frame.headY !== 0);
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
  assert.equal(presenceAssetUrls('female', 'cafe-order').length, 6);
});
