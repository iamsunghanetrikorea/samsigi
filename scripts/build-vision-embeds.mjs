// 사진 인식 이름표의 영어 문장을 MobileCLIP 글 모델로 미리 숫자(임베딩)로 바꿔 저장합니다.
// 실행: npm run vision:embeds  (처음 한 번 모델을 내려받습니다)
// 결과: src/data/visionEmbeds.json — 앱은 이 파일과 사진 모델만으로 인식합니다.
import { writeFileSync } from 'node:fs';
import { AutoTokenizer, CLIPTextModelWithProjection } from '@huggingface/transformers';
import { buildLabels, promptsFor } from '../src/lib/visionVocab.js';

export const MODEL_ID = 'Xenova/mobileclip_s0';

const labels = buildLabels();
const tokenizer = await AutoTokenizer.from_pretrained(MODEL_ID);
const model = await CLIPTextModelWithProjection.from_pretrained(MODEL_ID, { dtype: 'fp32' });

const embed = async (texts) => {
  const inputs = tokenizer(texts, { padding: 'max_length', truncation: true });
  return (await model(inputs)).text_embeds.normalize().tolist();
};

let dim = 0;
const vecs = [];
for (const l of labels) {
  const rows = await embed(promptsFor(l));
  dim = rows[0].length;
  const avg = new Array(dim).fill(0);
  for (const r of rows) r.forEach((x, i) => { avg[i] += x; });
  const n = Math.hypot(...avg);
  vecs.push(avg.map((x) => x / n));
}

// 길이 1인 벡터를 8비트 정수로 줄여 저장 (용량 1/4, 점수 차이는 무시할 만큼 작음)
// 가장 큰 성분이 127이 되도록 키워 저장하고, 앱에서 같은 값으로 다시 나눔
const maxAbs = vecs.flat().reduce((m, x) => Math.max(m, Math.abs(x)), 0);
const SCALE = Math.floor(127 / maxAbs);
const q = new Int8Array(labels.length * dim);
vecs.forEach((v, i) => v.forEach((x, j) => { q[i * dim + j] = Math.round(x * SCALE); }));

const out = {
  model: MODEL_ID, dim, scale: SCALE,
  labels: labels.map(({ kind, ko, ref, cat }) => ({ kind, ko, ...(ref ? { ref } : {}), ...(cat ? { cat } : {}) })),
  vec: Buffer.from(q.buffer).toString('base64'),
};
writeFileSync(new URL('../src/data/visionEmbeds.json', import.meta.url), JSON.stringify(out));
console.log(`이름표 ${labels.length}개 (재료 ${labels.filter((l) => l.kind === 'ing').length}, 요리 ${labels.filter((l) => l.kind === 'dish').length}), ${dim}차원 저장`);
