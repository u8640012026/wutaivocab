import * as course from './course';
import { useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { Orbit, Info, X } from 'lucide-react';
import { I18nProvider } from '../../context/I18nContext';
import { ThemeProvider } from '../../context/ThemeContext';
import Game from '../skyline/Game';
import { createWorld } from './world';
import { textures } from './planets';
import '../skyline/style.css';
import './solar.css';

const names = [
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

function Brand({ index, zh }) {
  const [chinese, english] = names[index];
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
function Credits({ zh }) {
  const modal = useRef(null);
  const title = zh ? '太陽系之旅 · 素材與說明' : 'Solar Run · Credits';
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
            ? '用方向鍵、螢幕按鈕或傾斜換道。穿過正確路標加 15，答錯減 20，撞上岩石減 10。點速度表查看 FPS。'
            : 'Steer with arrows, touch or tilt. Correct +15, wrong −20, rock impact −10. Tap the speedometer for FPS.'}
        </p>
        <p>
          {zh
            ? 'c 代表光速倍數，僅作遊戲刻度。天體大小、相距距離、衛星外觀與飛行時間均經藝術調整。'
            : 'Speed in multiples of light speed (c) is fictional. Sizes, distances, satellite features and travel times are stylized.'}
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
          Sun, planets, Moon, rings, stars. Resized, compressed, tinted and shaded. Selected maps
          adapted for moons.
        </p>
        <p>
          <a
            href="https://science.nasa.gov/photojournal/pluto-in-extended-color/"
            target="_blank"
            rel="noreferrer"
          >
            Pluto · PIA19956
          </a>{' '}
          · NASA/Johns Hopkins University Applied Physics Laboratory/Southwest Research Institute.
          Extended color, with simulated fill for unmapped regions.
        </p>
      </dialog>
    </>
  );
}
const race = {
  Brand,
  Credits,
  createWorld,
  textures,
  theme: {
    name: 'SOLAR RUN',
    className: 'solar',
    unit: 'c',
    course,
    pace: 2.65,
    vehicle: { paint: 0xd9f4ff },
    signTop: 0.34,
    signRest: 0.43,
    instructions: [
      '左右換道，避開隕石，穿過正確答案',
      'Change lanes, dodge rocks and drive under the answer',
    ],
  },
};
createRoot(document.getElementById('root')).render(
  <ThemeProvider>
    <I18nProvider>
      <Game race={race} />
    </I18nProvider>
  </ThemeProvider>,
);
