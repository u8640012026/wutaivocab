const NUMBER_WORDS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen',
  'nineteen', 'twenty',
];
const NUMERALS = new Map([
  ...NUMBER_WORDS.map((word, index) => [word, String(index)]),
  ['thirty', '30'], ['forty', '40'], ['fifty', '50'], ['sixty', '60'], ['seventy', '70'],
  ['eighty', '80'], ['ninety', '90'], ['hundred', '100'], ['one hundred', '100'],
]);

// Existing Pre-A1 vocabulary illustrations, indexed by their public filenames.
const ILLUSTRATIONS = new Set([
  'apple', 'arm', 'bag', 'ball', 'banana', 'baseball', 'bat', 'beach', 'bear', 'bed',
  'bell', 'bicycle', 'bird', 'blackboard', 'boat', 'book', 'bookstore', 'box', 'bread', 'bus',
  'cake', 'candy', 'cap', 'car', 'carrot', 'cat', 'chair', 'cheese', 'chicken', 'chocolate',
  'cinema', 'clock', 'cloud', 'computer', 'cook', 'cookie', 'cow', 'crayon', 'cup', 'desk',
  'doctor', 'dog', 'doll', 'door', 'dress', 'duck', 'ear', 'egg', 'elephant', 'eraser',
  'eye', 'face', 'farm', 'farmer', 'fish', 'flag', 'flower', 'foot', 'frog', 'giraffe',
  'glasses', 'glue', 'grape', 'grass', 'guitar', 'hair', 'hamburger', 'hand', 'hat', 'head',
  'hippo', 'horse', 'hospital', 'ice_cream', 'jacket', 'juice', 'kite', 'lamp', 'leg', 'library',
  'lion', 'marker', 'milk', 'monkey', 'moon', 'motorcycle', 'mountain', 'mouse', 'mouth', 'noodles',
  'nose', 'notebook', 'nurse', 'orange', 'pants', 'paper', 'park', 'pen', 'pencil', 'piano',
  'pig', 'pilot', 'pizza', 'plane', 'plate', 'playground', 'police_officer', 'potato', 'rabbit', 'rain',
  'rainbow', 'restaurant', 'rice', 'river', 'robot', 'ruler', 'sandwich', 'school', 'scissors', 'sea',
  'sheep', 'shoe', 'skirt', 'smile', 'snake', 'snowman', 'soccer', 'sock', 'sofa', 'spider',
  'star', 'student', 'sun', 'supermarket', 'table', 'taxi', 'tea', 'teacher', 'teeth', 'tennis',
  'tiger', 'tomato', 'train', 'tree', 'truck', 'tshirt', 'umbrella', 'watch', 'water', 'window',
  'zebra', 'zoo',
]);

const VECTOR_ILLUSTRATIONS = new Set([
  'apple', 'bag', 'banana', 'bear', 'bicycle', 'bird', 'boat', 'book', 'bread', 'bus',
  'cake', 'cap', 'car', 'cat', 'chair', 'cookie', 'desk', 'dog', 'duck', 'egg',
  'elephant', 'eraser', 'exit_sign', 'fish', 'grape', 'hat', 'ice_cream', 'jacket', 'library', 'milk',
  'monkey', 'orange', 'park', 'pen', 'pencil', 'pig', 'pizza', 'playground', 'rabbit', 'rainy_girl',
  'restaurant', 'ruler', 'school', 'scissors', 'shoe', 'train', 'tshirt', 'umbrella', 'water', 'zoo',
]);

const ALTERNATE_FILENAMES = {
  bike: 'bicycle',
  't-shirt': 'tshirt',
  feet: 'foot',
  buses: 'bus',
  sandwiches: 'sandwich',
  tomatoes: 'tomato',
  potatoes: 'potato',
};

const TEACHING_LINE_ART = new Set(['koala', 'turtle']);

export function resolveWordVisual(word) {
  const english = String(word?.en || '').toLowerCase().trim().replace(/[!?.]+$/g, '');
  const fallbackZh = word?.zh || word?.en || '—';
  const numeral = NUMERALS.get(english);
  if (numeral) return { numeral, fallbackZh };

  const slug = Object.hasOwn(ALTERNATE_FILENAMES, english) ? ALTERNATE_FILENAMES[english] : english.replace(/[\s-]+/g, '_');
  const singular = slug.endsWith('s') ? slug.slice(0, -1) : '';
  const teachingArt = [slug, singular].find((name) => TEACHING_LINE_ART.has(name));
  if (teachingArt) return { image: `/assets/teaching/lineart/${teachingArt}.svg`, fallbackZh };

  for (const name of [slug, singular]) {
    if (VECTOR_ILLUSTRATIONS.has(name)) return { image: `/assets/exam/preA1/${name}.svg`, fallbackZh };
    if (ILLUSTRATIONS.has(name)) return { image: `/assets/exam/preA1/${name}.png`, fallbackZh };
  }
  return { image: null, fallbackZh };
}
