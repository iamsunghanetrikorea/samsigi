// 실버 운동플랜 — 운동 카탈로그 (운동플랜.md 4장)
// met: 대표적인 예시값(실제 강도에 따라 달라짐). min: 체력 단계별 주 운동 시간(분). range: 허용 시간 범위.
// kind: flex(유연)·balance(균형)·aerobic(유산소)·strength(근력)·activity(생활 활동)
// needs: 추천 조건 — facility(시설)·experience(경험 필요, 초급 제외, 관절 불편 시 제외)·seasons(추천 계절)
// steps: [비중, 설명] — 비중대로 실제 운동 시간을 나눠 보여 줌
const yt = (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;

export const EXERCISES = [
  {
    id: 'stretch', name: '전신 스트레칭', short: '스트레칭', kind: 'flex', met: 2.3, ic: 'stretch',
    min: { beginner: 10, intermediate: 10, advanced: 15 }, range: [5, 20],
    location: '집', equipment: ['튼튼한 의자'],
    steps: [[2, '앉아서 발목과 손목을 천천히 움직여요.'], [3, '어깨를 돌리고 팔을 편안하게 움직여요.'], [3, '의자에 앉아 허벅지 뒤와 종아리를 무리 없이 늘려요.'], [2, '편안하게 호흡하며 마무리해요.']],
    precautions: '아프지 않은 범위에서 반동 없이 천천히 늘려 주세요.',
    alternativeIds: ['balance', 'indoorwalk'], youtube: yt('시니어 아침 전신 스트레칭 10분'),
  },
  {
    id: 'balance', name: '균형 운동', short: '균형', kind: 'balance', met: 2.0, ic: 'balance',
    min: { beginner: 5, intermediate: 8, advanced: 10 }, range: [5, 10],
    location: '집', equipment: ['벽 또는 움직이지 않는 튼튼한 의자'],
    steps: [[1, '의자를 잡고 바르게 서요.'], [2, '양발에 체중을 좌우로 천천히 옮겨요.'], [1, '의자를 잡고 발뒤꿈치를 천천히 들었다 내려요.'], [1, '앉아서 편안하게 호흡해요.']],
    precautions: '꼭 의자나 벽을 잡고 하세요. 어지럽거나 불안정하면 바로 멈추고 앉아서 쉬세요.',
    alternativeIds: ['stretch'], youtube: yt('시니어 의자 낙상예방 균형운동'),
  },
  {
    id: 'walk', name: '평지 산책', short: '산책', kind: 'aerobic', met: 3.0, ic: 'walk',
    min: { beginner: 20, intermediate: 30, advanced: 40 }, range: [15, 45],
    location: '집 주변 평탄한 산책로', equipment: ['미끄럽지 않은 운동화'],
    steps: [[5, '천천히 걸으며 몸을 풀어요.'], [10, '대화할 수 있는 편안한 속도로 걸어요.'], [5, '속도를 줄여 마무리해요.']],
    precautions: '식후 불편함이 없을 때 시작해요. 추위·빙판·미세먼지·폭염으로 바깥 활동이 어려우면 실내 걷기로 바꿔 주세요.',
    alternativeIds: ['indoorwalk', 'bike', 'chair'], youtube: yt('시니어 올바른 걷기운동'),
  },
  {
    id: 'indoorwalk', name: '실내 걷기', short: '실내걷기', kind: 'aerobic', met: 3.0, ic: 'walk',
    min: { beginner: 15, intermediate: 20, advanced: 30 }, range: [10, 30],
    location: '집 안·복도', equipment: ['실내용 운동화'],
    steps: [[3, '제자리에서 천천히 걸으며 몸을 풀어요.'], [9, '팔을 가볍게 흔들며 집 안이나 복도를 걸어요.'], [3, '속도를 줄이고 숨을 골라요.']],
    precautions: '문턱·전선·매트에 걸리지 않게 바닥을 먼저 치워 두세요.',
    alternativeIds: ['walk', 'chair', 'stretch'], youtube: yt('시니어 실내 걷기 운동'),
  },
  {
    id: 'chair', name: '의자 근력 운동', short: '의자근력', kind: 'strength', muscle: 'lower', met: 3.0, ic: 'chair',
    min: { beginner: 15, intermediate: 20, advanced: 20 }, range: [10, 25],
    location: '집', equipment: ['팔걸이 없는 튼튼한 의자'],
    steps: [[3, '의자에 앉아 무릎을 번갈아 펴요.'], [5, '의자에서 천천히 일어섰다 앉기를 반복해요.'], [4, '의자를 잡고 서서 발뒤꿈치를 들었다 내려요.'], [3, '앉아서 팔을 앞과 위로 천천히 밀어요.']],
    precautions: '숨을 참지 말고, 무릎이 아프면 움직임을 작게 줄여요.',
    alternativeIds: ['gym', 'indoorwalk', 'stretch'], youtube: yt('시니어 의자 근력운동'),
  },
  {
    id: 'gym', name: '헬스 가벼운 근력', short: '헬스근력', kind: 'strength', muscle: 'full', met: 3.5, ic: 'strength',
    min: { beginner: 15, intermediate: 25, advanced: 30 }, range: [15, 30],
    needs: { facility: 'gym' },
    location: '헬스장', equipment: ['가벼운 기구 또는 아령', '수건과 물'],
    steps: [[3, '가벼운 걷기나 자전거로 몸을 덥혀요.'], [5, '다리 기구를 가벼운 무게로 10~12회 해요.'], [5, '등·가슴 기구를 가벼운 무게로 10~12회 해요.'], [2, '천천히 스트레칭하며 마무리해요.']],
    precautions: '가장 가벼운 무게부터, 숨을 참지 않고 해요. 기구 사용법은 직원에게 확인하세요.',
    alternativeIds: ['chair', 'indoorwalk'], youtube: yt('시니어 헬스 근력운동'),
  },
  {
    id: 'bike', name: '실내 자전거', short: '자전거', kind: 'aerobic', met: 4.0, ic: 'bike',
    min: { beginner: 20, intermediate: 30, advanced: 40 }, range: [15, 40],
    needs: { facility: 'bike' },
    location: '집 또는 헬스장', equipment: ['실내 자전거', '물'],
    steps: [[5, '가벼운 저항으로 천천히 페달을 돌려요.'], [10, '대화할 수 있는 속도로 꾸준히 타요.'], [5, '저항을 낮추고 천천히 마무리해요.']],
    precautions: '안장 높이를 맞추고, 무릎이 아프면 저항을 낮춰요.',
    alternativeIds: ['walk', 'indoorwalk', 'swim'], youtube: yt('시니어 실내자전거 운동'),
  },
  {
    id: 'swim', name: '수영·물속 걷기', short: '수영', kind: 'aerobic', met: 5.8, hard: true, ic: 'swim',
    min: { beginner: 20, intermediate: 30, advanced: 40 }, range: [15, 40],
    needs: { facility: 'pool' },
    location: '안전요원이 있는 수영장', equipment: ['수영복·수모·물안경'],
    steps: [[5, '물속에서 천천히 걸으며 몸을 풀어요.'], [10, '편한 영법이나 물속 걷기를 쉬엄쉬엄 해요.'], [5, '벽을 잡고 다리를 가볍게 풀며 마무리해요.']],
    precautions: '안전요원이 있는 곳에서만 하고, 혼자 깊은 곳에 가지 마세요. 숨이 차면 바로 쉬어요.',
    alternativeIds: ['bike', 'walk', 'indoorwalk'], youtube: yt('시니어 초급 수영 아쿠아로빅'),
  },
  {
    id: 'garden', name: '텃밭 가꾸기', short: '텃밭', kind: 'activity', met: 3.5, ic: 'garden',
    min: { beginner: 20, intermediate: 30, advanced: 40 }, range: [15, 40],
    needs: { facility: 'garden', seasons: ['spring', 'fall'] },
    location: '텃밭·마당', equipment: ['장갑과 모자', '낮은 의자'],
    steps: [[3, '손목과 허리를 가볍게 풀어요.'], [12, '물 주기·잡초 뽑기·흙 고르기를 번갈아 해요.'], [5, '도구를 정리하고 허리를 펴 줘요.']],
    precautions: '오래 쪼그려 앉지 말고 낮은 의자를 쓰세요. 한낮 더위는 피하고 물을 자주 마셔요.',
    alternativeIds: ['walk', 'indoorwalk'], youtube: yt('시니어 텃밭 가꾸기'),
  },
  {
    id: 'golf', name: '골프 연습', short: '골프', kind: 'activity', met: 3.0, ic: 'golf',
    min: { beginner: 25, intermediate: 30, advanced: 30 }, range: [20, 30],
    needs: { facility: 'golf', seasons: ['spring', 'fall'] },
    location: '골프 연습장', equipment: ['골프채', '장갑'],
    steps: [[5, '어깨·허리·손목을 충분히 풀어요.'], [15, '짧은 채로 가볍게 스윙 연습을 해요.'], [5, '천천히 스트레칭하며 마무리해요.']],
    precautions: '허리를 갑자기 비틀지 말고, 통증이 있으면 바로 쉬어요.',
    alternativeIds: ['walk', 'stretch'], youtube: yt('시니어 골프 스트레칭 기초'),
  },
  {
    id: 'hike', name: '완만한 등산', short: '등산', kind: 'aerobic', met: 5.3, hard: true, ic: 'hike',
    min: { beginner: 20, intermediate: 30, advanced: 40 }, range: [20, 40],
    needs: { experience: 'hike', seasons: ['spring', 'fall'] },
    location: '경사가 완만한 둘레길·낮은 산', equipment: ['등산화', '등산 스틱', '물'],
    steps: [[5, '평지에서 천천히 걸으며 몸을 풀어요.'], [15, '완만한 길을 일정한 속도로 걸어요.'], [10, '내려올 때는 보폭을 줄이고 천천히 걸어요.']],
    precautions: '혼자 가지 말고 미끄러운 날은 피하세요. 내려올 때는 스틱으로 무릎 부담을 덜어요.',
    alternativeIds: ['walk', 'bike'], youtube: yt('시니어 안전한 등산'),
  },
  {
    id: 'jog', name: '가벼운 달리기', short: '달리기', kind: 'aerobic', met: 6.0, hard: true, ic: 'run',
    min: { beginner: 10, intermediate: 15, advanced: 20 }, range: [10, 20],
    needs: { experience: 'jog', seasons: ['spring', 'fall'] },
    location: '평탄한 산책로·운동장', equipment: ['쿠션 좋은 운동화'],
    steps: [[5, '빠르게 걸으며 몸을 덥혀요.'], [5, '걷기와 가벼운 달리기를 번갈아 해요.'], [5, '천천히 걸으며 숨을 골라요.']],
    precautions: '달리기 경험이 있고 관절·심장에 문제가 없을 때만 하세요. 숨이 너무 차면 걷기로 바꿔요.',
    alternativeIds: ['walk', 'bike'], youtube: yt('시니어 초보 조깅'),
  },
  {
    id: 'tennis', name: '테니스 복식', short: '테니스', kind: 'aerobic', met: 4.5, ic: 'tennis',
    min: { beginner: 20, intermediate: 25, advanced: 30 }, range: [20, 30],
    needs: { experience: 'tennis', seasons: ['spring', 'fall'] },
    location: '테니스장', equipment: ['라켓', '테니스화'],
    steps: [[5, '손목·어깨·발목을 충분히 풀어요.'], [15, '복식으로 가볍게 공을 주고받아요.'], [5, '천천히 걸으며 스트레칭해요.']],
    precautions: '갑자기 방향을 바꾸거나 무리하게 뛰지 마세요. 경험이 있을 때만 하세요.',
    alternativeIds: ['walk', 'bike'], youtube: yt('시니어 테니스 기초'),
  },
];

export const EX_BY_ID = Object.fromEntries(EXERCISES.map((x) => [x.id, x]));

// 설정 화면에서 고르는 항목
export const FACILITIES = [
  { key: 'gym', label: '헬스장' },
  { key: 'bike', label: '실내 자전거' },
  { key: 'pool', label: '수영장 (안전요원 있음·수영 가능)' },
  { key: 'garden', label: '텃밭·마당' },
  { key: 'golf', label: '골프 연습장' },
];
export const EXPERIENCES = [
  { key: 'jog', label: '달리기' },
  { key: 'hike', label: '등산' },
  { key: 'tennis', label: '테니스' },
];
export const FITNESS = [
  { key: 'beginner', label: '초급' },
  { key: 'intermediate', label: '중급' },
  { key: 'advanced', label: '숙련' },
];
export const GOALS = [
  { key: 'health', label: '건강 유지' },
  { key: 'strength', label: '근력' },
  { key: 'endurance', label: '지구력' },
];
