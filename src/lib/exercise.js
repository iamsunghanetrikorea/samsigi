// 끼니별 운동 플랜 — 아침·점심·저녁마다 그날의 운동을 하나 제안한다.
// 프로필(활동량·나이·건강 상태)로 강도를 고르고, 날짜로 돌아가며 뽑으므로 따로 저장할 값이 없다.

export const EX_MEAL_LABEL = { breakfast: '아침 운동', lunch: '점심 운동', dinner: '저녁 운동' };

// name: 보여 줄 이름, short: 달력처럼 좁은 곳에 쓰는 짧은 이름, min: 권장 시간(분), ic: 아이콘 열쇠
const e = (name, short, min, ic) => ({ name, short, min, ic });

const POOL = {
  easy: {
    breakfast: [
      e('목·어깨 가볍게 풀기', '스트레칭', 10, 'stretch'),
      e('집 앞 천천히 걷기', '걷기', 15, 'walk'),
      e('앉아서 다리 들어올리기', '의자 운동', 10, 'chair'),
      e('팔 돌리며 숨 고르기', '맨손 체조', 10, 'breath'),
      e('실내에서 제자리 걷기', '실내 걷기', 10, 'walk'),
    ],
    lunch: [
      e('식후 천천히 걷기', '걷기', 15, 'walk'),
      e('집안일로 몸 움직이기', '집안일', 15, 'home'),
      e('화단·마당 돌보기', '마당일', 20, 'garden'),
      e('계단 한 층 오르내리기', '계단', 10, 'stairs'),
      e('동네 한 바퀴 걷기', '걷기', 20, 'walk'),
    ],
    dinner: [
      e('저녁 산책', '산책', 20, 'walk'),
      e('허리·종아리 펴기', '스트레칭', 10, 'stretch'),
      e('앉아서 발뒤꿈치 들기', '의자 운동', 10, 'chair'),
      e('숨 고르기와 가벼운 명상', '호흡', 10, 'breath'),
      e('어깨와 등 펴기', '스트레칭', 10, 'stretch'),
    ],
  },
  mid: {
    breakfast: [
      e('전신 스트레칭', '스트레칭', 15, 'stretch'),
      e('빠르게 걷기', '빠른 걷기', 20, 'walk'),
      e('맨손 체조', '체조', 15, 'gym'),
      e('계단 오르내리기', '계단', 10, 'stairs'),
      e('아침 산책', '산책', 25, 'walk'),
    ],
    lunch: [
      e('식후 걷기', '걷기', 25, 'walk'),
      e('자전거 타기', '자전거', 30, 'bike'),
      e('밭일·집안일', '집안일', 30, 'garden'),
      e('장보며 걷기', '걷기', 25, 'walk'),
      e('스쿼트와 런지', '근력', 15, 'strength'),
    ],
    dinner: [
      e('저녁 걷기', '걷기', 30, 'walk'),
      e('코어·배 운동', '코어', 15, 'strength'),
      e('아령으로 가벼운 근력 운동', '근력', 20, 'strength'),
      e('스트레칭과 요가', '요가', 20, 'stretch'),
      e('동네 두 바퀴 걷기', '걷기', 25, 'walk'),
    ],
  },
  strong: {
    breakfast: [
      e('빠른 걷기와 가벼운 달리기', '달리기', 30, 'run'),
      e('맨손 근력 운동', '근력', 25, 'strength'),
      e('자전거 타기', '자전거', 30, 'bike'),
      e('전신 스트레칭', '스트레칭', 20, 'stretch'),
      e('제자리 뛰기와 줄넘기', '유산소', 20, 'run'),
    ],
    lunch: [
      e('밭일·바깥일', '밭일', 60, 'garden'),
      e('자전거로 멀리 다녀오기', '자전거', 40, 'bike'),
      e('빠르게 걷기', '빠른 걷기', 40, 'walk'),
      e('계단 오르기', '계단', 20, 'stairs'),
      e('가까운 산 오르기', '등산', 60, 'stairs'),
    ],
    dinner: [
      e('저녁 달리기', '달리기', 30, 'run'),
      e('스쿼트와 팔굽혀펴기', '근력', 25, 'strength'),
      e('스트레칭과 요가', '요가', 25, 'stretch'),
      e('자전거 타기', '자전거', 30, 'bike'),
      e('코어 운동', '코어', 20, 'strength'),
    ],
  },
};

// 활동량·나이·건강 상태로 운동 강도 고르기
export function exLevel(profile) {
  const p = profile || {};
  const age = Number(p.age) > 0 ? Number(p.age) : 65;
  const c = p.conditions || {};
  const care = !!(c.diabetes || c.hypertension || c.kidney);
  let lv = 'easy';
  if (p.activity === 'active') lv = 'strong';
  else if (p.activity === 'moderate') lv = age >= 80 ? 'easy' : 'mid';
  else if (p.activity === 'light') lv = age >= 75 ? 'easy' : 'mid';
  if (lv === 'strong' && (age >= 75 || care)) lv = 'mid';
  if (lv === 'mid' && care && age >= 80) lv = 'easy';
  return lv;
}

// 1970-01-01부터 며칠째 (날짜가 하루 바뀌면 운동도 바뀌게)
const dayIndex = (date) => {
  const [y, m, d] = String(date).split('-').map(Number);
  if (!y || !m || !d) return 0;
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
};
const OFFSET = { breakfast: 0, lunch: 2, dinner: 4 };

// 그 날 그 끼니의 운동 하나
export function exerciseFor(date, meal, profile) {
  const pool = POOL[exLevel(profile)]?.[meal];
  if (!date || !pool?.length) return null;
  const i = ((dayIndex(date) + (OFFSET[meal] || 0)) % pool.length + pool.length) % pool.length;
  return pool[i];
}

// 하루 세 끼의 운동 { breakfast, lunch, dinner }
export function dayExercises(date, profile) {
  return Object.fromEntries(Object.keys(OFFSET).map((k) => [k, exerciseFor(date, k, profile)]));
}

// 하루 운동 시간 합계(분)
export function dayExerciseMinutes(date, profile) {
  return Object.values(dayExercises(date, profile)).reduce((s, x) => s + (x?.min || 0), 0);
}
