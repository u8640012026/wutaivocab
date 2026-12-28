function integer(value, low, high, fallback) {
  return Number.isInteger(value) && value >= low && value <= high ? value : fallback;
}

export function roundOptions(item, defaults = {}) {
  return {
    seconds: integer(item.seconds, 10, 90, integer(defaults.duration, 10, 90, 30)),
    read: integer(item.read, 3, 15, 7), blanks: integer(item.blanks, 0, 18, 14),
    copies: item.copies === 1 ? 1 : 2,
    threshold: [0.4, 0.45, 0.55, 0.7].includes(item.threshold) ? item.threshold : 0.45,
    buzz: (item.buzz ?? defaults.buzz) === true,
    weight: integer(item.weight, 1, 3, 1), double: item.double === true,
    frenzy: item.frenzy === true,
  };
}

export function cleanCard(item, defaults = {}) {
  if (!item || !Array.isArray(item.options) || item.options.length !== 4) return null;
  const options = item.options.map(v => String(v || '').trim());
  const zh = String(item.zh || '').trim(), en = String(item.en || zh).trim();
  if (!zh || !en || Math.max(zh.length, en.length) > 150 || !Number.isInteger(item.answer)
    || item.answer < 0 || item.answer > 3 || new Set(options.map(v=>v.toLowerCase())).size !== 4
    || options.some(value => !value || value.length > 24)) return null;
  return { zh, en, options, answer: item.answer, direction: item.direction === true,
    letters: Number.isInteger(item.grade) ? [1, 2].includes(item.grade) : typeof item.letters === 'boolean' ? item.letters : options.every(v=>/^[A-Za-z]$/.test(v)),
    ...roundOptions(item, defaults) };
}

export function validateDeck(deck, defaults) {
  if (!Array.isArray(deck) || deck.length < 10 || deck.length > 60) return null;
  const clean = deck.map(item => cleanCard(item, defaults));
  return clean.every(Boolean) ? clean : null;
}

// Edits are limited to unplayed questions. The active round keeps its original rules.
export function editDeck(room, msg) {
  const { deck, phase, index } = room;
  const first = index + (['lobby','ready'].includes(phase) ? 0 : 1);
  const i = msg.index;
  if (phase === 'finished' || !Number.isInteger(i) || i < first || i >= deck.length) return false;
  if (msg.op === 'rules') {
    if (!msg.rules || typeof msg.rules !== 'object') return false;
    const changes = roundOptions({ ...deck[i], ...msg.rules });
    for (let k=i;k<(msg.all ? deck.length : i+1);k++) {
      const { double, frenzy, weight } = deck[k];
      Object.assign(deck[k], changes, k===i ? {} : { double, frenzy, weight });
    }
  } else if (msg.op === 'order') {
    if (!Number.isInteger(msg.to) || msg.to < first || msg.to >= deck.length) return false;
    deck.splice(msg.to,0,deck.splice(i,1)[0]);
  } else if (msg.op === 'remove' && deck.length > 10) {
    deck.splice(i,1);
  } else if (msg.op === 'replace' || (msg.op === 'insert' && deck.length < 60)) {
    const card = cleanCard(msg.card);
    if (!card) return false;
    deck.splice(i,msg.op==='insert' ? 0 : 1,card);
  } else if (msg.op === 'bank' && Array.isArray(msg.deck) && msg.deck.length <= 60) {
    const clean = validateDeck([...deck.slice(0,i), ...msg.deck]);
    if (!clean) return false;
    room.deck = clean;
  } else return false;
  room.revision++;
  return true;
}
