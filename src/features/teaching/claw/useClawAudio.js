import { useEffect, useRef, useState } from 'react';
import { createClawAudio } from './clawAudio';
import { FIELD, TEAMS } from './clawRules';

export function useClawAudio(initial = false) {
  const [enabled, setEnabled] = useState(initial);
  const engine = useRef(null);
  useEffect(() => () => {
    engine.current?.close();
    engine.current = null;
  }, []);

  function tap(cue, preload = false) {
    if (!enabled) return;
    engine.current ??= createClawAudio();
    if (engine.current.resume()) {
      if (preload) engine.current.preload();
      engine.current.play(cue);
    }
  }

  function toggle() {
    if (enabled) {
      engine.current?.disable();
      setEnabled(false);
    } else {
      engine.current ??= createClawAudio();
      if (engine.current.resume()) {
        if (!initial) engine.current.preload();
        setEnabled(true);
      }
    }
  }

  return { enabled, engine, tap, toggle };
}

export function useCabinetSound(state, connected) {
  const controls = useClawAudio();
  const { engine, enabled } = controls;
  const previous = useRef(null);
  const lastImpactAt = useRef(-Infinity);
  useEffect(() => {
    const prior = previous.current;
    previous.current = state;
    if (!enabled || !engine.current) return;
    const audio = engine.current;
    const phase = state?.phase;
    const live = connected && !state?.paused;
    const active = live && (phase === 'play' || phase === 'settling');
    const ending = state?.frenzy && phase === 'play' && state.remaining <= 10000;
    let music = live && state ? 'normal' : null;
    if (state?.frenzy && phase === 'play') music = live ? (ending ? 'finale' : 'frenzy') : null;
    if (state?.frenzy && ['reading', 'settling', 'result'].includes(phase)) music = null;
    const volume = phase === 'reading' ? 0.07 : phase === 'result' || phase === 'finished' ? 0.09 : 0.25;
    audio.music(music, volume, state?.remaining);

    const roomChanged = !prior || prior.serial !== state?.serial || prior.code !== state?.code;
    for (const team of TEAMS) {
      const claw = state?.scene?.claws[team];
      const before = !roomChanged && prior.scene?.claws[team];
      audio.motor(team, Boolean(active && phase === 'play' && claw && before &&
        Math.hypot(claw.x - before.x, claw.z - before.z) > 0.012));
      if (!live || !claw || !before || claw.state === before.state) continue;
      if (claw.state === 'descending') audio.play('descend');
      if (claw.state === 'lifting') audio.play(claw.ball == null ? 'miss' : 'catch');
      if (before.state === 'lifting' && ['idle', 'held'].includes(claw.state)) audio.play('return');
    }
    if (!live || roomChanged || !state?.scene || !prior.scene) return;

    const oldBalls = new Map(prior.scene.balls.map(ball => [ball.id, ball]));
    let impact = 0;
    let impactCue = 'collision';
    for (const ball of state.scene.balls) {
      const before = oldBalls.get(ball.id);
      if (!before) continue;
      if (ball.state === 'falling' && before.state !== 'falling') audio.play('drop');
      if (ball.state === 'scored' && before.state !== 'scored') audio.play('exit');
      if (before.state === 'falling' && ball.state === 'pool' && ball.impact >= 0.3) audio.play('bounce');
      if (ball.state !== 'scored' && ball.impact > before.impact + 0.14 && ball.impact > impact) {
        impact = ball.impact;
        if (before.state === 'falling' && ball.state === 'pool') impactCue = null;
        else impactCue = ball.y < FIELD.ballRadius + 0.15 && before.y > ball.y + 0.02 ? 'bounce' : 'collision';
      }
    }
    const time = state.scene.time;
    if (impact >= 0.16 && (time < lastImpactAt.current || time - lastImpactAt.current >= 105)) {
      if (impactCue) audio.play(impactCue, Math.min(1, 0.23 + impact * 0.65));
      lastImpactAt.current = time;
    }

    if (phase === 'result' && prior.phase !== 'result' && !state.result?.skipped) {
      const winners = state.result?.winners || [];
      audio.play(winners.length > 1 ? 'both' : winners[0] || 'even');
    }
  }, [state, connected, enabled, engine]);

  return controls;
}
