import { useEffect, useRef, useState } from 'react';
import Mixer from './Mixer';
import { cockpit } from './cockpit';
import './sound.css';

import {
  ArrowDown,
  ArrowLeftCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Flag,
  Pause,
  Play,
  RotateCcw,
  Tablet,
  Timer,
  X,
} from 'lucide-react';
import { useI18n } from '../../context/I18nContext';

import { count as lapCount, laneWidth, newRound } from '../skyline/course';
import { newDrive, startSpeed, maxSpeed, correctGain } from '../skyline/drive';
import { duration, launchTime, solarStart, spaceTheme } from './journey';
const count = lapCount * 2;

function screenAngle() {
  return screen.orientation?.angle ?? window.orientation ?? 0;
}

// Project the vertical onto the screen's horizontal axis. This works with
// either end of a tablet pointing left, including landscape-native devices.
function roll({ beta, gamma }) {
  const radians = Math.PI / 180;
  const rotation = screenAngle() * radians;
  const side =
    Math.cos(beta * radians) * Math.sin(gamma * radians) * Math.cos(rotation) +
    Math.sin(beta * radians) * Math.sin(rotation);
  return Math.asin(Math.max(-1, Math.min(1, side))) / radians;
}

function startEngine(
  canvas,
  boards,
  timer,
  progress,
  publish,
  generate,
  { theme, textures, createWorld },
) {
  let drive = newDrive(theme);
  const audio = cockpit();
  const streaks = canvas.parentNode.querySelector('.streaks');
  const dial = canvas.parentNode.querySelector('.dial');
  const header = timer.closest('header');
  let headerBottom = 0;
  const readout = dial.querySelector('b'),
    meter = dial.querySelector('output');
  const game = {
    phase: 'loading',
    stage: 'city',
    round: generate(),
    results: [],
    index: 0,
    motion: 'off',
  };
  let launchS = 0;
  let world,
    frameId,
    previousTime,
    elapsed = 0,
    x = 0,
    lane = 1;
  let neutral = null,
    filtered = 0,
    direction = 0,
    nextStep = 0,
    angle,
    sensorTimer;
  const isTall = () => canvas.clientHeight >= canvas.clientWidth;
  game.tall = isTall();
  game.preferred = game.tall;
  let epoch = 0;
  let settling = 0,
    candidate = 0,
    heldSince = 0;
  function calibrate(delay) {
    neutral = null;
    candidate = direction = 0;
    settling = performance.now() + delay;
  }
  function update(values) {
    if (values.phase && values.phase !== 'running') audio.stop();
    Object.assign(game, values);
    publish({ ...game });
  }
  function shift(step) {
    if (game.phase !== 'running' || game.stage === 'jump') return;
    const target = Math.min(2, Math.max(0, lane + step));
    if (target !== lane) audio.shift(step);
    lane = target;
  }
  function pause() {
    if (game.phase === 'running') update({ phase: 'paused' });
  }
  function play() {
    if (game.phase === 'finished') game.preferred = isTall();
    if (game.preferred !== isTall() || game.motion === 'waiting') return;
    if (game.phase === 'finished') {
      world.reset();
      drive = newDrive(theme);
      elapsed = 0;
      x = 0;
      lane = 1;
      launchS = 0;
      nextStep = 0;
      update({ round: generate(), index: 0, results: [], stage: 'city' });
    }
    calibrate(0);
    previousTime = performance.now();
    audio.start(elapsed);
    update({ phase: 'running' });
  }

  function disableMotion(status) {
    epoch++;
    clearTimeout(sensorTimer);
    window.removeEventListener('deviceorientation', motion);
    direction = 0;
    neutral = null;
    update({ motion: status });
  }
  function motion(e) {
    if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return;
    if (game.motion === 'waiting') {
      clearTimeout(sensorTimer);
      update({ motion: 'on' });
    }
    const now = performance.now();
    const value = roll(e);
    if (angle !== undefined && angle !== screenAngle()) calibrate(450);
    angle = screenAngle();
    if (now < settling) return;
    if (neutral === null) {
      neutral = value;
      filtered = 0;
      return;
    }
    // A large rotation is an orientation gesture, not a request to cross two lanes.
    if (Math.abs(value - neutral) > 32) {
      candidate = direction = 0;
      filtered = 0;
      return;
    }
    filtered = 0.7 * filtered + 0.3 * (value - neutral);
    if (Math.abs(filtered) < 4) direction = 0;
    const intent = Math.abs(filtered) > 10 ? Math.sign(filtered) : 0;
    if (intent !== candidate) {
      candidate = intent;
      heldSince = now;
    }
    if (intent && intent !== direction && now - heldSince >= 110) {
      direction = intent;
      nextStep = 0;
    }
  }
  async function toggleMotion() {
    if (['on', 'waiting'].includes(game.motion)) return disableMotion('off');
    const sensor = window.DeviceOrientationEvent;
    if (!sensor || !window.isSecureContext) return disableMotion('unavailable');
    const request = ++epoch;
    update({ motion: 'waiting' });
    try {
      const permission = sensor.requestPermission ? await sensor.requestPermission() : 'granted';
      if (request !== epoch) return;
      if (permission !== 'granted') return disableMotion('unavailable');
      window.addEventListener('deviceorientation', motion);
      sensorTimer = setTimeout(() => disableMotion('unavailable'), 3000);
    } catch {
      if (request === epoch) disableMotion('unavailable');
    }
  }

  function advance(dt) {
    if (direction && elapsed >= nextStep) {
      shift(direction);
      nextStep = elapsed + 0.55;
    }
    const before = elapsed;
    elapsed = Math.min(duration, elapsed + dt);
    const target = (lane - 1) * laneWidth;
    const step = (Math.sign(target - x) * laneWidth) / 0.35;
    const at = (seconds) =>
      x + Math.sign(step) * Math.min(Math.abs(target - x), Math.abs(step) * seconds);
    const laneAt = (time) => Math.round(at(time - before) / laneWidth) + 1;
    if (game.stage === 'jump' && elapsed >= solarStart) {
      drive = newDrive(spaceTheme, drive);
      calibrate(0);
      nextStep = 0;
      update({ stage: 'space' });
    }
    const localStart = game.stage === 'space' ? solarStart : 0;
    const localTime = elapsed - localStart;
    if (game.stage !== 'jump' && game.index < count && localTime >= drive.gateTime) {
      const selected = laneAt(drive.gateTime + localStart);
      const correct = selected === game.round[game.index].lane;
      const jump = game.index === lapCount - 1;
      if (jump) drive.launchS = launchS = drive.gate;
      drive.answer(correct, (game.index % lapCount) + 1);
      audio.pass(correct);
      if (jump) lane = 1;
      update({
        results: [...game.results, selected],
        index: game.index + 1,
        stage: jump ? 'jump' : game.stage,
      });
    }
    const impact = drive.impact;
    drive.step(localTime, dt, (t) => laneAt(t + localStart));
    if (game.stage === 'jump') {
      const t = elapsed - launchTime;
      // A gradually steepening runway leads to the unsupported ballistic arc.
      const entry = drive.s - launchS;
      drive.s =
        launchS + entry * (1 - Math.min(1, t / 2)) + (37 * t + 7.5 * t * t) * Math.min(1, t / 2);
      drive.boost = Math.min(0.96, t * 0.62);
      if (before < launchTime + 2 && elapsed >= launchTime + 2) audio.launch();
    }
    if (drive.impact && drive.impact !== impact) audio.hit();
    x = at(dt);
    if (elapsed >= duration) update({ phase: 'finished' });
  }

  function draw(now) {
    if (game.phase === 'error') return;
    // The timer has a minimum touch height even on short landscape screens.
    // Cache this layout read so animating signs need no per-frame measurement.
    if (!headerBottom) headerBottom = header.getBoundingClientRect().bottom;

    const dt = Math.max(0, (now - previousTime) / 1000);
    previousTime = now;
    if (game.phase === 'running') {
      // Preserve each crossing when the browser misses several frames.
      let remaining = dt;
      while (remaining > 0 && game.phase === 'running') {
        const step = Math.min(remaining, 1);
        advance(step);
        remaining -= step;
      }
    }
    const s = drive.s;
    if (game.phase === 'running') audio.speed(drive.speed, drive.boost);
    dial.style.setProperty('--needle', -126 + (drive.speed * 252) / maxSpeed + 'deg');
    const rush = Math.max(0, (drive.speed - 85) / (maxSpeed - 85));
    streaks.style.opacity =
      game.phase === 'running' ? Math.min(0.55, rush * 0.25 + drive.boost * 0.45) : 0;
    if (!meter.hidden && canvas.dataset.fps) {
      const reading = canvas.dataset.fps + ' FPS';
      if (meter.textContent !== reading) meter.textContent = reading;
    }
    const speed = String(Math.round(drive.speed));
    if (readout.textContent !== speed) readout.textContent = speed;
    const hazard =
      elapsed < drive.noticeUntil ? 'hit' : drive.obstacle ? String(drive.obstacle.lane) : '';
    if (dial.dataset.state !== hazard) dial.dataset.state = hazard;
    const steering = Math.tanh(((lane - 1) * laneWidth - x) * 0.9);
    const projections = world.draw(
      s,
      x,
      steering,
      drive,
      game.phase === 'running' ? dt : 0,
      elapsed,
    );
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const seconds = Math.ceil(duration - elapsed);
    const clock = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    if (timer.textContent !== clock) timer.textContent = clock;
    progress.style.transform = 'scaleX(' + elapsed / duration + ')';
    // Distant gantries can be hidden by hills or behind the next bend.
    // Give every speed the same reading window, blending into the exact
    // projected lane centers over the last seconds before the line.
    const remaining = drive.gateTime - drive.time;
    const visible = game.stage !== 'jump' && projections && remaining > 0;
    boards.style.visibility = visible ? 'visible' : 'hidden';
    if (visible) {
      const [left, mid, right] = projections;
      const natural = (right[0] - left[0]) / 2;
      const portrait = h >= w;
      const t = Math.min(1, Math.max(0, (4 - remaining) / 3));
      const follow = t * t * (3 - 2 * t);
      const approach = 1 - Math.min(1, remaining / 8);
      const minWidth = portrait
        ? w * (0.255 + approach * 0.055)
        : Math.min(w * 0.151, h * 0.273) * (1 + approach * 0.22);
      const spacing = Math.min((w - 10) / 3, Math.max(natural, minWidth));
      const slope = follow * Math.atan2(right[1] - left[1], right[0] - left[0]);
      const rise = Math.abs(spacing * Math.tan(slope));
      const top = portrait ? h * (theme.signTop ?? 0.256) : Math.max(h * 0.125, headerBottom + 6);
      const bottom = h * (portrait ? 0.505 : 0.438);
      const size = Math.min(spacing * 0.94, h * 0.39, Math.max(1, bottom - top - 2 * rise) / 0.54);
      const margin = spacing + size / 2 + 4;
      const center = Math.max(margin, Math.min(w - margin, w / 2 + (mid[0] - w / 2) * follow));
      const clearance = size * 0.27 + rise;
      const rest = h * (portrait ? (theme.signRest ?? 0.383) : 0.302);
      const y = rest + (mid[1] - rest) * follow;
      const level = Math.max(top + clearance, Math.min(bottom - clearance, y));
      const rail = boards.lastElementChild;
      rail.style.width = spacing * 3.04 + 'px';
      rail.style.height = size * 0.14 + 'px';
      rail.style.transform =
        'translate3d(' +
        center +
        'px,' +
        level +
        'px,0) translate(-50%,-50%) rotate(' +
        slope +
        'rad)';
      boards.style.opacity = Math.min(1, remaining / 0.11);
      for (let i = 0; i < 3; i++) {
        const panel = boards.children[i];
        if (!panel) continue;
        const xx = center + (i - 1) * spacing;
        const yy = level + (xx - center) * Math.tan(slope);
        panel.style.transform = 'translate3d(' + xx + 'px,' + yy + 'px,0) translate(-50%,-50%)';
        panel.style.width = size + 'px';
        const word = game.round[game.index].options[i];
        const chinese = /[\u3400-\u9fff]/.test(word);
        const lines = chinese && word.length > 5 ? 2 : 1;
        panel.style.fontSize = chinese
          ? Math.min(
              size * (lines === 2 ? 0.155 : 0.23),
              (size * 0.87) / Math.ceil(word.length / lines),
            ) + 'px'
          : Math.min(size * 0.235, (size * 1.44) / word.length) + 'px';
      }
    }
    if (game.phase === 'running') frameId = requestAnimationFrame(draw);
  }

  function refresh() {
    if (!world) return;
    cancelAnimationFrame(frameId);
    frameId = requestAnimationFrame(draw);
  }
  function key(e) {
    if (e.repeat || game.phase === 'error') return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      shift(e.key === 'ArrowLeft' ? -1 : 1);
    }
    if (e.key === 'Escape') pause();
    if (e.code === 'Space' && e.target === document.body && world) {
      e.preventDefault();
      if (game.phase === 'running') pause();
      else {
        play();
        refresh();
      }
    }
  }
  function hide() {
    if (document.hidden) pause();
  }
  function resized() {
    headerBottom = 0;
    calibrate(450);
    if (isTall() !== game.tall) {
      pause();
      update({ tall: isTall() });
    }
    refresh();
  }
  window.addEventListener('resize', resized);
  screen.orientation?.addEventListener?.('change', resized);
  window.addEventListener('orientationchange', resized);
  window.addEventListener('keydown', key);
  document.addEventListener('visibilitychange', hide);
  let stopped = false;
  const lost = () => {
    cancelAnimationFrame(frameId);
    update({ phase: 'error' });
  };
  canvas.addEventListener('webglcontextlost', lost);
  textures()
    .then((maps) => {
      if (stopped) {
        Object.values(maps).forEach((map) => map.dispose());
        return;
      }
      world = createWorld(canvas, maps, theme);
      update({ phase: 'ready' });
    })
    .catch((error) => {
      if (stopped) return;
      console.error(error);
      update({ phase: 'error' });
    });
  return {
    shift,
    choose(preferred) {
      update({ preferred });
    },
    pause,
    toggleMotion,
    audio,
    preview() {
      audio.start(elapsed || 26, true);
    },
    refresh,
    play() {
      play();
      refresh();
    },
    stop() {
      stopped = true;
      audio.dispose();
      epoch++;
      canvas.removeEventListener('webglcontextlost', lost);
      world?.dispose();
      cancelAnimationFrame(frameId);
      clearTimeout(sensorTimer);
      window.removeEventListener('resize', resized);
      screen.orientation?.removeEventListener?.('change', resized);
      window.removeEventListener('orientationchange', resized);
      window.removeEventListener('keydown', key);
      window.removeEventListener('deviceorientation', motion);
      document.removeEventListener('visibilitychange', hide);
    },
  };
}

const generate = () => newRound(count);
export default function Game({ onBack, race }) {
  const { Brand, Credits, theme } = race;
  const { lang, toggleLang } = useI18n();
  const zh = lang === 'zh-TW';
  const [state, publish] = useState({ phase: 'loading', index: 0, results: [], round: [] });
  const { phase, motion, round, index, results } = state;
  const engine = useRef(null),
    canvas = useRef(null),
    boards = useRef(null),
    timer = useRef(null),
    progress = useRef(null);
  useEffect(() => {
    engine.current = startEngine(
      canvas.current,
      boards.current,
      timer.current,
      progress.current,
      publish,
      generate,
      race,
    );
    return () => engine.current.stop();
  }, [race]);
  useEffect(() => {
    if (phase === 'ready') engine.current.refresh();
  }, [phase]);
  const current = state.stage === 'jump' ? null : round[index];
  const score = results.filter((lane, i) => round[i].lane === lane).length;
  const mismatch = state.tall !== state.preferred;
  const running = phase === 'running',
    finished = phase === 'finished';
  const [showFps, setShowFps] = useState(false);
  const [feedback, setFeedback] = useState(false);
  useEffect(() => {
    if (index === 0) {
      setFeedback(false);
      return;
    }
    setFeedback(true);
    const id = setTimeout(() => setFeedback(false), 1550);
    return () => clearTimeout(id);
  }, [index]);
  const previous = round[index - 1];
  const correct = previous && previous.lane === results[index - 1];
  const motionText = {
    off: zh ? '啟用傾斜' : 'Enable tilt',
    on: zh ? '傾斜已開' : 'Tilt on',
    waiting: zh ? '感應中…' : 'Checking…',
    unavailable: zh ? '改用方向鍵' : 'Use arrows',
  }[motion];

  return (
    <main
      data-stage={state.stage || 'city'}
      className={'game ' + phase + (theme.className ? ' ' + theme.className : '')}
    >
      <canvas ref={canvas} />
      <div className="shade" />
      <div className="sunGlare" aria-hidden="true" />
      <div className="streaks" aria-hidden="true" />
      <div ref={boards} className="boards" aria-live="polite">
        {current?.options.map((word, i) => (
          <div key={i} className="sign">
            <span className={/[\u3400-\u9fff]/.test(word) ? 'gloss' : ''}>{word}</span>
            <ArrowDown strokeWidth={3.4} />
          </div>
        ))}
        <div className="rail" />
      </div>
      <div className="dial">
        <button
          className="meterSwitch"
          aria-label={zh ? '顯示每秒畫格數' : 'Show FPS'}
          aria-pressed={showFps}
          onClick={() => setShowFps(!showFps)}
        />
        <output hidden={!showFps}>… FPS</output>
        <svg viewBox="0 0 120 120">
          {Array.from({ length: 51 }, (_, i) => (
            <g key={i} transform={'rotate(' + (-126 + i * 5.04) + ' 60 60)'}>
              <path
                d={i % 10 ? 'M60 7v4' : 'M60 7v8'}
                stroke={i >= 40 ? '#ff7947' : '#fff'}
                strokeWidth={i % 10 ? 1 : 2.5}
              />
              {i % 10 === 0 && (
                <text x="60" y="24" transform={'rotate(' + (126 - i * 5.04) + ' 60 22)'}>
                  {5 * i}
                </text>
              )}
            </g>
          ))}
          <path className="needle" d="M57 61L60 8L63 61Z" fill="#ff643d" />
          <circle cx="60" cy="60" r="4" fill="#ffeab1" />
        </svg>
        <b>{startSpeed}</b>
        <small>{state.stage === 'space' ? theme.unit : 'km/h'}</small>
        <div className="hazard">
          <span>⚠</span>
          <i />
          <i />
          <i />
        </div>
        <div className="impact">{zh ? '撞擊減速' : 'Impact'}</div>
      </div>
      <header>
        {onBack && !running ? (
          <button className="backArena" onClick={onBack}>
            <ArrowLeftCircle />
            {zh ? '競技殿堂' : 'Arena'}
          </button>
        ) : Brand ? (
          <Brand stage={state.stage} index={Math.min(index, count - 1) % lapCount} zh={zh} />
        ) : (
          <div className="brand">
            <i /> SUNSET <b>CITY</b>
          </div>
        )}
        <div className="stats">
          <Timer />
          <strong ref={timer}>
            {Math.floor(duration / 60)}:{String(duration % 60).padStart(2, '0')}
          </strong>
          <em />
          <Flag />
          <strong>
            {score}
            <small> / {count}</small>
          </strong>
        </div>
        <Mixer
          engine={engine}
          zh={zh}
          running={running}
          disabled={phase === 'loading' || phase === 'error'}
        />
        {running ? (
          <button
            className="mini"
            onClick={() => engine.current.pause()}
            aria-label={zh ? '暫停' : 'Pause'}
          >
            <Pause fill="currentColor" />
          </button>
        ) : (
          <button className="mini" onClick={toggleLang}>
            {zh ? 'EN' : '中'}
          </button>
        )}
      </header>
      <div className="progress">
        <div ref={progress} />
      </div>
      {current && !feedback && (
        <aside>
          <div className="label">
            {zh ? '第 ' + (index + 1) + ' 題' : 'QUESTION ' + (index + 1)} <span>/ {count}</span>
          </div>
          <div className="sentence">
            {current.question.split(/_+/).map((part, i) => (
              <span key={i}>
                {i > 0 && <u />}
                {part}
              </span>
            ))}
          </div>
        </aside>
      )}
      {feedback && previous && !finished && (
        <aside aria-live="polite" className={correct ? 'right' : 'wrong'}>
          <div className="label">
            {correct ? <Check /> : <X />}
            {correct
              ? (zh ? '答對 +' : 'Correct +') + correctGain
              : zh
                ? '正解 · 減速'
                : 'Answer · Slow'}
          </div>
          <div className="sentence">{previous.answer}</div>
        </aside>
      )}
      {(running || phase === 'ready') &&
        [-1, 1].map((dir) => (
          <button
            key={dir}
            className={'steer ' + (dir < 0 ? 'leftKey' : 'rightKey')}
            disabled={!running}
            aria-label={dir < 0 ? (zh ? '左移' : 'Left') : zh ? '右移' : 'Right'}
            onPointerDown={(e) => {
              e.preventDefault();
              engine.current.shift(dir);
            }}
            onClick={(e) => {
              if (e.detail === 0) engine.current.shift(dir);
            }}
          >
            {dir < 0 ? <ArrowLeft /> : <ArrowRight />}
          </button>
        ))}
      {phase === 'paused' && <div className="pauseText">{zh ? '暫停中' : 'Paused'}</div>}
      {(phase === 'ready' || phase === 'paused') && (
        <section className="start">
          <button
            className="action"
            disabled={mismatch || motion === 'waiting'}
            onClick={() => engine.current.play()}
          >
            <Play fill="currentColor" />
            {mismatch
              ? state.preferred
                ? zh
                  ? '請轉直向'
                  : 'Rotate upright'
                : zh
                  ? '請轉橫向'
                  : 'Rotate sideways'
              : phase === 'ready'
                ? zh
                  ? '開始駕駛'
                  : 'Start race'
                : zh
                  ? '繼續駕駛'
                  : 'Resume'}
            <ChevronRight />
          </button>
          <div className="help">
            {motion === 'on'
              ? zh
                ? '起跑時拿穩裝置，左右傾斜換道'
                : 'Hold steady at the start, then tilt to steer'
              : theme.instructions
                ? theme.instructions[zh ? 0 : 1]
                : zh
                  ? '左右換道，避開路障，穿過正確答案'
                  : 'Dodge barriers and drive under the answer'}
          </div>
          <div className="setup">
            <div className="orient">
              {[true, false].map((tall) => (
                <button
                  key={String(tall)}
                  aria-pressed={state.preferred === tall}
                  onClick={() => engine.current.choose(tall)}
                >
                  <Tablet style={{ transform: tall ? 'none' : 'rotate(90deg)' }} />
                  {tall ? (zh ? '直向' : 'Portrait') : zh ? '橫向' : 'Landscape'}
                </button>
              ))}
            </div>
            <button
              className="tilt"
              aria-pressed={motion === 'on'}
              onClick={() => engine.current.toggleMotion()}
            >
              <Tablet />
              {motionText}
            </button>
          </div>
        </section>
      )}
      {Credits && (phase === 'ready' || phase === 'paused' || finished) && <Credits zh={zh} />}
      {finished && (
        <section className="result">
          <div className="label">
            <Flag />
            {zh ? '抵達終點' : 'FINISH'}
          </div>
          <h1>
            {score} / {count}
          </h1>
          <div className="reviews">
            {round.map((q, i) => (
              <div className="review" key={i}>
                {results[i] === q.lane ? <Check color="#47e6be" /> : <X color="#ff806c" />}
                <div>{q.review || q.question.replace(/_+/, q.answer)}</div>
              </div>
            ))}
          </div>
          <button className="action" onClick={() => engine.current.play()}>
            <RotateCcw />
            {zh ? '再跑一次' : 'Race again'}
          </button>
        </section>
      )}
      {(phase === 'loading' || phase === 'error') && (
        <div className="loading">
          {phase === 'error' ? (
            <button onClick={() => location.reload()}>
              {zh ? '載入失敗，點此重試' : 'Load failed · Retry'}
            </button>
          ) : (
            (theme.name ?? 'SUNSET CITY')
          )}
        </div>
      )}
    </main>
  );
}
