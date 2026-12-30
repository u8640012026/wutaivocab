import { useRef, useState, useEffect } from 'react';
import { Volume2, VolumeX, Play, Pause, Music2, AudioLines, X } from 'lucide-react';
import { savedMix } from './cockpit';
import './mixer.css';

export default function Mixer({ engine, zh, running, disabled }) {
  const [levels, setLevels] = useState(savedMix);
  const [preview, setPreview] = useState(false);
  const popup = useRef(null);
  const resume = useRef(false);
  const muted = useRef({ music: 38, effects: 70 });
  const label = zh ? '音量設定' : 'Audio settings';
  const silent = levels.music === 0 && levels.effects === 0;
  function set(channel, value) {
    const next = { ...levels, [channel]: value };
    setLevels(next);
    engine.current.audio.mix(next);
  }
  function toggle(channel) {
    if (levels[channel]) muted.current[channel] = levels[channel];
    set(channel, levels[channel] ? 0 : muted.current[channel]);
  }
  function open() {
    resume.current = running;
    if (running) {
      engine.current.pause();
      engine.current.preview();
      setPreview(true);
    }
    popup.current.showModal();
  }
  function close() {
    engine.current?.audio.stop();
    setPreview(false);
    if (resume.current && !document.hidden) engine.current?.play();
    resume.current = false;
  }
  useEffect(() => {
    function hide() {
      if (document.hidden && popup.current?.open) {
        resume.current = false;
        engine.current?.audio.stop();
        popup.current.close();
      }
    }
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, [engine]);
  return (
    <>
      <button
        className="sound"
        disabled={disabled}
        title={label}
        aria-label={label}
        aria-haspopup="dialog"
        onClick={open}
      >
        {silent ? <VolumeX /> : <Volume2 />}
      </button>
      <dialog
        ref={popup}
        className="mixPanel"
        aria-label={label}
        onClose={close}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <div className="mixTitle">
          <strong>{label}</strong>
          <button aria-label={zh ? '關閉' : 'Close'} onClick={() => popup.current.close()}>
            <X />
          </button>
        </div>
        <button
          className="audition"
          onClick={() => {
            if (preview) engine.current.audio.stop();
            else engine.current.preview();
            setPreview(!preview);
          }}
        >
          {preview ? <Pause /> : <Play />}
          <span>
            {preview ? (zh ? '停止試聽' : 'Stop preview') : zh ? '試聽混音' : 'Preview mix'}
          </span>
          <small>SUNSET TO SPACE</small>
        </button>
        {['music', 'effects'].map((channel, i) => {
          const title = i ? (zh ? '遊戲音效' : 'Effects') : zh ? '背景音樂' : 'Music';
          const Icon = i ? AudioLines : Music2;
          return (
            <div key={channel} className="mixRow">
              <label htmlFor={'solar-' + channel}>
                <Icon />
                {title}
              </label>
              <output>{levels[channel]}%</output>
              <input
                type="range"
                id={'solar-' + channel}
                min="0"
                max="100"
                step="1"
                value={levels[channel]}
                onChange={(e) => set(channel, Number(e.target.value))}
                onPointerUp={() => {
                  if (preview && i) engine.current.audio.shift(1);
                }}
              />
              <button
                onClick={() => toggle(channel)}
                aria-pressed={!levels[channel]}
                aria-label={(zh ? '靜音' : 'Mute ') + title}
              >
                {levels[channel] ? <Volume2 /> : <VolumeX />}
              </button>
            </div>
          );
        })}
      </dialog>
    </>
  );
}
