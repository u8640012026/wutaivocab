import { useRef } from 'react';
import { Orbit, Info, X } from 'lucide-react';
import { createWorld, textures, cityTheme } from './journey';

const PLANET_NAMES = [
  ['太陽', 'Sun'],
  ['水星', 'Mercury'],
  ['金星', 'Venus'],
  ['地球', 'Earth'],
  ['火星', 'Mars'],
  ['木星', 'Jupiter'],
  ['土星', 'Saturn'],
  ['天王星', 'Uranus'],
  ['海王星', 'Neptune'],
  ['冥王星 · 矮行星', 'Pluto · Dwarf planet'],
];

function FlightBrand({ index, zh, stage }) {
  if (stage !== 'space') {
    return (
      <div className="solarBrand">
        <span className="wordmark">
          <Orbit />
          SUNSET<b>CITY</b>
        </span>
        <span className="station">
          <strong>
            {stage === 'jump' ? (zh ? '飛向太陽' : 'Liftoff') : zh ? '夕陽之城' : 'City'}
          </strong>
        </span>
      </div>
    );
  }
  const [chinese, english] = PLANET_NAMES[Math.min(PLANET_NAMES.length - 1, Math.max(0, index))];
  return (
    <div className="solarBrand">
      <span className="wordmark">
        <Orbit /> SOLAR<b>RUN</b>
      </span>
      <span className="station" key={index}>
        <strong>{zh ? chinese : english}</strong>
        {zh && <small>{english}</small>}
      </span>
    </div>
  );
}

function FlightCredits({ zh }) {
  const modal = useRef(null);
  const title = zh ? '追日飛行 · 素材與說明' : 'Sunset to Space · Credits';
  return (
    <>
      <button className="info" aria-label={title} onClick={() => modal.current.showModal()}>
        <Info />
      </button>
      <dialog ref={modal} onKeyDown={(e) => e.stopPropagation()}>
        <button aria-label={zh ? '關閉' : 'Close'} onClick={() => modal.current.close()}>
          <X />
        </button>
        <h2>{title}</h2>
        <p>
          {zh
            ? '夕陽之城 10 題，接著自動飛越斷橋，進入太陽系 10 題。全程 3 分 26 秒，速度與分數接續計算。'
            : '10 city questions, an automatic jump, then 10 solar system questions. Speed and score carry over.'}
        </p>
        <p>
          Afterglow × Solar Flight · Sound
          <br />
          City textures · Poly Haven CC0
        </p>
        <p>
          {zh
            ? '用方向鍵、螢幕按鈕或傾斜換道。穿過正確路標加 15，答錯減 20，撞上障礙減 10。點速度表查看 FPS。'
            : 'Steer with arrows, touch or tilt. Correct +15, wrong −20, impact −10. Tap the speedometer for FPS.'}
        </p>
        <p>
          <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noreferrer">
            Solar System Scope
          </a>{' '}
          ·{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>
          <br />
          Sun, planets, Moon, rings, stars.
        </p>
        <p>
          <a
            href="https://science.nasa.gov/photojournal/pluto-in-extended-color/"
            target="_blank"
            rel="noreferrer"
          >
            Pluto · PIA19956
          </a>{' '}
          · NASA/JHUAPL/SwRI.
        </p>
      </dialog>
    </>
  );
}

export const flightRace = {
  Brand: FlightBrand,
  Credits: FlightCredits,
  createWorld,
  textures,
  theme: {
    name: 'SUNSET TO SPACE',
    className: 'solar',
    unit: 'c',
    ...cityTheme,
    signTop: 0.34,
    signRest: 0.43,
    instructions: ['夕陽之城 10 題　→　太陽系 10 題', 'Sunset City × 10  →  Solar Run × 10'],
  },
};
