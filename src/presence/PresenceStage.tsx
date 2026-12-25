import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { CSSProperties, PointerEvent } from 'react';
import type { SessionStore } from '../session/store.ts';
import { personaAssetsFor, presenceAssetUrls, sceneAssetsFor } from './assets.ts';
import type { PatchRect } from './assets.ts';
import { computePresenceFrame } from './driver.ts';

function rectStyle(rect: PatchRect): CSSProperties {
  return {
    left: `${rect.left}%`,
    top: `${rect.top}%`,
    width: `${rect.width}%`,
    height: `${rect.height}%`,
  };
}

function preloadImages(urls: string[]): Promise<void> {
  return Promise.all(
    urls.map(
      (url) =>
        new Promise<void>((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve();
          image.onerror = () => reject(new Error(`presence asset failed: ${url}`));
          image.src = url;
        }),
    ),
  ).then(() => undefined);
}

/**
 * Continuous visual presence layer. It subscribes to the Session store snapshot and
 * drives its own RAF loop; no Session action or effect is emitted from rendering.
 */
export function PresenceStage({ store }: { store: SessionStore }) {
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState);
  const persona = personaAssetsFor(state.personaId);
  const scene = sceneAssetsFor(state.scenarioId);
  const fallbackPortrait =
    state.catalog?.personas.find((item) => item.id === state.personaId)?.image ?? null;

  const [assetsReady, setAssetsReady] = useState(false);
  const [degraded, setDegraded] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const teacherRef = useRef<HTMLDivElement | null>(null);
  const midRef = useRef<HTMLImageElement | null>(null);
  const nearRef = useRef<HTMLImageElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);
  const mouthOpenRef = useRef<HTMLImageElement | null>(null);
  const mouthWideRef = useRef<HTMLImageElement | null>(null);
  const mouthRoundRef = useRef<HTMLImageElement | null>(null);
  const blinkRef = useRef<HTMLImageElement | null>(null);

  const pointerRef = useRef({ x: 0, y: 0 });
  const speechStartRef = useRef(performance.now());
  const liveRef = useRef({
    speaking: state.speaking,
    speakingText: state.speakingText,
    reducedMotion,
    assetsReady,
  });
  liveRef.current = {
    speaking: state.speaking,
    speakingText: state.speakingText,
    reducedMotion,
    assetsReady,
  };

  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return;
    const sync = () => setReducedMotion(query.matches);
    sync();
    query.addEventListener?.('change', sync);
    return () => query.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    const urls = presenceAssetUrls(state.personaId, state.scenarioId);
    if (!urls.length) {
      setAssetsReady(false);
      setDegraded(false);
      return;
    }
    let cancelled = false;
    setAssetsReady(false);
    setDegraded(false);
    preloadImages(urls)
      .then(() => {
        if (!cancelled) setAssetsReady(true);
      })
      .catch(() => {
        if (!cancelled) setDegraded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [state.personaId, state.scenarioId]);

  useEffect(() => {
    if (state.speaking) speechStartRef.current = performance.now();
  }, [state.speaking, state.speakingText]);

  useEffect(() => {
    let frameId = 0;
    const begin = performance.now();
    const tick = (now: number) => {
      const live = liveRef.current;
      const frame = computePresenceFrame({
        speaking: live.speaking,
        speakingText: live.speakingText,
        reducedMotion: live.reducedMotion,
        assetReady: live.assetsReady,
        elapsedMs: live.speaking ? now - speechStartRef.current : now - begin,
        pointerX: pointerRef.current.x,
        pointerY: pointerRef.current.y,
      });

      if (mouthOpenRef.current) {
        mouthOpenRef.current.style.opacity = frame.mouth === 'open' ? '1' : '0';
      }
      if (mouthWideRef.current) {
        mouthWideRef.current.style.opacity = frame.mouth === 'wide' ? '1' : '0';
      }
      if (mouthRoundRef.current) {
        mouthRoundRef.current.style.opacity = frame.mouth === 'round' ? '1' : '0';
      }
      if (blinkRef.current) blinkRef.current.style.opacity = String(frame.blinkOpacity);
      if (teacherRef.current) {
        teacherRef.current.style.transform = `translate3d(${frame.headX}px, ${frame.breathY}px, 0)`;
      }
      if (midRef.current) {
        midRef.current.style.transform = `translate3d(${frame.midX}px, ${frame.midY}px, 0) scale(1.012)`;
      }
      if (nearRef.current) {
        nearRef.current.style.transform = `translate3d(${frame.nearX}px, ${frame.nearY}px, 0) scale(1.02)`;
      }
      if (glowRef.current) glowRef.current.style.opacity = String(frame.glowOpacity);
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, []);

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerRef.current = {
      x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
      y: ((event.clientY - rect.top) / rect.height) * 2 - 1,
    };
  };

  const handlePointerLeave = () => {
    pointerRef.current = { x: 0, y: 0 };
  };

  return (
    <div
      className="presence-stage"
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      data-active={assetsReady && !degraded && !reducedMotion ? 'true' : 'false'}
    >
      {degraded ? (
        <div className="presence-degraded">
          {fallbackPortrait && <img className="presence-fallback" src={fallbackPortrait} alt="" />}
        </div>
      ) : (
        <>
          <div className="presence-scene" aria-hidden="true">
            {scene && (
              <>
                <img className="presence-layer presence-layer-far" src={scene.far} alt="" />
                <img className="presence-layer presence-layer-mid" ref={midRef} src={scene.mid} alt="" />
                <img className="presence-layer presence-layer-near" ref={nearRef} src={scene.near} alt="" />
                <div className="presence-glow" ref={glowRef} />
              </>
            )}
          </div>
          {persona && (
            <div className="presence-teacher" ref={teacherRef} aria-hidden="true">
              <img className="presence-cutout" src={persona.cutout} alt="" />
              <img
                className="presence-patch"
                ref={mouthOpenRef}
                style={rectStyle(persona.mouthRect)}
                src={persona.mouthOpen}
                alt=""
              />
              <img
                className="presence-patch"
                ref={mouthWideRef}
                style={rectStyle(persona.mouthRect)}
                src={persona.mouthWide}
                alt=""
              />
              <img
                className="presence-patch"
                ref={mouthRoundRef}
                style={rectStyle(persona.mouthRect)}
                src={persona.mouthRound}
                alt=""
              />
              <img
                className="presence-patch"
                ref={blinkRef}
                style={rectStyle(persona.eyesRect)}
                src={persona.eyesBlink}
                alt=""
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
