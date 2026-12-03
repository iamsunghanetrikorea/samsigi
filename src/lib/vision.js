// 사진으로 재료·요리 알아보기 — 기기(브라우저) 안에서만 동작하는 MobileCLIP 사진 모델.
// 사진은 밖으로 보내지 않습니다. 처음 한 번 사진 모델(약 46MB)을 Hugging Face에서 받아 브라우저에 저장해 두고,
// 이름표 쪽 숫자(src/data/visionEmbeds.json)는 앱에 미리 들어 있습니다.

export const MODEL_ID = 'Xenova/mobileclip_s0';
export const MODEL_MB = 46;

// 이름표 숫자 풀기: base64 Int8 → 이름표마다 Float32Array(길이 1)
export function decodeEmbeds(data) {
  const bin = typeof atob === 'function' ? atob(data.vec) : Buffer.from(data.vec, 'base64').toString('binary');
  const q = new Int8Array(bin.length);
  for (let i = 0; i < bin.length; i++) q[i] = (bin.charCodeAt(i) << 24) >> 24;
  return data.labels.map((l, i) => {
    const v = new Float32Array(data.dim);
    let n = 0;
    for (let j = 0; j < data.dim; j++) { v[j] = q[i * data.dim + j] / data.scale; n += v[j] * v[j]; }
    n = Math.sqrt(n) || 1;
    for (let j = 0; j < data.dim; j++) v[j] /= n;
    return { ...l, v };
  });
}

// 사진 숫자와 이름표마다의 닮은 정도(코사인 × 100)
export function similarities(imageVec, labels) {
  return labels.map((l) => {
    let s = 0;
    for (let j = 0; j < imageVec.length; j++) s += imageVec[j] * l.v[j];
    return s * 100;
  });
}

const softmax = (xs) => {
  const m = Math.max(...xs);
  const e = xs.map((x) => Math.exp(x - m));
  const z = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / z);
};

// 점수를 풀이: 요리 사진인지 재료 사진인지, 그리고 후보 목록
// 돌려주는 값: { kind: 'dish'|'ing'|'other', dishes: [{ko, ref, share}], ings: [{ko, ref, cat, share, pre}] }
export function interpret(sims, labels, { maxDishes = 5, maxIngs = 8 } = {}) {
  const p = softmax(sims);
  const mass = { dish: 0, ing: 0, other: 0 };
  labels.forEach((l, i) => { mass[l.kind] += p[i]; });
  const kind = mass.other > 0.5 ? 'other' : mass.dish >= mass.ing ? 'dish' : 'ing';

  const pick = (k, keyOf, max) => {
    const best = new Map();
    labels.forEach((l, i) => {
      if (l.kind !== k) return;
      const key = keyOf(l);
      const cur = best.get(key);
      if (!cur || p[i] > cur.p) best.set(key, { ...l, p: p[i] });
    });
    const total = mass[k] || 1;
    return [...best.values()].sort((a, b) => b.p - a.p).slice(0, max)
      .map(({ v, p: pp, kind: _k, ...rest }) => ({ ...rest, share: pp / total }));
  };
  const dishes = pick('dish', (l) => l.ko, maxDishes);
  // 같은 앱 재료로 이어지는 이름(예: 양송이·팽이 → 버섯)은 하나로
  const ings = pick('ing', (l) => l.ref || l.ko, maxIngs);
  // 처음부터 골라 둘 재료: 꽤 닮은 것들(최대 4개), 하나도 없으면 1등만
  let pre = ings.filter((x) => x.share >= 0.15).slice(0, 4);
  if (!pre.length && ings.length) pre = [ings[0]];
  const preSet = new Set(pre);
  return { kind, mass, dishes, ings: ings.map((x) => ({ ...x, pre: preSet.has(x) })) };
}

// ── 브라우저에서 모델 불러오기 ──
let loading = null;
let labelsCache = null;

async function loadLabels() {
  if (!labelsCache) labelsCache = decodeEmbeds((await import('../data/visionEmbeds.json')).default);
  return labelsCache;
}

// onProgress(0~1): 모델 파일 내려받는 정도 (이미 받아 두었으면 바로 1)
export function loadVision(onProgress) {
  if (!loading) {
    loading = (async () => {
      const tf = await import('@huggingface/transformers');
      tf.env.allowLocalModels = false;
      const seen = {};
      const progress_callback = (e) => {
        if (e.status === 'progress' && e.total) {
          seen[e.file] = [e.loaded, e.total];
          const [a, b] = Object.values(seen).reduce((s, [l, tt]) => [s[0] + l, s[1] + tt], [0, 0]);
          onProgress?.(b ? a / b : 0);
        }
      };
      const [processor, model, labels] = await Promise.all([
        tf.AutoProcessor.from_pretrained(MODEL_ID),
        tf.CLIPVisionModelWithProjection.from_pretrained(MODEL_ID, { dtype: 'fp32', device: 'wasm', progress_callback }),
        loadLabels(),
      ]);
      onProgress?.(1);
      return { tf, processor, model, labels };
    })();
    loading.catch(() => { loading = null; }); // 실패하면 다음에 다시 시도
  }
  return loading;
}

// 사진 파일(Blob) → 풀이 결과
export async function analyzePhoto(blob, onProgress) {
  const { tf, processor, model, labels } = await loadVision(onProgress);
  const image = await tf.RawImage.fromBlob(blob);
  const out = await model(await processor(image));
  const vec = out.image_embeds.normalize().data;
  return interpret(similarities(vec, labels), labels);
}
