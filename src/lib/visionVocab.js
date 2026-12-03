// 사진 인식에 쓰는 이름표 목록 — 앱의 재료·레시피와, 앱에 아직 없는 흔한 재료·요리.
// 이 목록의 영어 문장을 scripts/build-vision-embeds.mjs 가 미리 숫자(임베딩)로 바꿔
// src/data/visionEmbeds.json 에 저장해 둡니다. 휴대폰은 사진 쪽 모델만 받으면 됩니다.
// 목록을 고치면 `npm run vision:embeds` 로 다시 만들어 주세요.
import { RECIPES } from '../data/recipes';
import { PACK } from '../data/recipePack';
import { PICK_ITEMS, shortName } from './market';
import { tIn } from '../i18n';

// 사진으로 보기 어렵거나 헷갈리기 쉬운 재료는 뺌 (양념·육수·가루·삶은 면 종류 등)
const SKIP_ING = new Set(['broth', 'beef_broth', 'starch', 'salt', 'sugar', 'sesame', 'perilla_powder', 'curry', 'red_pepper', 'soy_milk', 'dongchimi', 'jangajji', 'multigrain', 'oil', 'vinegar']);

// 사진에서 보이는 모습에 맞춘 영어 이름 (사전 번역이 '다진 마늘'처럼 손질된 모양이면 바꿔 줌)
const ING_EN = {
  garlic: 'garlic', green_onion: 'green onions (scallions)', noodle: 'thin wheat noodles', buckwheat: 'buckwheat soba noodles',
  kalguksu: 'fresh knife-cut noodles', rice_cake: 'sliced white rice cakes', glass_noodle: 'glass noodles', ramen: 'instant ramen noodles',
  pork: 'raw pork meat', beef: 'raw beef meat', chicken_breast: 'raw chicken breast', chicken_thigh: 'raw chicken thighs',
  mushroom: 'oyster mushrooms and shiitake mushrooms', tuna: 'canned tuna', shrimp: 'peeled shrimp', clam: 'clams',
  pollock: 'whole pollock fish', flatfish: 'flounder fish', mackerel: 'mackerel fish', kimchi: 'napa cabbage kimchi', napa: 'napa cabbage',
  radish: 'korean white radish', perilla: 'perilla leaves', chives: 'garlic chives', laver: 'roasted seaweed sheets (gim)', miyeok: 'dried seaweed (miyeok)',
  tofu: 'a block of tofu', soft_tofu: 'soft tofu', fishcake: 'korean fish cakes (eomuk)', mandu: 'frozen dumplings', danmuji: 'yellow pickled radish',
  kkakdugi: 'cubed radish kimchi', siraegi: 'dried radish greens', gondre: 'cooked gondre greens', young_radish: 'young radish greens (yeolmu)',
  acorn_jelly: 'acorn jelly (dotorimuk)', dried_anchovy: 'dried small anchovies', dried_pollock: 'dried shredded pollock', fish_roe: 'flying fish roe',
  sea_snail: 'canned sea snails', crab_stick: 'imitation crab sticks', dried_tofu: 'dried tofu sheets', fried_tofu: 'fried tofu pouches',
  rice: 'a bowl of cooked white rice', bread: 'whole wheat bread', sweet_potato: 'sweet potatoes', pumpkin: 'kabocha squash', zucchini: 'korean zucchini',
  doenjang: 'korean soybean paste', gochujang: 'red chili paste (gochujang)', soy: 'a bottle of soy sauce', sesame_oil: 'a bottle of sesame oil',
};

// 앱 재료 DB에는 없지만 흔히 찍을 재료. ref가 있으면 앱의 그 재료로 처리, 없으면 '새 재료'
export const EXTRA_INGS = [
  { ko: '삼겹살', en: 'raw pork belly slices', ref: 'pork', cat: '육류' },
  { ko: '통닭', en: 'a whole raw chicken', ref: 'chicken_thigh', cat: '육류' },
  { ko: '양송이버섯', en: 'button mushrooms', ref: 'mushroom', cat: '버섯' },
  { ko: '팽이버섯', en: 'enoki mushrooms', ref: 'mushroom', cat: '버섯' },
  { ko: '새송이버섯', en: 'king oyster mushrooms', ref: 'mushroom', cat: '버섯' },
  { ko: '통마늘', en: 'whole garlic bulbs', ref: 'garlic', cat: '채소' },
  { ko: '연근', en: 'lotus root', ref: null, cat: '채소' },
  { ko: '고추', en: 'green chili peppers', ref: null, cat: '채소' },
  { ko: '상추', en: 'lettuce leaves', ref: null, cat: '채소' },
  { ko: '미나리', en: 'water dropwort (minari)', ref: null, cat: '채소' },
  { ko: '고사리', en: 'cooked bracken fern shoots (gosari)', ref: null, cat: '채소' },
  { ko: '도라지', en: 'bellflower root (doraji)', ref: null, cat: '채소' },
  { ko: '옥수수', en: 'corn on the cob', ref: null, cat: '곡류' },
  { ko: '생강', en: 'ginger root', ref: null, cat: '채소' },
  { ko: '배', en: 'korean pear', ref: null, cat: '과일' },
  { ko: '귤', en: 'mandarin oranges', ref: null, cat: '과일' },
  { ko: '딸기', en: 'strawberries', ref: null, cat: '과일' },
  { ko: '포도', en: 'grapes', ref: null, cat: '과일' },
  { ko: '감', en: 'persimmons', ref: null, cat: '과일' },
  { ko: '꽁치', en: 'pacific saury fish', ref: null, cat: '수산물' },
  { ko: '갈치', en: 'hairtail fish (cutlassfish)', ref: null, cat: '수산물' },
  { ko: '홍합', en: 'mussels', ref: null, cat: '수산물' },
  { ko: '전복', en: 'abalone', ref: null, cat: '수산물' },
  { ko: '꽃게', en: 'blue crab', ref: null, cat: '수산물' },
  { ko: '햄', en: 'sliced ham', ref: null, cat: '육류' },
  { ko: '소시지', en: 'sausages', ref: null, cat: '육류' },
];

// 앱 레시피에 아직 없는 흔한 요리 — 고르면 '레시피 만들기'(이름으로 초안)로 이어짐
export const EXTRA_DISHES = [
  ['삼계탕', 'samgyetang, korean ginseng chicken soup'], ['갈비찜', 'galbi-jjim, braised beef short ribs'], ['잡채', 'japchae, stir-fried glass noodles with vegetables'],
  ['김치전', 'kimchi pancake'], ['해물파전', 'seafood green onion pancake'], ['부대찌개', 'budae-jjigae, army stew'], ['감자탕', 'gamjatang, pork bone soup'],
  ['설렁탕', 'seolleongtang, milky ox bone soup'], ['갈비탕', 'galbitang, short rib soup'], ['순대', 'sundae, korean blood sausage'], ['족발', 'jokbal, braised pig trotters'],
  ['삼겹살구이', 'grilled pork belly'], ['짜장면', 'jajangmyeon, black bean sauce noodles'], ['짬뽕', 'jjamppong, spicy seafood noodle soup'], ['탕수육', 'tangsuyuk, sweet and sour pork'],
  ['피자', 'pizza'], ['스테이크', 'beef steak'], ['햄버거', 'hamburger'], ['샌드위치', 'sandwich'], ['샐러드', 'green salad'],
  ['호박죽', 'pumpkin porridge'], ['떡갈비', 'tteok-galbi, grilled short rib patties'], ['제육볶음', 'jeyuk-bokkeum, spicy stir-fried pork'],
  ['오징어볶음', 'spicy stir-fried squid'], ['낙지볶음', 'spicy stir-fried octopus'], ['멸치볶음', 'stir-fried dried anchovies'], ['계란말이', 'korean rolled omelette'],
  ['생선구이', 'grilled whole fish'], ['갈치조림', 'braised hairtail fish'], ['어묵탕', 'fish cake soup'], ['수제비', 'sujebi, hand-torn dough soup'],
  ['비빔냉면', 'bibim naengmyeon, spicy cold noodles'], ['육개장', 'yukgaejang, spicy beef soup'], ['카레라이스', 'curry rice'], ['볶음밥', 'fried rice'],
  ['나물 반찬', 'korean seasoned vegetable side dishes (namul)'], ['죽', 'rice porridge'],
];

// 음식이 아닌 사진을 걸러 내는 이름표
export const OTHER_LABELS = ['a person', 'a room interior', 'a document with text', 'a dog or a cat', 'a street outside', 'an empty table', 'a screenshot of a phone'];

const clean = (s) => (s || '').replace(/\s*[(（][^)）]*[)）]/g, '').replace(/\s+/g, ' ').trim();

// 이름표: { kind: 'ing'|'dish'|'other', ko, en, ref(재료 id·레시피 id·null), cat }
export function buildLabels() {
  const out = [];
  for (const i of PICK_ITEMS) {
    if (SKIP_ING.has(i.id)) continue;
    const en = ING_EN[i.id] || clean(tIn(i.name, 'en'));
    if (!en) continue;
    out.push({ kind: 'ing', ko: shortName(i.name), en, ref: i.id, cat: i.cat });
  }
  for (const x of EXTRA_INGS) out.push({ kind: 'ing', ko: x.ko, en: x.en, ref: x.ref, cat: x.cat });

  const seen = new Set();
  for (const r of [...RECIPES, ...PACK]) {
    if (seen.has(r.id) || r.isCustom) continue;
    seen.add(r.id);
    const en = clean(tIn(r.title, 'en'));
    if (!en) continue;
    out.push({ kind: 'dish', ko: r.title, en, ref: r.id });
  }
  const titles = [...RECIPES, ...PACK].map((r) => r.title.replace(/\s/g, ''));
  for (const [ko, en] of EXTRA_DISHES) {
    // 이미 앱 레시피 이름과 같은 요리면 뺌 (그 레시피가 대신 잡힘)
    if (titles.some((tt) => tt === ko.replace(/\s/g, ''))) continue;
    out.push({ kind: 'dish', ko, en, ref: null });
  }
  for (const en of OTHER_LABELS) out.push({ kind: 'other', ko: '', en, ref: null });
  return out;
}

// 이름표 하나를 여러 문장으로 (문장마다 숫자로 바꾼 뒤 평균을 내면 더 잘 맞음)
export function promptsFor(l) {
  if (l.kind === 'ing') return [`a photo of ${l.en}.`, `a photo of raw ${l.en}, a food ingredient.`, `fresh ${l.en} on a kitchen counter.`];
  if (l.kind === 'dish') return [`a photo of ${l.en}, a type of food.`, `a photo of a bowl or plate of ${l.en}.`, `a close-up photo of ${l.en}, a home-cooked meal.`];
  return [`a photo of ${l.en}.`];
}
