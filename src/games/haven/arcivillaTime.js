/**
 * ArciVilla (陶境) — Independent World Time & Real-Date Season Engine
 *
 * Dual-track design:
 *  - Compressed 6-hour town day (4 full cycles per real 24h day):
 *      00:00–01:00 -> deep_night (靜 / Quiet, 1h = 4h equiv)
 *      01:00–02:00 -> dawn       (朝 / Dawn,  1h = 4h equiv)
 *      02:00–04:00 -> day        (晝 / Day,   2h = 8h equiv)
 *      04:00–05:00 -> golden     (暮 / Dusk,  1h = 4h equiv)
 *      05:00–06:00 -> evening    (夜 / Night, 1h = 4h equiv)
 *    This gives students in daytime school hours (08:00–16:00) natural exposure
 *    to Day, Dusk, Night, and Dawn in a single day!
 *  - Real-world calendar date drives Season, Moon Phase, and gentle Holiday accents.
 */

export const TOWN_DAY_MS = 6 * 60 * 60 * 1000; // 6 real hours = 1 town day

export const TIME_PHASE_ORDER = ['dawn', 'day', 'golden', 'evening', 'deep_night'];

/**
 * Compute current ArciVilla phase from a real Date.
 */
export function getWorldTimeState(now = new Date()) {
  const msSinceMidnight =
    now.getHours() * 3600000 +
    now.getMinutes() * 60000 +
    now.getSeconds() * 1000 +
    now.getMilliseconds();

  const cyclePos = ((msSinceMidnight % TOWN_DAY_MS) / TOWN_DAY_MS) * 6; // [0, 6)
  let phase = 'day';
  if (cyclePos < 1) {
    phase = 'deep_night';
  } else if (cyclePos < 2) {
    phase = 'dawn';
  } else if (cyclePos < 4) {
    phase = 'day';
  } else if (cyclePos < 5) {
    phase = 'golden';
  } else {
    phase = 'evening';
  }

  return {
    phase,
    cyclePos,
    season: getRealWorldSeason(now),
    moonPhase: getMoonPhase(now),
    holiday: getRealWorldHoliday(now),
  };
}

/**
 * Taiwan-friendly meteorological seasons driven by real calendar month.
 */
export function getRealWorldSeason(now = new Date()) {
  const m = now.getMonth() + 1; // 1..12
  if (m >= 2 && m <= 4) return 'spring';
  if (m >= 5 && m <= 8) return 'summer';
  if (m >= 9 && m <= 11) return 'autumn';
  return 'winter';
}

/**
 * Approximate moon phase [0..1) where 0 = New Moon, 0.5 = Full Moon.
 * Reference known New Moon: 2000-01-06 18:14 UTC.
 */
export function getMoonPhase(now = new Date()) {
  const synodicDays = 29.53058867;
  const refMs = Date.UTC(2000, 0, 6, 18, 14, 0);
  const days = (now.getTime() - refMs) / 86400000;
  const mod = ((days % synodicDays) + synodicDays) % synodicDays;
  return mod / synodicDays;
}

/**
 * Subtle seasonal/holiday mood key (zero invasive popups).
 */
export function getRealWorldHoliday(now = new Date()) {
  const m = now.getMonth() + 1;
  const d = now.getDate();
  if (m === 12 && d >= 18 && d <= 28) return 'christmas';
  if ((m === 1 && d >= 20) || (m === 2 && d <= 12)) return 'lunar_new_year';
  if (m === 9 && d >= 15 && d <= 25) return 'mid_autumn';
  return null;
}
