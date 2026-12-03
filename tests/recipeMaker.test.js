import { describe, it, expect } from 'vitest';
import { makeRecipe } from '../src/lib/recipeMaker';
import { syncCustom } from '../src/data/recipePack';
import { RECIPES, RECIPE_BY_ID } from '../src/data/recipes';
import { ING } from '../src/data/ingredients';

describe('메뉴 이름으로 레시피 만들기', () => {
  const names = ['김치찌개', '제육덮밥', '김치볶음밥', '소고기미역국', '감자전', '고등어조림', '짜장면', '토마토 파스타', '떡볶이', '계란말이', '아무거나'];
  it.each(names)('%s: 재료는 모두 식재료 DB에 있고 순서가 있다', (n) => {
    const r = makeRecipe(n);
    expect(r.items.length).toBeGreaterThan(2);
    for (const [id, g] of r.items) { expect(ING[id], id).toBeTruthy(); expect(g).toBeGreaterThan(0); }
    expect(r.steps.length).toBeGreaterThanOrEqual(3);
    expect(r.meals.length).toBeGreaterThan(0);
    expect(new Set(r.items.map(([id]) => id)).size).toBe(r.items.length);
  });
  it('요리 종류와 주재료를 알아본다', () => {
    expect(makeRecipe('김치찌개').category).toBe('찌개');
    expect(makeRecipe('김치찌개').items.map(([id]) => id)).toContain('kimchi');
    expect(makeRecipe('제육덮밥').items.map(([id]) => id)).toContain('pork');
    expect(makeRecipe('짜장면').category).toBe('중식');
    expect(makeRecipe('호박죽').items.map(([id]) => id)).toContain('pumpkin');
  });
  it('추가·삭제가 레시피 목록에 반영된다', () => {
    const r = makeRecipe('된장찌개');
    syncCustom([r]);
    expect(RECIPE_BY_ID[r.id]).toBe(r);
    expect(RECIPES).toContain(r);
    syncCustom([]);
    expect(RECIPE_BY_ID[r.id]).toBeUndefined();
    expect(RECIPES).not.toContain(r);
  });
});

describe('흔한 요리 초안 (사진으로 찾기에서 잡히는 앱에 없는 요리)', async () => {
  const { DISH_PRESETS } = await import('../src/data/dishPresets');
  const { EXTRA_DISHES } = await import('../src/lib/visionVocab');
  const { sumItems } = await import('../src/lib/nutrition');
  const GENERIC = new Set(['볶음밥', '죽', '순대']); // 이름만으로도 기존 방식이 충분하거나 집에서 만들기 어려운 것

  it('사진으로 찾는 앱 밖 요리마다 초안이 있음', () => {
    for (const [ko] of EXTRA_DISHES) if (!GENERIC.has(ko)) expect(DISH_PRESETS[ko], ko).toBeTruthy();
  });

  it.each(Object.keys(DISH_PRESETS))('%s: 재료는 DB에 있고, 단계가 있고, 1인분 열량이 그럴듯함', (n) => {
    const r = makeRecipe(n);
    expect(r.title).toBe(n);
    expect(r.isCustom).toBe(true);
    for (const [id, g] of r.items) { expect(ING[id], `${n}: ${id}`).toBeTruthy(); expect(g).toBeGreaterThan(0); }
    expect(r.steps.length).toBeGreaterThanOrEqual(3);
    const kcal = sumItems(r.items).kcal;
    expect(kcal, `${n} ${kcal}kcal`).toBeGreaterThan(250);
    expect(kcal, `${n} ${kcal}kcal`).toBeLessThan(950);
  });

  it('피자는 치즈·토마토소스로, 띄어쓰기가 달라도 같은 초안', () => {
    const ids = makeRecipe('피자').items.map(([id]) => id);
    expect(ids).toEqual(expect.arrayContaining(['cheese', 'tomato_sauce', 'tortilla']));
    expect(makeRecipe(' 나물반찬 ').items).toEqual(makeRecipe('나물 반찬').items);
  });

  it('초안을 고쳐도 원본 목록은 그대로', () => {
    const a = makeRecipe('잡채');
    a.items[0][1] = 999;
    expect(makeRecipe('잡채').items[0][1]).toBe(100);
  });
});
