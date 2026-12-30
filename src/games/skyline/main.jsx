import { createRoot } from 'react-dom/client';
import { I18nProvider } from '../../context/I18nContext';
import { ThemeProvider } from '../../context/ThemeContext';
import Game from './Game';
import { cityRace } from './cityRace';
import './style.css';

createRoot(document.getElementById('root')).render(
  <ThemeProvider>
    <I18nProvider>
      <Game race={cityRace} />
    </I18nProvider>
  </ThemeProvider>,
);
