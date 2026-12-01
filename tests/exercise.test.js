// 운동플랜.md 10·11.3장 검수 기준에 대응하는 운동 엔진 테스트
import { describe, it, expect } from 'vitest';
import {
  DEFAULT_EX_PROFILE, PERIODS, REST, generateMonthlyPlan, validatePlan, regenerateUncompleted, regenerateToday,
  alternativesFor, applyProfile, setSlot, toggleCompleted, setCompletedMinutes, toggleLocked, estimateKcal, calculateDailyTotals,
  monthStats, stepMinutes, isEligible, dayConflict, getMonthPlan, getDayPlan, exProfileOf, getTodayInKorea, seasonOf, isRest,
} from '../src/lib/exercise';
import { EXERCISES, EX_BY_ID } from '../src/data/exercises';
import { monthDates } from '../src/lib/date';

const body = { age: 65, weightKg: 65 };
const basic = { ...DEFAULT_EX_PROFILE, ...body };
const indoor = { ...basic, facilities: { gym: true, pool: true, bike: true } };
const row = (plan, d) => PERIODS.map((p) => (isRest(plan.days[d][p]) ? '휴식' : `${plan.days[d][p].id} ${plan.days[d][p].minutes}`)).join(' / ');

describe('운동 카탈로그', () => {
  it('운동 12종과 실내 걷기가 있고 id가 겹치지 않는다', () => {
    expect(EXERCISES.length).toBe(13);
    expect(new Set(EXERCISES.map((x) => x.id)).size).toBe(EXERCISES.length);
  });
  it('대체운동 id가 모두 카탈로그에 있고, 유튜브는 검색 링크다', () => {
    for (const a of EXERCISES) {
      for (const id of a.alternativeIds) expect(EX_BY_ID[id], `${a.id} → ${id}`).toBeTruthy();
      expect(a.youtube.startsWith('https://www.youtube.com/results?search_query=')).toBe(true);
      expect(a.steps.length).toBeGreaterThan(1);
      for (const f of ['beginner', 'intermediate', 'advanced']) {
        expect(a.min[f]).toBeGreaterThanOrEqual(a.range[0]);
        expect(a.min[f]).toBeLessThanOrEqual(a.range[1]);
      }
    }
  });
});

describe('칼로리 계산', () => {
  it('65kg, 3 MET 산책 20분은 약 68kcal', () => {
    expect(Math.round(estimateKcal(3, 65, 20))).toBe(68);
  });
  it('2026-12-01 예시: 35분, 합계 약 106kcal (반올림 전 수치를 더함)', () => {
    const plan = generateMonthlyPlan(indoor, '2026-12');
    const t = calculateDailyTotals(plan.days['2026-12-01'], 65);
    expect(t.minutes).toBe(35);
    expect(Math.round(t.kcal)).toBe(106);
    expect(t.count).toBe(3);
  });
  it('휴식 칸은 0kcal이고 완료율 분모에서 빠진다', () => {
    let plan = generateMonthlyPlan(indoor, '2026-12');
    const d = '2026-12-03'; // 저녁 휴식
    expect(isRest(plan.days[d].dinner)).toBe(true);
    plan = toggleCompleted(plan, d, 'breakfast');
    plan = toggleCompleted(plan, d, 'lunch');
    plan = toggleCompleted(plan, d, 'dinner'); // 휴식은 완료되지 않음
    const t = calculateDailyTotals(plan.days[d], 65);
    expect(t.count).toBe(2);
    expect(t.rate).toBe(1);
    expect(plan.days[d].dinner.completed).toBe(false);
  });
});

describe('월간 계획 만들기', () => {
  it('28·29·30·31일 달 모두 날짜 수만큼 만든다', () => {
    for (const [ym, n] of [['2026-02', 28], ['2028-02', 29], ['2026-04', 30], ['2026-12', 31]]) {
      const plan = generateMonthlyPlan(basic, ym);
      expect(Object.keys(plan.days).length).toBe(n);
      for (const d of monthDates(ym)) for (const p of PERIODS) expect(plan.days[d][p], `${d} ${p}`).toBeTruthy();
    }
  });
  it('실내 시설을 쓸 수 있는 초급 예시는 문서의 2026년 12월 일정과 같다', () => {
    const plan = generateMonthlyPlan(indoor, '2026-12');
    expect(row(plan, '2026-12-01')).toBe('stretch 10 / walk 20 / balance 5');
    expect(row(plan, '2026-12-02')).toBe('balance 5 / chair 15 / stretch 5');
    expect(row(plan, '2026-12-03')).toBe('stretch 10 / bike 20 / 휴식');
    expect(row(plan, '2026-12-04')).toBe('balance 5 / walk 20 / stretch 5');
    expect(row(plan, '2026-12-05')).toBe('stretch 10 / gym 15 / 휴식');
    expect(row(plan, '2026-12-06')).toBe('balance 5 / swim 20 / stretch 5');
    expect(row(plan, '2026-12-07')).toBe('stretch 5 / 휴식 / 휴식');
    expect(row(plan, '2026-12-31')).toBe('stretch 10 / bike 20 / 휴식');
  });
  it('같은 설정·같은 달이면 언제나 같은 계획 (월 이동 후에도 그대로)', () => {
    expect(generateMonthlyPlan(indoor, '2027-01')).toEqual(generateMonthlyPlan(indoor, '2027-01'));
  });
  it('시설이 없으면 헬스·수영·자전거를 넣지 않는다', () => {
    const plan = generateMonthlyPlan(basic, '2026-12');
    const ids = new Set(monthDates('2026-12').flatMap((d) => PERIODS.map((p) => plan.days[d][p].id)));
    for (const id of ['gym', 'swim', 'bike', 'garden', 'golf']) expect(ids.has(id), id).toBe(false);
  });
  it('초급·관절 불편·경험 없음이면 달리기·등산·테니스를 넣지 않는다', () => {
    const exp = { jog: true, hike: true, tennis: true };
    expect(isEligible('jog', { ...basic, experience: exp }, 'spring')).toBe(false); // 초급
    expect(isEligible('hike', { ...basic, fitness: 'intermediate', experience: exp, joint: true }, 'spring')).toBe(false); // 관절
    expect(isEligible('tennis', { ...basic, fitness: 'intermediate' }, 'spring')).toBe(false); // 경험 없음
    expect(isEligible('hike', { ...basic, fitness: 'intermediate', experience: exp }, 'spring')).toBe(true);
    expect(isEligible('hike', { ...basic, fitness: 'intermediate', experience: exp }, 'winter')).toBe(false); // 겨울
    for (const ym of ['2026-04', '2026-10']) {
      const plan = generateMonthlyPlan({ ...basic, experience: exp }, ym);
      const ids = monthDates(ym).flatMap((d) => PERIODS.map((p) => plan.days[d][p].id));
      for (const id of ['jog', 'hike', 'tennis']) expect(ids.includes(id), id).toBe(false);
    }
  });
  it('어떤 설정에서도 근력·고강도가 이틀 연속 놓이지 않고 주 1회는 회복일이다', () => {
    const exp = { jog: true, hike: true, tennis: true };
    const all = { gym: true, pool: true, bike: true, garden: true, golf: true };
    for (const fitness of ['beginner', 'intermediate', 'advanced']) for (const goal of ['health', 'strength', 'endurance']) for (const ym of ['2026-12', '2026-04', '2026-07', '2026-10']) for (const rev of [0, 1, 2, 3]) {
      const p = { ...basic, fitness, goal, experience: exp, facilities: all };
      const plan = generateMonthlyPlan(p, ym, undefined, rev);
      const dates = monthDates(ym);
      for (let i = 1; i < dates.length; i += 1) expect(dayConflict(plan.days[dates[i - 1]], plan.days[dates[i]]), `${fitness}/${goal}/${ym}/r${rev} ${dates[i]}`).toBe(null);
      for (let i = 0; i + 7 <= dates.length; i += 1) expect(dates.slice(i, i + 7).some((d) => isRest(plan.days[d].lunch)), `${ym} ${dates[i]} 주간 회복일`).toBe(true);
      for (const d of dates) expect(PERIODS.reduce((s, q) => s + plan.days[d][q].minutes, 0)).toBeLessThanOrEqual(p.maxMinutes);
    }
  });
  it('가능한 시간을 넘지 않게 줄인다', () => {
    const plan = generateMonthlyPlan({ ...indoor, maxMinutes: 20 }, '2026-12');
    for (const d of monthDates('2026-12')) expect(PERIODS.reduce((s, q) => s + plan.days[d][q].minutes, 0)).toBeLessThanOrEqual(20);
  });
  it('계절을 구분한다', () => {
    expect([seasonOf('2026-12'), seasonOf('2026-02'), seasonOf('2026-04'), seasonOf('2026-07'), seasonOf('2026-10')]).toEqual(['winter', 'winter', 'spring', 'summer', 'fall']);
  });
});

describe('안전 검증', () => {
  it('조건에 안 맞는 운동은 안전한 저강도 운동으로 바꾼다', () => {
    const plan = generateMonthlyPlan(indoor, '2026-12');
    const { plan: fixed, issues } = validatePlan(plan, basic); // 시설이 없어짐
    expect(issues.length).toBeGreaterThan(0);
    expect(fixed.days['2026-12-03'].lunch.id).toBe('indoorwalk');
    expect(fixed.days['2026-12-05'].lunch.id).toBe('chair');
  });
  it('완료한 기록은 조건이 달라져도 그대로 둔다', () => {
    const plan = toggleCompleted(generateMonthlyPlan(indoor, '2026-12'), '2026-12-03', 'lunch');
    expect(validatePlan(plan, basic).plan.days['2026-12-03'].lunch.id).toBe('bike');
  });
});

describe('재추천', () => {
  it('운동추천을 다시 누르면 조합이 바뀌고 완료·고정 기록은 남는다', () => {
    let plan = generateMonthlyPlan(indoor, '2026-12');
    plan = toggleCompleted(plan, '2026-12-01', 'lunch', '2026-12-01T04:00:00.000Z');
    plan = toggleLocked(plan, '2026-12-02', 'lunch');
    const r = regenerateUncompleted(plan, indoor);
    expect(r.changed).toBe(true);
    expect(r.plan.revision).toBeGreaterThan(plan.revision);
    expect(r.plan.days['2026-12-01'].lunch).toEqual(plan.days['2026-12-01'].lunch);
    expect(r.plan.days['2026-12-02'].lunch).toEqual(plan.days['2026-12-02'].lunch);
    expect(r.plan.days).not.toEqual(plan.days);
    const dates = monthDates('2026-12');
    for (let i = 1; i < dates.length; i += 1) expect(dayConflict(r.plan.days[dates[i - 1]], r.plan.days[dates[i]])).toBe(null);
  });
  it('지난 날짜는 바꾸지 않는다', () => {
    const plan = generateMonthlyPlan(indoor, '2026-12');
    const r = regenerateUncompleted(plan, indoor, { from: '2026-12-15' });
    expect(r.changed).toBe(true);
    for (const d of monthDates('2026-12').filter((x) => x < '2026-12-15')) expect(r.plan.days[d]).toEqual(plan.days[d]);
  });
  it('완료한 운동과 같은 운동을 같은 날 또 넣지 않는다', () => {
    let plan = generateMonthlyPlan(basic, '2026-12');
    for (const d of monthDates('2026-12')) plan = toggleCompleted(plan, d, 'breakfast');
    const again = regenerateUncompleted(plan, basic).plan;
    const today = regenerateToday(plan, basic, '2026-12-01').plan;
    for (const p of [again, today]) for (const d of monthDates('2026-12')) {
      const ids = PERIODS.map((q) => p.days[d][q].id).filter((id) => id !== REST);
      expect(new Set(ids).size, `${d} ${ids}`).toBe(ids.length);
    }
  });
  it('모두 완료했으면 바꿀 수 없는 이유를 알려 준다', () => {
    let plan = generateMonthlyPlan(basic, '2026-12');
    for (const d of monthDates('2026-12')) for (const p of PERIODS) plan = isRest(plan.days[d][p]) ? toggleLocked(plan, d, p) : toggleCompleted(plan, d, p);
    expect(regenerateUncompleted(plan, basic)).toMatchObject({ changed: false, reason: 'done' });
  });
  it('설정을 바꾸면 남은 일정에만 반영하고 완료 기록은 남긴다', () => {
    const plan = toggleCompleted(generateMonthlyPlan(indoor, '2026-12'), '2026-12-17', 'lunch'); // 자전거 완료
    const next = applyProfile(plan, basic, { from: '2026-12-10' }); // 시설을 모두 끔
    expect(next.days['2026-12-03'].lunch.id).toBe('bike'); // 지난 날은 그대로
    expect(next.days['2026-12-17'].lunch).toEqual(plan.days['2026-12-17'].lunch); // 완료 기록 유지
    expect(next.days['2026-12-24'].lunch.id).not.toBe('bike');
    expect(next.days['2026-12-12'].lunch.id).toBe('chair');
  });
  it('오늘만 변경은 다른 날짜를 그대로 둔다', () => {
    const plan = toggleCompleted(generateMonthlyPlan(indoor, '2026-12'), '2026-12-10', 'breakfast');
    const r = regenerateToday(plan, indoor, '2026-12-10');
    expect(r.changed).toBe(true);
    expect(r.plan.days['2026-12-10'].breakfast).toEqual(plan.days['2026-12-10'].breakfast); // 완료 기록 유지
    expect(r.plan.days['2026-12-10']).not.toEqual(plan.days['2026-12-10']);
    for (const d of monthDates('2026-12').filter((x) => x !== '2026-12-10')) expect(r.plan.days[d]).toBe(plan.days[d]);
    expect(dayConflict(r.plan.days['2026-12-09'], r.plan.days['2026-12-10'])).toBe(null);
    expect(dayConflict(r.plan.days['2026-12-10'], r.plan.days['2026-12-11'])).toBe(null);
  });
});

describe('대체운동·완료', () => {
  it('대체운동은 그 시간대만 바꾸고 휴식도 고를 수 있다', () => {
    const plan = generateMonthlyPlan(indoor, '2026-12');
    const alts = alternativesFor(plan, indoor, '2026-12-01', 'lunch');
    expect(alts.map((x) => x.id)).toContain('indoorwalk');
    expect(alts.map((x) => x.id)).toContain(REST);
    expect(alts.map((x) => x.id)).not.toContain('walk');
    const next = setSlot(plan, '2026-12-01', 'lunch', 'indoorwalk', 15);
    expect(next.days['2026-12-01'].lunch).toMatchObject({ id: 'indoorwalk', minutes: 15, completed: false });
    expect(next.days['2026-12-01'].breakfast).toBe(plan.days['2026-12-01'].breakfast);
    expect(next.days['2026-12-02']).toBe(plan.days['2026-12-02']);
    expect(setSlot(plan, '2026-12-01', 'lunch', REST).days['2026-12-01'].lunch).toMatchObject({ id: REST, minutes: 0 });
  });
  it('대체운동 후보는 조건에 맞고 전날·다음 날 근력과 겹치지 않는다', () => {
    const plan = generateMonthlyPlan(basic, '2026-12');
    // 12/01(화) 산책 → 12/02(수)가 의자 근력이라 의자 근력은 후보에서 빠짐. 자전거는 시설이 없어 빠짐
    const ids = alternativesFor(plan, basic, '2026-12-01', 'lunch').map((x) => x.id);
    expect(ids).not.toContain('chair');
    expect(ids).not.toContain('bike');
  });
  it('실제 운동 시간을 적으면 완료 칼로리를 다시 추정한다', () => {
    let plan = toggleCompleted(generateMonthlyPlan(indoor, '2026-12'), '2026-12-01', 'lunch');
    expect(Math.round(calculateDailyTotals(plan.days['2026-12-01'], 65).doneKcal)).toBe(68);
    plan = setCompletedMinutes(plan, '2026-12-01', 'lunch', 30);
    const t = calculateDailyTotals(plan.days['2026-12-01'], 65);
    expect(t.doneMinutes).toBe(30);
    expect(Math.round(t.doneKcal)).toBe(102);
    expect(t.minutes).toBe(35); // 계획 값은 그대로
    plan = toggleCompleted(plan, '2026-12-01', 'lunch'); // 완료 취소
    expect(plan.days['2026-12-01'].lunch.completedMinutes).toBeUndefined();
  });
  it('월간 통계: 완료율은 휴식을 뺀 칸 기준', () => {
    let plan = generateMonthlyPlan(indoor, '2026-12');
    const s0 = monthStats(plan, 65);
    expect(s0.count).toBe(31 * 3 - monthDates('2026-12').reduce((n, d) => n + PERIODS.filter((p) => isRest(plan.days[d][p])).length, 0));
    expect(s0.rate).toBe(0);
    plan = toggleCompleted(plan, '2026-12-01', 'lunch');
    plan = toggleCompleted(plan, '2026-12-02', 'lunch');
    plan = toggleCompleted(plan, '2026-12-01', 'dinner');
    const s = monthStats(plan, 65);
    expect(s.done).toBe(3);
    expect(s.kinds.aerobic.done).toBe(1);
    expect(s.kinds.strength.done).toBe(1);
    expect(s.kinds.balance.done).toBe(1);
    expect(s.rate).toBeCloseTo(3 / s0.count);
  });
  it('운동방법 단계 시간의 합은 운동 시간과 같다', () => {
    for (const a of EXERCISES) for (const m of [a.range[0], a.min.beginner, a.range[1]]) {
      const steps = stepMinutes(a.steps, m);
      expect(steps.reduce((s, x) => s + x.minutes, 0), `${a.id} ${m}`).toBe(Math.max(m, a.steps.length));
      expect(steps.every((x) => x.minutes >= 1)).toBe(true);
    }
    expect(stepMinutes(EX_BY_ID.stretch.steps, 10).map((x) => x.minutes)).toEqual([2, 3, 3, 2]);
  });
});

describe('저장된 계획과 오늘', () => {
  const state = { profile: { age: 70, weight: 60 }, exercise: { profile: null, plans: {} } };
  it('저장된 계획이 없으면 기본 예시 계획을, 있으면 저장된 계획을 쓴다', () => {
    expect(exProfileOf(state)).toMatchObject({ age: 70, weightKg: 60, fitness: 'beginner', goal: 'health', isExample: true });
    const def = getMonthPlan(state, '2026-12');
    expect(getDayPlan(state, '2026-12-01')).toBe(def.days['2026-12-01']);
    const stored = setSlot(def, '2026-12-01', 'lunch', 'indoorwalk', 15);
    const withPlan = { ...state, exercise: { profile: null, plans: { '2026-12': stored } } };
    expect(getDayPlan(withPlan, '2026-12-01').lunch.id).toBe('indoorwalk');
  });
  it('한국 시간 기준으로 오늘을 계산한다 (자정 넘김)', () => {
    expect(getTodayInKorea(new Date('2026-12-01T14:59:59Z'))).toBe('2026-12-01'); // 한국 23:59
    expect(getTodayInKorea(new Date('2026-12-01T15:00:00Z'))).toBe('2026-12-02'); // 한국 00:00
    expect(getTodayInKorea(new Date('2026-12-31T15:00:00Z'))).toBe('2027-01-01'); // 달·해가 바뀜
  });
});
