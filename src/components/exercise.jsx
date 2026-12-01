import { useMemo, useState } from 'react';
import { Footprints, PersonStanding, Scale, Armchair, Waves, Dumbbell, Bike, Mountain, Sprout, HeartPulse, LandPlot, Volleyball, Coffee, Lock, ListOrdered, CirclePlay, Check, Repeat } from 'lucide-react';
import { useStore } from '../store';
import { EX_BY_ID } from '../data/exercises';
import { exProfileOf, getMonthPlan, getDayPlan, slotInfo, isRest, intensityOf, stepMinutes, PERIOD_LABEL, toggleCompleted, setCompletedMinutes, getTodayInKorea } from '../lib/exercise';
import { fmtDate, monthKey } from '../lib/date';
import { Modal } from './ui';
import { linkTarget } from '../pages/Restaurants';
import { go } from '../router';
import { t } from '../i18n';

export const EX_ICON = {
  walk: Footprints, run: HeartPulse, stretch: PersonStanding, balance: Scale, chair: Armchair,
  strength: Dumbbell, bike: Bike, swim: Waves, garden: Sprout, golf: LandPlot, hike: Mountain, tennis: Volleyball, rest: Coffee,
};

export function ExerciseIcon({ ic, size = 18 }) {
  const I = EX_ICON[ic] || Footprints;
  return <I aria-hidden size={size} strokeWidth={1.75} />;
}
// 운동 칸(slot)의 아이콘 — 휴식은 찻잔
export const slotIcon = (s) => (isRest(s) ? 'rest' : EX_BY_ID[s.id]?.ic);
export const kcalText = (n) => t('약 {n}kcal', { n: Math.round(n) });

// 운동 설정·계획을 읽고 저장하는 공통 훅 (홈·달력·운동계획 화면이 같은 저장 데이터를 씀)
export function useExercise() {
  const { state, update, notify } = useStore();
  const profile = useMemo(() => exProfileOf(state), [state.profile, state.exercise?.profile]);
  const planOf = (ym) => getMonthPlan(state, ym);
  const save = (...plans) => update('exercise', (x) => ({ ...x, plans: { ...x.plans, ...Object.fromEntries(plans.map((p) => [p.month, p])) } }));
  return { state, update, notify, profile, planOf, save };
}

// 끼니 카드 안의 '운동' 줄: 그 시간대 운동 이름·시간·예상 칼로리
// 누르면 그 자리에서 창이 열려 운동방법(단계별)과 영상보기·완료 버튼이 바로 보임
export function ExerciseLine({ date, meal }) {
  const { state, profile, save } = useExercise();
  const [open, setOpen] = useState(false);
  const s = getDayPlan(state, date)?.[meal];
  if (!s) return null;
  const x = slotInfo(s, profile.weightKg);
  const edit = (fn) => { const p = getMonthPlan(state, monthKey(date)); const next = fn(p); if (next !== p) save(next); };
  return (
    <div className="meal-row ex-row">
      <span className="meal-tag ex">{t('운동')}</span>
      <button className={`meal-main link ${s.completed ? 'ex-done' : ''}`} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span className="ex-ico" aria-hidden><ExerciseIcon ic={slotIcon(s)} size={26} /></span>
        <div>
          <div className="meal-title">{x.rest ? t('휴식') : t(x.activity.name)}{s.completed && <Check className="ex-check" aria-label={t('완료')} size={18} strokeWidth={2.5} />}</div>
          <div className="meal-sub">{x.rest ? t('이 시간은 쉬어요') : <>{t('{n}분', { n: s.minutes })} · {kcalText(x.kcal)}</>}</div>
        </div>
      </button>
      {open && (
        <Modal title={t('{date} {period} 운동', { date: fmtDate(date), period: t(PERIOD_LABEL[meal]) })} onClose={() => setOpen(false)}>
          <SlotCard date={date} period={meal} slot={s} profile={profile} alwaysOpen canComplete={date <= getTodayInKorea()}
            onToggle={(d, p) => edit((plan) => toggleCompleted(plan, d, p))}
            onMinutes={(d, p, v) => edit((plan) => setCompletedMinutes(plan, d, p, v))} />
          <button className="btn ghost" onClick={() => { setOpen(false); go('/exercise'); }}>{t('운동계획에서 바꾸기·한 달 보기')}</button>
        </Modal>
      )}
    </div>
  );
}

// 시간대 카드: 운동명·아이콘·시간·장소·준비물·강도·예상 칼로리 + 운동방법/영상보기/완료/대체운동
export function SlotCard({ date, period, slot, profile, canComplete = true, alwaysOpen = false, onToggle, onAlt, onLock, onMinutes }) {
  // alwaysOpen: 운동방법을 처음부터 펼쳐 두고 접는 단추는 뺌 (홈에서 운동을 눌러 연 창)
  const [open, setOpen] = useState(alwaysOpen);
  const x = slotInfo(slot, profile.weightKg);
  const a = x.activity;
  const time = profile.times?.[period];
  return (
    <article className={`ex-card ${slot?.completed ? 'done' : ''} ${x.rest ? 'rest' : ''}`}>
      <div className="meal-top">
        <span className="meal-label">{t(PERIOD_LABEL[period])}{time && <span className="ex-time">{time}</span>}</span>
        {slot?.completed && <span className="badge ok"><Check aria-hidden size={14} strokeWidth={2.5} />{t('완료')}</span>}
        {slot?.locked && <span className="badge"><Lock aria-hidden size={14} strokeWidth={2} />{t('고정')}</span>}
      </div>
      <div className="meal-main">
        <span className="ex-ico big" aria-hidden><ExerciseIcon ic={slotIcon(slot)} size={30} /></span>
        {x.rest ? (
          <div>
            <div className="meal-title">{t('휴식')}</div>
            <div className="meal-sub">{t('이 시간은 쉬어요. 쉬는 것도 운동 계획의 일부예요.')}</div>
          </div>
        ) : (
          <div>
            <div className="meal-title">{t(a.name)}</div>
            <div className="meal-sub">{t('{n}분', { n: slot.minutes })} · {kcalText(x.kcal)} · {t('강도')} {t(intensityOf(a.met))}</div>
            <div className="meal-sub">{t('장소')}: {t(a.location)} · {t('준비물')}: {a.equipment.map((e) => t(e)).join(', ')}</div>
          </div>
        )}
      </div>
      {open && !x.rest && (
        <div className="ex-how">
          <ol className="ex-steps">
            {stepMinutes(a.steps, slot.minutes).map((st, i) => <li key={i}><b>{t('{n}분', { n: st.minutes })}</b> {t(st.text)}</li>)}
          </ol>
          <p className="notice small">{t(a.precautions)}</p>
          {slot.completed && onMinutes && (
            <label className="field ex-actual"><span>{t('실제로 운동한 시간(분)')}</span>
              <input type="number" inputMode="numeric" min="1" max="180" value={slot.completedMinutes ?? slot.minutes} onChange={(e) => onMinutes(date, period, e.target.value)} />
              <span className="muted small">{t('완료 {min}분 · {kcal}', { min: x.doneMinutes, kcal: kcalText(x.doneKcal) })}</span>
            </label>
          )}
          {onLock && <button className={`btn small ${slot.locked ? 'on' : 'ghost'}`} aria-pressed={!!slot.locked} onClick={() => onLock(date, period)}><Lock aria-hidden size={16} strokeWidth={1.75} />{slot.locked ? t('고정 풀기') : t('이 운동 고정')}</button>}
          {onLock && <p className="muted small ex-hint">{t('고정하면 ‘운동추천’을 눌러도 바뀌지 않아요.')}</p>}
        </div>
      )}
      <div className="ex-actions no-print">
        {x.rest ? (
          onAlt && <button className="btn small" onClick={() => onAlt(date, period)}><Repeat aria-hidden size={16} strokeWidth={1.75} />{t('운동 넣기')}</button>
        ) : (
          <>
            {!alwaysOpen && <button className={`btn small ${open ? 'on' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)}><ListOrdered aria-hidden size={16} strokeWidth={1.75} />{t('운동방법')}</button>}
            <a className="btn small" href={a.youtube} {...linkTarget()}><CirclePlay aria-hidden size={16} strokeWidth={1.75} />{t('영상보기')}</a>
            {onToggle && <button className={`btn small ${slot.completed ? 'on' : 'primary'}`} aria-pressed={!!slot.completed} disabled={!canComplete} title={canComplete ? '' : t('아직 오지 않은 날이에요')} onClick={() => onToggle(date, period)}><Check aria-hidden size={16} strokeWidth={2.25} />{slot.completed ? t('완료 취소') : t('완료')}</button>}
            {onAlt && <button className="btn small" disabled={slot.completed} title={slot.completed ? t('완료한 운동은 바꾸지 않아요') : ''} onClick={() => onAlt(date, period)}><Repeat aria-hidden size={16} strokeWidth={1.75} />{t('대체운동')}</button>}
          </>
        )}
      </div>
    </article>
  );
}
