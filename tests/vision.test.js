import { describe, it, expect } from 'vitest';
import data from '../src/data/visionEmbeds.json';
import { decodeEmbeds, similarities, interpret } from '../src/lib/vision';
import { buildLabels } from '../src/lib/visionVocab';
import { RECIPE_BY_ID } from '../src/data/recipes';
import { PACK_BY_ID } from '../src/data/recipePack';
import { ING } from '../src/data/ingredients';

describe('사진 인식 이름표', () => {
  const labels = decodeEmbeds(data);

  it('저장된 숫자가 지금 이름표 목록과 맞음 (목록을 고쳤으면 npm run vision:embeds)', () => {
    const now = buildLabels().map((l) => `${l.kind}|${l.ko}|${l.ref || ''}`);
    expect(data.labels.map((l) => `${l.kind}|${l.ko}|${l.ref || ''}`)).toEqual(now);
  });

  it('풀어낸 벡터는 길이 1', () => {
    for (const l of labels.slice(0, 20)) expect(Math.hypot(...l.v)).toBeCloseTo(1, 3);
  });

  it('이름표가 가리키는 레시피·재료가 앱에 있음', () => {
    for (const l of labels) {
      if (l.kind === 'dish' && l.ref) expect(RECIPE_BY_ID[l.ref] || PACK_BY_ID[l.ref]).toBeTruthy();
      if (l.kind === 'ing' && l.ref) expect(ING[l.ref]).toBeTruthy();
    }
  });

  it('이름표와 같은 벡터의 사진이면 그 요리를 1등으로 고름', () => {
    const target = labels.find((l) => l.ref === 'kimchi_stew');
    const r = interpret(similarities(target.v, labels), labels);
    expect(r.kind).toBe('dish');
    expect(r.dishes[0].ref).toBe('kimchi_stew');
  });

  it('재료 사진이면 재료 후보를 골라 두고, 같은 앱 재료로 이어지는 이름은 하나로', () => {
    const target = labels.find((l) => l.kind === 'ing' && l.ref === 'tofu');
    const r = interpret(similarities(target.v, labels), labels);
    expect(r.kind).toBe('ing');
    expect(r.ings[0].ref).toBe('tofu');
    expect(r.ings[0].pre).toBe(true);
    const refs = r.ings.filter((x) => x.ref).map((x) => x.ref);
    expect(new Set(refs).size).toBe(refs.length);
  });

  it('앱에 없는 재료는 ref 없이 새 재료로 나옴', () => {
    const target = labels.find((l) => l.kind === 'ing' && l.ko === '연근');
    const r = interpret(similarities(target.v, labels), labels);
    expect(r.ings[0]).toMatchObject({ ko: '연근' });
    expect(r.ings[0].ref).toBeUndefined();
  });
});
