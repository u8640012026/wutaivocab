/**
 * Phonics Jump! 聽音左右跳 — 全冊發音池與單元對比字庫
 * 支援：
 * 1. 依目前單元自動推薦對比音（含 2 音對立與 3～4 音多組單元）
 * 2. 教師自由從全字庫挑選任意「左發音 vs 右發音」跨單元對決
 */

export const PHONICS_SOUND_POOL = [
  // Book 3 Consonants
  { id: 'b-', label: 'b-', group: '子音 Consonants', words: ['big', 'box', 'bag', 'bed', 'bus', 'bat', 'boy', 'bug'] },
  { id: 'p-', label: 'p-', group: '子音 Consonants', words: ['pig', 'pen', 'pot', 'pan', 'pet', 'pin', 'pop', 'pie'] },
  { id: 'd-', label: 'd-', group: '子音 Consonants', words: ['dog', 'dad', 'dig', 'dot', 'day', 'duck', 'desk', 'door'] },
  { id: 't-', label: 't-', group: '子音 Consonants', words: ['top', 'ten', 'tub', 'toy', 'tea', 'two', 'tree', 'tiger'] },
  { id: 'g-', label: 'g-', group: '子音 Consonants', words: ['go', 'got', 'gum', 'gap', 'gas', 'goat', 'girl', 'game'] },
  { id: 'c-', label: 'c-', group: '子音 Consonants', words: ['cat', 'cup', 'cap', 'can', 'cut', 'cow', 'car', 'cake'] },
  { id: 'v-', label: 'v-', group: '子音 Consonants', words: ['van', 'vet', 'vest', 'vase', 'very', 'vine', 'vote', 'view'] },
  { id: 'f-', label: 'f-', group: '子音 Consonants', words: ['fan', 'fat', 'fig', 'fox', 'fun', 'fish', 'five', 'frog'] },
  { id: 'z-', label: 'z-', group: '子音 Consonants', words: ['zoo', 'zip', 'zig', 'zag', 'zero', 'zone', 'zoom', 'zebra'] },
  { id: 's-', label: 's-', group: '子音 Consonants', words: ['sun', 'sit', 'sad', 'six', 'see', 'sea', 'sock', 'soap'] },
  { id: 'm-', label: 'm-', group: '子音 Consonants', words: ['map', 'mat', 'man', 'men', 'mom', 'milk', 'moon', 'mouse'] },
  { id: 'n-', label: 'n-', group: '子音 Consonants', words: ['nap', 'net', 'nut', 'nine', 'nose', 'name', 'neck', 'nest'] },

  // Book 2 CVC Rimes
  { id: '-ad', label: '-ad', group: '短母音字群 CVC', words: ['bad', 'dad', 'had', 'mad', 'sad', 'pad', 'lad', 'glad'] },
  { id: '-at', label: '-at', group: '短母音字群 CVC', words: ['bat', 'cat', 'fat', 'hat', 'mat', 'pat', 'rat', 'sat'] },
  { id: '-ed', label: '-ed', group: '短母音字群 CVC', words: ['bed', 'fed', 'led', 'red', 'wed', 'shed', 'sled'] },
  { id: '-et', label: '-et', group: '短母音字群 CVC', words: ['bet', 'get', 'jet', 'let', 'met', 'net', 'pet', 'wet'] },
  { id: '-ig', label: '-ig', group: '短母音字群 CVC', words: ['big', 'dig', 'fig', 'jig', 'pig', 'wig', 'twig'] },
  { id: '-ick', label: '-ick', group: '短母音字群 CVC', words: ['kick', 'lick', 'nick', 'pick', 'sick', 'tick', 'quick'] },
  { id: '-op', label: '-op', group: '短母音字群 CVC', words: ['cop', 'hop', 'mop', 'pop', 'top', 'shop', 'stop'] },
  { id: '-ot', label: '-ot', group: '短母音字群 CVC', words: ['cot', 'dot', 'got', 'hot', 'lot', 'not', 'pot'] },
  { id: '-ub', label: '-ub', group: '短母音字群 CVC', words: ['cub', 'hub', 'pub', 'rub', 'sub', 'tub', 'club'] },
  { id: '-ut', label: '-ut', group: '短母音字群 CVC', words: ['but', 'cut', 'gut', 'hut', 'nut', 'rut', 'shut'] },

  // Book 4 Short vs Long Vowels
  { id: '-a-', label: '短母音 a', group: '短/長母音 Vowels', words: ['cap', 'hat', 'mad', 'tap', 'can', 'man', 'pan', 'rat'] },
  { id: '-a_e', label: '長母音 a_e', group: '短/長母音 Vowels', words: ['cape', 'hate', 'made', 'tape', 'cane', 'cake', 'name', 'lake'] },
  { id: '-e-', label: '短母音 e', group: '短/長母音 Vowels', words: ['bed', 'red', 'ten', 'pen', 'met', 'pet', 'net', 'wet'] },
  { id: 'ee', label: '長母音 ee/ea', group: '短/長母音 Vowels', words: ['bee', 'see', 'tea', 'sea', 'tree', 'feet', 'meet', 'seat'] },
  { id: '-i-', label: '短母音 i', group: '短/長母音 Vowels', words: ['bit', 'kit', 'fin', 'pin', 'hid', 'rid', 'win', 'sit'] },
  { id: '-i_e', label: '長母音 i_e', group: '短/長母音 Vowels', words: ['bite', 'kite', 'fine', 'pine', 'hide', 'ride', 'time', 'wine'] },
  { id: '-o-', label: '短母音 o', group: '短/長母音 Vowels', words: ['hop', 'mop', 'not', 'rob', 'rod', 'cod', 'cop', 'box'] },
  { id: '-o_e', label: '長母音 o_e', group: '短/長母音 Vowels', words: ['hope', 'home', 'note', 'robe', 'rode', 'code', 'bone', 'nose'] },
  { id: '-u-', label: '短母音 u', group: '短/長母音 Vowels', words: ['cub', 'cut', 'tub', 'hug', 'bug', 'cup', 'sun', 'run'] },
  { id: '-u_e', label: '長母音 u_e', group: '短/長母音 Vowels', words: ['cube', 'cute', 'tube', 'huge', 'june', 'tune', 'mule', 'flute'] },

  // Book 6 Digraphs
  { id: '-ng', label: '-ng', group: '複合子音 Digraphs', words: ['king', 'ring', 'sing', 'wing', 'song', 'long', 'bang', 'hang'] },
  { id: '-nk', label: '-nk', group: '複合子音 Digraphs', words: ['pink', 'sink', 'link', 'wink', 'bank', 'tank', 'thank', 'drink'] },
  { id: 'wh', label: 'wh', group: '複合子音 Digraphs', words: ['what', 'when', 'where', 'white', 'whale', 'wheel', 'whip'] },
  { id: 'ph', label: 'ph', group: '複合子音 Digraphs', words: ['phone', 'photo', 'graph', 'elephant', 'dolphin', 'trophy'] },
  { id: 'th-vless', label: 'th (無聲)', group: '複合子音 Digraphs', words: ['thin', 'thick', 'think', 'three', 'thank', 'math', 'bath', 'tooth'] },
  { id: 'th-voiced', label: 'th (有聲)', group: '複合子音 Digraphs', words: ['this', 'that', 'them', 'then', 'they', 'there', 'mother', 'father'] },
  { id: 'ch', label: 'ch', group: '複合子音 Digraphs', words: ['chip', 'chop', 'chat', 'chin', 'chick', 'chair', 'cheese', 'lunch'] },
  { id: 'sh', label: 'sh', group: '複合子音 Digraphs', words: ['ship', 'shop', 'shut', 'shin', 'sheep', 'shoe', 'fish', 'wash'] },

  // Book 7 R-controlled & Diphthongs
  { id: 'ar', label: 'ar', group: 'R控制/雙母音', words: ['car', 'far', 'jar', 'star', 'park', 'dark', 'farm', 'arm'] },
  { id: 'or', label: 'or', group: 'R控制/雙母音', words: ['for', 'fork', 'corn', 'born', 'horn', 'port', 'short', 'horse'] },
  { id: 'ir-ur', label: 'ir / ur / er', group: 'R控制/雙母音', words: ['bird', 'girl', 'shirt', 'turn', 'burn', 'nurse', 'her', 'teacher'] },
  { id: 'oi-oy', label: 'oi / oy', group: 'R控制/雙母音', words: ['boy', 'toy', 'joy', 'coin', 'join', 'oil', 'soil', 'point'] },
  { id: 'ou-ow', label: 'ou / ow', group: 'R控制/雙母音', words: ['out', 'cow', 'now', 'how', 'owl', 'house', 'mouse', 'cloud'] },

  // Book 8 Blends (4-sound groups!)
  { id: 'pl-', label: 'pl-', group: '複合音 Blends', words: ['plan', 'play', 'plus', 'plug', 'plum', 'plate', 'plane', 'plant'] },
  { id: 'bl-', label: 'bl-', group: '複合音 Blends', words: ['black', 'blue', 'blow', 'blog', 'block', 'blend', 'bless', 'blank'] },
  { id: 'cl-', label: 'cl-', group: '複合音 Blends', words: ['clap', 'clip', 'club', 'clam', 'clay', 'class', 'clean', 'clock'] },
  { id: 'gl-', label: 'gl-', group: '複合音 Blends', words: ['glad', 'glass', 'glow', 'glue', 'globe', 'glove', 'glide', 'gloom'] },
  { id: 'cr-', label: 'cr-', group: '複合音 Blends', words: ['crab', 'crib', 'crop', 'cross', 'cry', 'crow', 'cream', 'crown'] },
  { id: 'gr-', label: 'gr-', group: '複合音 Blends', words: ['grab', 'gram', 'gray', 'green', 'grin', 'grip', 'grow', 'grass'] },
  { id: 'tr-', label: 'tr-', group: '複合音 Blends', words: ['tree', 'trip', 'trap', 'tram', 'try', 'train', 'truck', 'treat'] },
  { id: 'dr-', label: 'dr-', group: '複合音 Blends', words: ['drag', 'drip', 'drop', 'drum', 'dry', 'draw', 'dress', 'drink'] },
  { id: 'sw-', label: 'sw-', group: '複合音 Blends', words: ['swim', 'swan', 'swap', 'sweet', 'sweep', 'swing', 'switch'] },
  { id: 'sp-', label: 'sp-', group: '複合音 Blends', words: ['spin', 'spot', 'spat', 'speak', 'speed', 'spell', 'spoon', 'sport'] },
  { id: 'st-', label: 'st-', group: '複合音 Blends', words: ['star', 'stop', 'step', 'stem', 'stick', 'stone', 'stand'] },
  { id: 'sk-', label: 'sk-', group: '複合音 Blends', words: ['ski', 'sky', 'skip', 'skin', 'skirt', 'skate', 'skill', 'skull'] },
];

export const UNIT_SOUND_GROUPS = {
  '1-0': ['b-', 'c-', 'd-'],
  '1-1': ['f-', 'g-', 'm-'],
  '1-2': ['n-', 'p-', 's-'],
  '1-3': ['p-', 't-', 's-'],
  '1-4': ['v-', 'z-', 'm-'],
  '2-0': ['-ad', '-at'],
  '2-1': ['-ed', '-et'],
  '2-2': ['-ig', '-ick'],
  '2-3': ['-op', '-ot'],
  '2-4': ['-ub', '-ut'],
  '3-0': ['b-', 'p-'],
  '3-1': ['d-', 't-'],
  '3-2': ['g-', 'c-'],
  '3-3': ['v-', 'f-'],
  '3-4': ['z-', 's-'],
  '4-0': ['-a-', '-a_e'],
  '4-1': ['-e-', 'ee'],
  '4-2': ['-i-', '-i_e'],
  '4-3': ['-o-', '-o_e'],
  '4-4': ['-u-', '-u_e'],
  '5-0': ['-a-', '-a_e'],
  '5-1': ['-e-', 'ee'],
  '5-2': ['-i-', '-i_e'],
  '5-3': ['-o-', '-o_e'],
  '5-4': ['-u-', '-u_e'],
  '6-0': ['-ng', '-nk'],
  '6-1': ['wh', 'ph'],
  '6-2': ['th-vless', 'th-voiced'],
  '6-3': ['ch', 'sh'],
  '6-4': ['ch', 'sh', 'th-vless', 'wh'],
  '7-0': ['ar', 'or'],
  '7-1': ['ir-ur', 'ar'],
  '7-2': ['ar', 'or'],
  '7-3': ['oi-oy', 'ou-ow'],
  '7-4': ['ou-ow', 'oi-oy'],
  '8-0': ['pl-', 'bl-', 'cl-', 'gl-'],
  '8-1': ['cr-', 'gr-', 'tr-', 'dr-'],
  '8-2': ['sw-', 'sp-', 'st-', 'sk-'],
  '8-3': ['-a-', '-e-', '-i-', '-o-', '-u-'],
  '8-4': ['-a_e', 'ee', '-i_e', '-o_e', '-u_e'],
};

export function getSoundById(id) {
  return PHONICS_SOUND_POOL.find((s) => s.id === id) || PHONICS_SOUND_POOL[0];
}

export function resolveUnitSoundCandidates(book, unit) {
  const key = `${String(book ?? '')}-${String(unit ?? '')}`;
  const ids = UNIT_SOUND_GROUPS[key];
  if (Array.isArray(ids) && ids.length >= 2) {
    return ids.map(getSoundById);
  }
  const byBookKey = Object.keys(UNIT_SOUND_GROUPS).find((k) => k.startsWith(`${String(book ?? '')}-`));
  if (byBookKey) {
    return UNIT_SOUND_GROUPS[byBookKey].map(getSoundById);
  }
  return [getSoundById('b-'), getSoundById('p-')];
}
