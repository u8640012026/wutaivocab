import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowDown,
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
import { I18nProvider, useI18n } from '../../context/I18nContext';
import { ThemeProvider } from '../../context/ThemeContext';
import { createWorld, textures } from './world';
import { distanceAt, duration, gates, laneWidth, newRound } from './course';
import './style.css';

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

function startEngine(canvas, boards, timer, progress, publish) {
  const game = { phase: 'loading', round: newRound(), results: [], index: 0, motion: 'off' };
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
  let epoch = 0;
  function update(values) {
    Object.assign(game, values);
    publish({ ...game });
  }
  function shift(step) {
    if (game.phase !== 'running') return;
    lane = Math.min(2, Math.max(0, lane + step));
  }
  function pause() {
    if (game.phase === 'running') update({ phase: 'paused' });
  }
  function play() {
    if (game.phase === 'finished') {
      elapsed = 0;
      x = 0;
      lane = 1;
      update({ round: newRound(), index: 0, results: [] });
    }
    neutral = null;
    direction = 0;
    previousTime = performance.now();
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
    const value = roll(e);
    if (neutral === null || angle !== screenAngle()) {
      angle = screenAngle();
      neutral = value;
      filtered = 0;
      direction = 0;
    }
    filtered = 0.7 * filtered + 0.3 * (value - neutral);
    if (Math.abs(filtered) < 4) direction = 0;
    if (Math.abs(filtered) > 10 && Math.sign(filtered) !== direction) {
      direction = Math.sign(filtered);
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
    const line = gates[game.index];
    if (line !== undefined && distanceAt(elapsed) >= line) {
      // Sample the car at the crossing instant even if this frame was delayed.
      const offset = 8 + 10 * game.index - before;
      const selected = Math.round(at(offset) / laneWidth) + 1;
      update({ results: [...game.results, selected], index: game.index + 1 });
    }
    x = at(dt);
    if (elapsed >= duration) update({ phase: 'finished' });
  }

  function draw(now) {
    if (game.phase === 'error') return;
    if (canvas.clientHeight >= canvas.clientWidth) pause();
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
    const s = distanceAt(elapsed);
    const steering = Math.tanh(((lane - 1) * laneWidth - x) * 0.9);
    const projections = world.draw(s, x, steering, game.index);
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const clock = '0:' + String(Math.ceil(duration - elapsed)).padStart(2, '0');
    if (timer.textContent !== clock) timer.textContent = clock;
    progress.style.transform = 'scaleX(' + elapsed / duration + ')';
    const gap = gates[game.index] - s;
    const visible = projections && gap < 88;
    boards.style.visibility = visible ? 'visible' : 'hidden';
    if (visible) {
      const [left, mid, right] = projections;
      const natural = (right[0] - left[0]) / 2;
      const spacing = Math.max(natural, Math.min(w * 0.122, h * 0.194) * (1.2 - gap / 235));
      const size = Math.min(spacing * 0.94, h * 0.39);
      const center = mid[0];
      const slope = Math.atan2(right[1] - left[1], right[0] - left[0]);
      const rail = boards.lastElementChild;
      rail.style.width = spacing * 3.04 + 'px';
      rail.style.height = size * 0.14 + 'px';
      rail.style.transform =
        'translate3d(' + center + 'px,' + mid[1] + 'px,0) translate(-50%,-50%) rotate(' + slope + 'rad)';
      boards.style.opacity = Math.min(1, (88 - gap) / 20, gap / 2.4);
      for (let i = 0; i < 3; i++) {
        const panel = boards.children[i];
        if (!panel) continue;
        const xx = projections[i][0] + (i - 1) * (spacing - natural);
        const yy = mid[1] + (xx - center) * Math.tan(slope);
        panel.style.transform = 'translate3d(' + xx + 'px,' + yy + 'px,0) translate(-50%,-50%)';
        panel.style.width = size + 'px';
        panel.style.fontSize =
          Math.min(size * 0.23, (size * 1.42) / game.round[game.index].options[i].length) + 'px';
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
  window.addEventListener('resize', refresh);
  window.addEventListener('keydown', key);
  document.addEventListener('visibilitychange', hide);
  canvas.addEventListener('webglcontextlost', () => update({ phase: 'error' }));
  textures()
    .then((maps) => {
      world = createWorld(canvas, maps);
      update({ phase: 'ready' });
    })
    .catch((error) => {
      console.error(error);
      update({ phase: 'error' });
    });
  return {
    shift,
    pause,
    toggleMotion,
    refresh,
    play() {
      play();
      refresh();
    },
    stop() {
      cancelAnimationFrame(frameId);
      clearTimeout(sensorTimer);
      window.removeEventListener('resize', refresh);
      window.removeEventListener('keydown', key);
      window.removeEventListener('deviceorientation', motion);
      document.removeEventListener('visibilitychange', hide);
    },
  };
}

function Game() {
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
    );
    return () => engine.current.stop();
  }, []);
  useEffect(() => {
    if (phase === 'ready') engine.current.refresh();
  }, [phase]);
  const current = round[index];
  const score = results.filter((lane, i) => round[i].lane === lane).length;
  const running = phase === 'running',
    finished = phase === 'finished';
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
    unavailable: zh ? '感應不可用，請用方向鍵' : 'Use arrows · tilt unavailable',
  }[motion];

  return (
    <main className={'game ' + phase}>
      <canvas ref={canvas} />
      <div className="shade" />
      <div ref={boards} className="boards" aria-live="polite">
        {current?.options.map((word, i) => (
          <div key={i} className="sign">
            <span>{word}</span>
            <ArrowDown strokeWidth={3.4} />
          </div>
        ))}
        <div className="rail" />
      </div>
      <header>
        <div className="brand">
          <i /> SKYLINE <b>RUN</b>
        </div>
        <div className="stats">
          <Timer />
          <strong ref={timer}>0:30</strong>
          <em />
          <Flag />
          <strong>
            {score}
            <small> / 3</small>
          </strong>
        </div>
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
            {zh ? '第 ' + (index + 1) + ' 題' : 'QUESTION ' + (index + 1)} <span>/ 3</span>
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
            {correct ? (zh ? '答對了！' : 'Correct!') : zh ? '正確答案' : 'Answer'}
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
          <button className="action" onClick={() => engine.current.play()}>
            <Play fill="currentColor" />
            {phase === 'ready' ? (zh ? '開始駕駛' : 'Start race') : zh ? '繼續駕駛' : 'Resume'}
            <ChevronRight />
          </button>
          <div className="help">
            {motion === 'on'
              ? zh
                ? '起跑時拿穩平板，左右傾斜換道'
                : 'Hold steady at the start, then tilt to steer'
              : zh
                ? '左右鍵換道，穿過正確答案'
                : 'Change lanes to pass under the answer'}
          </div>
          <button
            className="tilt"
            aria-pressed={motion === 'on'}
            onClick={() => engine.current.toggleMotion()}
          >
            <Tablet />
            {motionText}
          </button>
        </section>
      )}
      {finished && (
        <section className="result">
          <div className="label">
            <Flag />
            {zh ? '抵達終點' : 'FINISH'}
          </div>
          <h1>{score} / 3</h1>
          {round.map((q, i) => (
            <div className="review" key={i}>
              {results[i] === q.lane ? <Check color="#47e6be" /> : <X color="#ff806c" />}
              <div>{q.question.replace(/_+/, q.answer)}</div>
            </div>
          ))}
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
            'SKYLINE RUN'
          )}
        </div>
      )}
      <div className="rotate">
        <Tablet size={44} />
        {zh ? '請將平板橫放' : 'Rotate to landscape'}
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  <ThemeProvider>
    <I18nProvider>
      <Game />
    </I18nProvider>
  </ThemeProvider>,
);
