// 실버 운동플랜 엔진 (운동플랜.md 5·6·9·11장)
// 월간 계획을 만들고(generateMonthlyPlan) 안전 조건을 검증하며(validatePlan), 오늘 화면·달력·홈이 같은 계획을 쓴다.
// 화면과 무관한 순수 함수만 둔다 (저장은 store의 state.exercise).
import { EXERCISES, EX_BY_ID } from '../data/exercises';
import { monthDates, parse, addMonths, daysInMonth, pad } from './date';

export const PERIODS = ['breakfast', 'lunch', 'dinner'];
export const PERIOD_LABEL = { breakfast: '아침', lunch: '점심', dinner: '저녁' };
export const REST = 'rest';

export const DEFAULT_EX_PROFILE = {
  fitness: 'beginner', goal: 'health', maxMinutes: 60,
  experience: {}, facilities: {}, prefs: [], joint: false,
  times: { breakfast: '07:30', lunch: '13:00', dinner: '19:00' },
};
// 나이·체중을 모를 때 쓰는 예시 값 (화면에 예시임을 표시)
export const EXAMPLE_BODY = { age: 65, weightKg: 65 };

// 앱 프로필(나이·체중) + 운동 설정 → 엔진이 쓰는 프로필
export function exProfileOf(state) {
  const base = state?.profile || {};
  const ex = state?.exercise?.profile || null;
  const age = Number(base.age) > 0 ? Number(base.age) : EXAMPLE_BODY.age;
  const weightKg = Number(base.weight) > 0 ? Number(base.weight) : EXAMPLE_BODY.weightKg;
  return {
    ...DEFAULT_EX_PROFILE, ...(ex || {}),
    experience: { ...(ex?.experience || {}) },
    facilities: { ...(ex?.facilities || {}) },
    prefs: [...(ex?.prefs || [])],
    times: { ...DEFAULT_EX_PROFILE.times, ...(ex?.times || {}) },
    age, weightKg,
    isExample: !ex, // 운동 설정을 아직 저장하지 않음 → 기본 예시
    bodyExample: !(Number(base.weight) > 0),
  };
}

export const ageGroup = (age) => (age >= 80 ? '80세 이상' : age >= 70 ? '70~79세' : age >= 60 ? '60~69세' : '60세 미만');

export function seasonOf(ym) {
  const m = Number(String(ym).slice(5, 7));
  if (m === 12 || m <= 2) return 'winter';
  if (m <= 5) return 'spring';
  if (m <= 8) return 'summer';
  return 'fall';
}

// 강도 표시 (MET 예시값 기준)
export function intensityOf(met) {
  if (met < 3) return '가벼움';
  if (met < 4) return '가벼움~중간';
  if (met < 6) return '중간';
  return '조금 힘듦';
}

// 총 소모량(kcal) = MET × 3.5 × 체중(kg) ÷ 200 × 운동시간(분) — 추정치
export function estimateKcal(met, kg, minutes) {
  return (Number(met) || 0) * 3.5 * (Number(kg) || 0) / 200 * (Number(minutes) || 0);
}

// 설정·계절·시설·경험에 맞는 운동인지
export function isEligible(id, profile, season) {
  const a = EX_BY_ID[id];
  if (!a) return false;
  const n = a.needs || {};
  if (n.facility && !profile.facilities?.[n.facility]) return false;
  if (n.experience && (!profile.experience?.[n.experience] || profile.fitness === 'beginner' || profile.joint)) return false;
  if (n.seasons && !n.seasons.includes(season)) return false;
  return true;
}

const clamp = (v, [lo, hi]) => Math.max(lo, Math.min(hi, v));

// 시간대·체력·목표에 맞는 운동 시간(분)
export function minutesFor(id, profile, period = 'lunch', light = false) {
  const a = EX_BY_ID[id];
  if (!a) return 0;
  const f = a.min[profile.fitness] ? profile.fitness : 'beginner';
  let m = a.min[f];
  if (a.id === 'stretch') m = light || period === 'dinner' ? (f === 'advanced' ? 10 : 5) : m;
  else if (a.kind === 'aerobic' && period === 'lunch') {
    if (profile.goal === 'endurance') m += 5;
    if (profile.joint && (a.id === 'walk' || a.id === 'indoorwalk')) m -= 5;
  } else if (a.kind === 'strength' && profile.goal === 'strength' && f !== 'beginner') m += 5;
  return clamp(m, a.range);
}

// ───── 난수 (월별 seed + 재추천 횟수) ─────
export function seedOf(ym) {
  let h = 2166136261;
  for (const c of String(ym)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffle = (list, rand) => {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const prefFirst = (list, prefs = []) => [...list.filter((x) => prefs.includes(x)), ...list.filter((x) => !prefs.includes(x))];

// 계절별 '주 운동' 후보 순서 (겨울·여름은 실내 중심, 봄·가을은 바깥 활동)
const SEASON_ALTS = {
  winter: ['bike', 'swim'],
  summer: ['swim', 'bike'],
  spring: ['garden', 'hike', 'golf', 'bike', 'swim', 'tennis', 'jog'],
  fall: ['garden', 'hike', 'golf', 'bike', 'swim', 'tennis', 'jog'],
};
// 요일(월=0)별 점심 주 운동 역할: A1 기본 유산소, A2·A3 번갈아 하는 운동, S1·S2 근력, null 휴식
const MAIN = {
  base: [null, 'A1', 'S1', 'A2', 'A1', 'S2', 'A3'],
  strength: [null, 'S1', 'A1', 'S2', 'A2', 'S1', 'A1'],
};
// 저녁을 쉬는 요일 조합 (재추천 때마다 바뀜)
const DINNER_REST = [[3, 5], [2, 5], [3, 6], [4, 6]];

const slot = (id, minutes) => ({ id, minutes, completed: false, locked: false });
const rest = () => slot(REST, 0);
export const isRest = (s) => !s || s.id === REST;
const protectedSlot = (s) => !!(s && (s.completed || s.locked));

// 한 달 계획 만들기. seed·revision이 같으면 언제나 같은 결과
export function generateMonthlyPlan(profile, month, seed = seedOf(month), revision = 0) {
  const season = seasonOf(month);
  const rand = rng(seed + revision * 7919);
  const ok = (id) => isEligible(id, profile, season);
  const prefs = profile.prefs || [];

  // 기본 유산소(A1): 무리 없는 걷기. 선호 운동 중 힘들지 않은 유산소가 있으면 그것을 먼저
  const staple = prefs.find((id) => ok(id) && EX_BY_ID[id]?.kind === 'aerobic' && !EX_BY_ID[id].hard) || 'walk';
  let alts = prefFirst(SEASON_ALTS[season].filter((id) => ok(id) && id !== staple), prefs);
  if (revision > 0) alts = prefFirst(shuffle(alts, rand), prefs);
  if (alts.length < 2 && (season === 'winter' || season === 'summer') && staple !== 'indoorwalk') alts.push('indoorwalk');
  while (alts.length < 2) alts.push(staple === 'walk' && alts.includes('walk') ? 'indoorwalk' : 'walk');
  let strength = prefFirst(['chair', 'gym'].filter(ok), prefs);
  if (!strength.length) strength = ['chair'];

  const mainRoles = MAIN[profile.goal === 'strength' ? 'strength' : 'base'];
  const flip = revision % 2 === 1; // 아침 스트레칭/균형 순서 뒤집기
  const dinnerRest = DINNER_REST[revision % DINNER_REST.length];
  const dates = monthDates(month);
  const lead = (parse(dates[0]).getDay() + 6) % 7;

  const days = {};
  dates.forEach((date, i) => {
    const wd = (parse(date).getDay() + 6) % 7; // 월=0 … 일=6
    const w = Math.floor((i + lead) / 7);
    let day;
    if (wd === 0) {
      // 주 1회 회복일: 가벼운 스트레칭만
      day = { breakfast: slot('stretch', minutesFor('stretch', profile, 'breakfast', true)), lunch: rest(), dinner: rest() };
    } else {
      const morning = ((wd % 2 === 1) !== flip) ? 'stretch' : 'balance';
      const role = mainRoles[wd];
      const k = revision > 0 ? w + revision : 0;
      const main = role === 'A1' ? staple
        : role === 'A2' ? alts[k % alts.length]
          : role === 'A3' ? alts[(k + 1) % alts.length]
            : role === 'S1' ? strength[revision % strength.length]
              : strength[(revision + 1) % strength.length];
      const evening = dinnerRest.includes(wd) ? null : (morning === 'stretch' ? 'balance' : 'stretch');
      day = {
        breakfast: slot(morning, minutesFor(morning, profile, 'breakfast')),
        lunch: slot(main, minutesFor(main, profile, 'lunch')),
        dinner: evening ? slot(evening, minutesFor(evening, profile, 'dinner')) : rest(),
      };
    }
    days[date] = capDay(day, profile);
  });
  return validatePlan({ month, seed, revision, days }, profile).plan;
}

// 하루 운동 시간이 '가능한 시간'을 넘으면 줄임 (완료·고정한 것은 그대로)
function capDay(day, profile) {
  const max = Number(profile.maxMinutes) || 0;
  if (!max) return day;
  const total = () => PERIODS.reduce((s, p) => s + (day[p]?.minutes || 0), 0);
  if (total() <= max) return day;
  const out = { ...day };
  const trim = (p, floor) => {
    const s = out[p];
    if (isRest(s) || protectedSlot(s)) return;
    const over = PERIODS.reduce((sum, q) => sum + (out[q]?.minutes || 0), 0) - max;
    if (over <= 0) return;
    const lo = floor ?? EX_BY_ID[s.id]?.range[0] ?? 5;
    out[p] = { ...s, minutes: Math.max(lo, s.minutes - over) };
  };
  trim('lunch');
  const sum = () => PERIODS.reduce((s, p) => s + (out[p]?.minutes || 0), 0);
  if (sum() > max && !isRest(out.dinner) && !protectedSlot(out.dinner)) out.dinner = rest();
  if (sum() > max) trim('breakfast', 5);
  return out;
}

const strengthOf = (day) => PERIODS.map((p) => EX_BY_ID[day?.[p]?.id]).filter((a) => a?.kind === 'strength');
const hasHard = (day) => PERIODS.some((p) => EX_BY_ID[day?.[p]?.id]?.hard);
// 같은 근육을 쓰는 근력 운동인지 ('full'은 어느 쪽과도 겹침)
const sameMuscle = (a, b) => a.muscle === b.muscle || a.muscle === 'full' || b.muscle === 'full';
const safeAerobic = (season) => (season === 'winter' || season === 'summer' ? 'indoorwalk' : 'walk');

// 이틀 연속 놓였을 때의 문제 (없으면 null)
export function dayConflict(prev, day) {
  if (!prev || !day) return null;
  const a = strengthOf(prev); const b = strengthOf(day);
  if (a.some((x) => b.some((y) => sameMuscle(x, y)))) return 'strength';
  if (hasHard(prev) && hasHard(day)) return 'hard';
  return null;
}

// 안전 검증: 조건에 안 맞는 운동, 연속 근력, 연속 고강도, 시간 초과를 저강도 대체 또는 휴식으로 고침
// prevDay: 앞 달 마지막 날(있으면 달 경계도 검사). 완료·고정한 칸과 from 이전 날짜(지난 기록)는 건드리지 않음
export function validatePlan(plan, profile, prevDay = null, from = null) {
  const season = seasonOf(plan.month);
  const issues = [];
  const days = {};
  let prev = prevDay;
  for (const date of monthDates(plan.month)) {
    if (from && date < from && plan.days[date]) { days[date] = plan.days[date]; prev = plan.days[date]; continue; }
    let day = { ...(plan.days[date] || { breakfast: rest(), lunch: rest(), dinner: rest() }) };
    for (const p of PERIODS) {
      const s = day[p] || rest();
      day[p] = s;
      if (isRest(s) || protectedSlot(s)) continue;
      const a = EX_BY_ID[s.id];
      if (!a || !isEligible(s.id, profile, season)) {
        const sub = a?.kind === 'strength' ? 'chair' : a?.kind === 'flex' || a?.kind === 'balance' ? 'stretch' : a ? safeAerobic(season) : null;
        day[p] = sub ? slot(sub, minutesFor(sub, profile, p)) : rest();
        issues.push({ date, period: p, type: 'ineligible', from: s.id, to: day[p].id });
      }
    }
    for (let guard = 0; guard < 3; guard += 1) {
      const c = dayConflict(prev, day);
      if (!c) break;
      const p = PERIODS.find((q) => !protectedSlot(day[q]) && (c === 'strength' ? EX_BY_ID[day[q].id]?.kind === 'strength' : EX_BY_ID[day[q].id]?.hard));
      if (!p) break; // 완료·고정 기록이라 바꿀 수 없음
      const sub = safeAerobic(season);
      issues.push({ date, period: p, type: c, from: day[p].id, to: sub });
      day[p] = slot(sub, minutesFor(sub, profile, p));
    }
    day = capDay(day, profile);
    days[date] = day;
    prev = day;
  }
  return { plan: { ...plan, days }, issues };
}

// 완료·고정한 칸은 그대로 두고 나머지만 새 계획으로 채움. 같은 날 스트레칭·균형이 겹치면 다른 쪽으로 바꿈
function mergeDay(old, fresh, profile) {
  const day = Object.fromEntries(PERIODS.map((p) => [p, protectedSlot(old?.[p]) ? old[p] : fresh[p]]));
  for (const p of PERIODS) {
    const s = day[p];
    if (protectedSlot(s) || (s.id !== 'stretch' && s.id !== 'balance')) continue;
    if (!PERIODS.some((q) => q !== p && protectedSlot(day[q]) && day[q].id === s.id)) continue;
    const other = s.id === 'stretch' ? 'balance' : 'stretch';
    day[p] = PERIODS.some((q) => q !== p && day[q].id === other) ? rest() : slot(other, minutesFor(other, profile, p));
  }
  return day;
}

const sig = (plan) => monthDates(plan.month).map((d) => PERIODS.map((p) => `${plan.days[d]?.[p]?.id}:${plan.days[d]?.[p]?.minutes}`).join(',')).join('|');

// 운동추천(다시 누름): 그 달의 미완료 일정을 새 조합으로. 완료·고정 기록은 유지
// from: 이 날짜부터만 바꿈(지난 날은 기록으로 남김). 바꿀 수 없으면 changed:false와 이유
export function regenerateUncompleted(plan, profile, { from = null, prevDay = null } = {}) {
  const dates = monthDates(plan.month).filter((d) => !from || d >= from);
  const open = dates.some((d) => PERIODS.some((p) => !protectedSlot(plan.days[d]?.[p])));
  if (!dates.length) return { plan, changed: false, reason: 'past' };
  if (!open) return { plan, changed: false, reason: 'done' };
  const before = sig(plan);
  for (let k = 1; k <= 8; k += 1) {
    const fresh = generateMonthlyPlan(profile, plan.month, plan.seed, (plan.revision || 0) + k);
    const days = { ...plan.days };
    for (const d of dates) {
      days[d] = mergeDay(plan.days[d], fresh.days[d], profile);
    }
    const next = validatePlan({ ...plan, revision: (plan.revision || 0) + k, days }, profile, prevDay, from).plan;
    if (sig(next) !== before) return { plan: next, changed: true };
  }
  return { plan, changed: false, reason: 'same' };
}

// 설정을 바꿨을 때: 같은 조합 번호로 새 설정의 계획을 만들어 남은 일정(from부터)에만 반영. 완료·고정 기록은 유지
export function applyProfile(plan, profile, { from = null, prevDay = null } = {}) {
  const fresh = generateMonthlyPlan(profile, plan.month, plan.seed, plan.revision || 0);
  const days = { ...plan.days };
  for (const d of monthDates(plan.month)) {
    if (from && d < from) continue;
    days[d] = mergeDay(plan.days[d], fresh.days[d], profile);
  }
  return validatePlan({ ...plan, days }, profile, prevDay, from).plan;
}

// 오늘만 변경: 그 날짜의 미완료 운동만 바꿈. 앞뒤 날과의 안전 조건을 지킴
export function regenerateToday(plan, profile, date, { prevDay = null, nextDay = null } = {}) {
  const cur = plan.days[date];
  if (!cur) return { plan, changed: false, reason: 'past' };
  if (PERIODS.every((p) => protectedSlot(cur[p]))) return { plan, changed: false, reason: 'done' };
  const dates = monthDates(plan.month);
  const i = dates.indexOf(date);
  const prev = i > 0 ? plan.days[dates[i - 1]] : prevDay;
  const next = i < dates.length - 1 ? plan.days[dates[i + 1]] : nextDay;
  const before = PERIODS.map((p) => `${cur[p]?.id}:${cur[p]?.minutes}`).join(',');
  const base = plan.dayRev?.[date] || 0;
  for (let k = 1; k <= 8; k += 1) {
    const fresh = generateMonthlyPlan(profile, plan.month, plan.seed, (plan.revision || 0) + base + k).days[date];
    const day = capDay(mergeDay(cur, fresh, profile), profile);
    if (PERIODS.map((p) => `${day[p].id}:${day[p].minutes}`).join(',') === before) continue;
    if (dayConflict(prev, day) || dayConflict(day, next)) continue;
    return { plan: { ...plan, days: { ...plan.days, [date]: day }, dayRev: { ...(plan.dayRev || {}), [date]: base + k } }, changed: true };
  }
  return { plan, changed: false, reason: 'same' };
}

// 대체운동 후보: 그 시간대에 넣을 수 있는 다른 운동들(+휴식). 앞뒤 날과 안전 조건을 지키는 것만
export function alternativesFor(plan, profile, date, period, { prevDay = null, nextDay = null } = {}) {
  const cur = plan.days[date]?.[period];
  const season = seasonOf(plan.month);
  const dates = monthDates(plan.month);
  const i = dates.indexOf(date);
  const prev = i > 0 ? plan.days[dates[i - 1]] : prevDay;
  const next = i < dates.length - 1 ? plan.days[dates[i + 1]] : nextDay;
  const a = EX_BY_ID[cur?.id];
  const pool = a ? a.alternativeIds
    : period === 'lunch' ? ['walk', 'indoorwalk', 'chair', 'bike', 'stretch'] : ['stretch', 'balance', 'indoorwalk'];
  const others = PERIODS.filter((p) => p !== period).map((p) => plan.days[date]?.[p]?.id);
  const list = pool.filter((id) => id !== cur?.id && !others.includes(id) && isEligible(id, profile, season)).filter((id) => {
    const day = { ...plan.days[date], [period]: slot(id, 1) };
    return !dayConflict(prev, day) && !dayConflict(day, next);
  }).map((id) => ({ id, minutes: minutesFor(id, profile, period) }));
  if (!isRest(cur)) list.push({ id: REST, minutes: 0 });
  return list;
}

const patchSlot = (plan, date, period, fn) => {
  const day = plan.days[date];
  if (!day?.[period]) return plan;
  return { ...plan, days: { ...plan.days, [date]: { ...day, [period]: fn(day[period]) } } };
};
// 대체운동 적용 (그 시간대만 바뀜)
export const setSlot = (plan, date, period, id, minutes) => patchSlot(plan, date, period, () => slot(id, id === REST ? 0 : minutes));
// 완료 체크 (휴식은 완료 대상이 아님)
export const toggleCompleted = (plan, date, period, at = new Date().toISOString()) => patchSlot(plan, date, period, (s) => {
  if (isRest(s)) return s;
  if (s.completed) { const { completedAt, completedMinutes, ...restOf } = s; return { ...restOf, completed: false }; }
  return { ...s, completed: true, completedAt: at };
});
// 실제로 운동한 시간(분) 기록 → 완료 칼로리를 다시 추정
export const setCompletedMinutes = (plan, date, period, minutes) => patchSlot(plan, date, period, (s) => {
  const m = Math.max(0, Math.min(180, Math.round(Number(minutes) || 0)));
  return m ? { ...s, completedMinutes: m } : (() => { const { completedMinutes, ...restOf } = s; return restOf; })();
});
export const toggleLocked = (plan, date, period) => patchSlot(plan, date, period, (s) => ({ ...s, locked: !s.locked }));

// 한 칸의 계획/완료 시간·칼로리
export function slotInfo(s, kg) {
  const a = EX_BY_ID[s?.id];
  if (!a) return { rest: true, minutes: 0, kcal: 0, doneMinutes: 0, doneKcal: 0 };
  const doneMinutes = s.completed ? (s.completedMinutes || s.minutes) : 0;
  return { rest: false, activity: a, minutes: s.minutes, kcal: estimateKcal(a.met, kg, s.minutes), doneMinutes, doneKcal: estimateKcal(a.met, kg, doneMinutes) };
}

// 하루 합계: 계획과 완료를 구분. 휴식은 완료율 분모에서 제외
export function calculateDailyTotals(day, kg) {
  const t = { minutes: 0, kcal: 0, count: 0, doneMinutes: 0, doneKcal: 0, done: 0 };
  for (const p of PERIODS) {
    const x = slotInfo(day?.[p], kg);
    if (x.rest) continue;
    t.minutes += x.minutes; t.kcal += x.kcal; t.count += 1;
    if (day[p].completed) { t.done += 1; t.doneMinutes += x.doneMinutes; t.doneKcal += x.doneKcal; }
  }
  t.rate = t.count ? t.done / t.count : 0;
  return t;
}

// 월간 통계: 운동 시간, 예상 칼로리, 유산소/근력/균형 횟수, 완료율
export function monthStats(plan, kg) {
  const s = { minutes: 0, kcal: 0, count: 0, doneMinutes: 0, doneKcal: 0, done: 0, restDays: 0, kinds: { aerobic: { planned: 0, done: 0 }, strength: { planned: 0, done: 0 }, balance: { planned: 0, done: 0 } } };
  for (const date of monthDates(plan.month)) {
    const day = plan.days[date];
    const t = calculateDailyTotals(day, kg);
    for (const k of ['minutes', 'kcal', 'count', 'doneMinutes', 'doneKcal', 'done']) s[k] += t[k];
    if (isRest(day?.lunch)) s.restDays += 1;
    for (const p of PERIODS) {
      const kind = EX_BY_ID[day?.[p]?.id]?.kind;
      if (!s.kinds[kind]) continue;
      s.kinds[kind].planned += 1;
      if (day[p].completed) s.kinds[kind].done += 1;
    }
  }
  s.rate = s.count ? s.done / s.count : 0;
  return s;
}

// 단계별 운동방법에 실제 시간을 나눠 붙임 (합이 총 시간과 같게, 단계마다 1분 이상)
export function stepMinutes(steps, total) {
  const sum = steps.reduce((s, [w]) => s + w, 0) || 1;
  const n = steps.length;
  const t = Math.max(Math.round(total), n);
  const raw = steps.map(([w]) => (w / sum) * t);
  const out = raw.map((x) => Math.max(1, Math.floor(x)));
  let left = t - out.reduce((s, x) => s + x, 0);
  const order = raw.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
  for (let i = 0; left > 0; i += 1, left -= 1) out[order[i % n]] += 1;
  for (let i = 0; left < 0 && i < 50; i += 1) { const j = out.indexOf(Math.max(...out)); if (out[j] > 1) { out[j] -= 1; left += 1; } }
  return steps.map(([, text], i) => ({ minutes: out[i], text }));
}

// 저장된 월간 계획. 없으면 지금 설정으로 만든 기본 계획(누르기 전에는 저장하지 않음)
let memo = { key: '', plan: null };
export function getMonthPlan(state, ym) {
  const stored = state?.exercise?.plans?.[ym];
  if (stored?.days) return stored;
  const profile = exProfileOf(state);
  const key = `${ym}|${JSON.stringify(profile)}`;
  if (memo.key !== key) memo = { key, plan: generateMonthlyPlan(profile, ym) };
  return memo.plan;
}
export const hasStoredPlan = (state, ym) => !!state?.exercise?.plans?.[ym]?.days;
// 날짜 하나의 운동 { breakfast, lunch, dinner }
export const getDayPlan = (state, date) => getMonthPlan(state, date.slice(0, 7)).days[date] || null;
// 달 경계 검사용: 앞 달 마지막 날 / 다음 달 첫 날
export function neighborDays(state, ym) {
  const prevYm = addMonths(ym, -1); const nextYm = addMonths(ym, 1);
  return {
    prevDay: getMonthPlan(state, prevYm).days[`${prevYm}-${pad(daysInMonth(prevYm))}`] || null,
    nextDay: getMonthPlan(state, nextYm).days[`${nextYm}-01`] || null,
  };
}

// 한국 시간(Asia/Seoul) 기준 오늘 'YYYY-MM-DD'
export function getTodayInKorea(now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
    const get = (type) => parts.find((x) => x.type === type)?.value;
    if (get('year') && get('month') && get('day')) return `${get('year')}-${get('month')}-${get('day')}`;
  } catch { /* 시간대 지원이 없으면 기기 시간 */ }
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export { EXERCISES, EX_BY_ID };
