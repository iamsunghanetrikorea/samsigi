import { Footprints, PersonStanding, Accessibility, Waves, Activity, Dumbbell, Bike, Mountain, Sprout, HeartPulse } from 'lucide-react';
import { useStore } from '../store';
import { exerciseFor, EX_MEAL_LABEL } from '../lib/exercise';
import { t } from '../i18n';

export const EX_ICON = {
  walk: Footprints, run: HeartPulse, stretch: PersonStanding, chair: Accessibility,
  breath: Waves, gym: Activity, home: Activity, strength: Dumbbell, bike: Bike,
  stairs: Mountain, garden: Sprout,
};

export function ExerciseIcon({ ic, size = 18 }) {
  const I = EX_ICON[ic] || Footprints;
  return <I aria-hidden size={size} strokeWidth={1.75} />;
}

// 끼니 카드 아래 한 줄: 아이콘 · 운동 이름 · 권장 시간
export function ExerciseLine({ date, meal, className = '' }) {
  const { state } = useStore();
  const ex = exerciseFor(date, meal, state.profile);
  if (!ex) return null;
  return (
    <div className={`ex-line ${className}`}>
      <ExerciseIcon ic={ex.ic} />
      <span className="ex-label">{t(EX_MEAL_LABEL[meal])}</span>
      <b className="ex-name">{t(ex.name)}</b>
      <span className="ex-min">{t('{n}분', { n: ex.min })}</span>
    </div>
  );
}
