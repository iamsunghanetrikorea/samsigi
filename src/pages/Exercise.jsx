import { useEffect, useRef, useState } from 'react';
import { Settings as SettingsIcon, Sparkles, Shuffle, CalendarDays, ChartNoAxesColumn, HeartPulse } from 'lucide-react';
import { useExercise, SlotCard, ExerciseIcon, slotIcon, kcalText } from '../components/exercise';
import { Modal, Seg } from '../components/ui';
import { EX_BY_ID, EXERCISES, FACILITIES, EXPERIENCES, FITNESS, GOALS } from '../data/exercises';
import {
  PERIODS, PERIOD_LABEL, REST, DEFAULT_EX_PROFILE, getMonthPlan, neighborDays, getTodayInKorea, exProfileOf, ageGroup,
  regenerateUncompleted, regenerateToday, alternativesFor, applyProfile, setSlot, toggleCompleted, toggleLocked, setCompletedMinutes,
  calculateDailyTotals, monthStats, slotInfo, isRest, intensityOf,
} from '../lib/exercise';
import { monthKey, monthDates, addMonths, fmtDate, fmtMonth, parse } from '../lib/date';
import { go } from '../router';
import { t } from '../i18n';

// 한국 시간 기준 오늘. 자정이 지나거나 앱으로 돌아오면 다시 계산
function useToday() {
  const [d, setD] = useState(() => getTodayInKorea());
  useEffect(() => {
    const f = () => setD(getTodayInKorea());
    const id = setInterval(f, 60000);
    document.addEventListener('visibilitychange', f);
    window.addEventListener('focus', f);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', f); window.removeEventListener('focus', f); };
  }, []);
  return d;
}

const WHY_NOT = {
  done: '바꿀 수 있는 운동이 없어요. 모두 완료했거나 고정해 두었어요.',
  same: '지금 설정으로는 다른 조합을 만들 수 없어요. 설정에서 이용 시설이나 선호 운동을 더해 보세요.',
  past: '지난 달 기록은 바꾸지 않아요.',
};

export default function Exercise() {
  const { state, update, notify, profile, save } = useExercise();
  const td = useToday();
  const curYm = monthKey(td);
  const [ym, setYm] = useState(curYm);
  const [sel, setSel] = useState(null);
  const [alt, setAlt] = useState(null); // 대체운동을 고르는 칸 { date, period }
  const [settings, setSettings] = useState(false);
  const calRef = useRef(null);

  const kg = profile.weightKg;
  const plan = getMonthPlan(state, ym);
  const todayPlan = getMonthPlan(state, curYm);
  const todayDay = todayPlan.days[td];
  const dates = monthDates(ym);
  const lead = (parse(dates[0]).getDay() + 6) % 7; // 월요일 시작
  const selected = sel && dates.includes(sel) ? sel : null;
  const stats = monthStats(plan, kg);

  // 그 날짜가 든 달의 계획을 고쳐서 저장 (오늘 화면·달력·홈이 같은 데이터를 씀)
  const edit = (date, fn) => {
    const p = getMonthPlan(state, monthKey(date));
    const next = fn(p);
    if (next !== p) save(next);
  };
  const onToggle = (date, period) => edit(date, (p) => toggleCompleted(p, date, period));
  const onLock = (date, period) => edit(date, (p) => toggleLocked(p, date, period));
  const onMinutes = (date, period, v) => edit(date, (p) => setCompletedMinutes(p, date, period, v));

  // 운동추천: 그 달의 미완료 일정을 새 조합으로 (완료·고정 기록은 유지, 지난 날짜는 그대로)
  const recommend = (month) => {
    if (month < curYm) { notify(WHY_NOT.past); return; }
    const r = regenerateUncompleted(getMonthPlan(state, month), profile, { from: month === curYm ? td : null, prevDay: neighborDays(state, month).prevDay });
    if (!r.changed) { notify(WHY_NOT[r.reason]); return; }
    save(r.plan);
    notify(t('{month}의 남은 운동을 새로 추천했어요 (완료·고정한 운동은 그대로)', { month: fmtMonth(month) }));
  };
  const changeToday = () => {
    const r = regenerateToday(todayPlan, profile, td, neighborDays(state, curYm));
    if (!r.changed) { notify(WHY_NOT[r.reason]); return; }
    save(r.plan);
    notify('오늘의 미완료 운동만 바꿨어요');
  };
  const pick = (id, minutes) => {
    edit(alt.date, (p) => setSlot(p, alt.date, alt.period, id, minutes));
    notify(id === REST ? '휴식으로 바꿨어요' : t("'{name}'(으)로 바꿨어요", { name: t(EX_BY_ID[id].name) }));
    setAlt(null);
  };
  const saveSettings = (draft) => {
    const next = exProfileOf({ ...state, exercise: { ...state.exercise, profile: draft } });
    update('exercise', (x) => ({
      ...x, profile: draft,
      // 이미 저장된 이번 달·다음 달들의 남은 일정에 새 설정을 반영 (완료·고정 기록은 유지)
      plans: Object.fromEntries(Object.entries(x.plans || {}).map(([m, p]) => [m, m < curYm ? p : applyProfile(p, next, { from: m === curYm ? td : null })])),
    }));
    setSettings(false);
    notify('운동 설정을 저장하고 남은 일정에 반영했어요');
  };

  const cards = (date, day) => PERIODS.map((p) => (
    <SlotCard key={p} date={date} period={p} slot={day[p]} profile={profile} canComplete={date <= td}
      onToggle={onToggle} onAlt={(d, q) => setAlt({ date: d, period: q })} onLock={onLock} onMinutes={onMinutes} />
  ));

  return (
    <div className="stack ex-page">
      <div className="row between wrap">
        <h1>{t('실버 운동플랜')}</h1>
        <button className="btn ghost" onClick={() => setSettings(true)}><SettingsIcon aria-hidden size={18} strokeWidth={1.75} />{t('운동 설정')}</button>
      </div>
      <p className="muted small ex-who">
        {t('{age}세', { age: profile.age })} ({t(ageGroup(profile.age))}) · {profile.weightKg}kg · {t(FITNESS.find((f) => f.key === profile.fitness)?.label)} · {t(GOALS.find((g) => g.key === profile.goal)?.label)}
      </p>
      {profile.isExample && (
        <p className="notice">
          {t('지금은 기본 예시 설정(초급·건강 유지)으로 추천하고 있어요. ‘운동 설정’에서 내 체력과 이용할 수 있는 시설을 알려 주세요.')}
          {profile.bodyExample && ` ${t('체중을 몰라 예시 체중 65kg으로 칼로리를 계산했어요.')}`}
        </p>
      )}

      <section className="panel ex-today">
        <div className="row between wrap">
          <h2><HeartPulse aria-hidden size={20} strokeWidth={1.75} />{t('오늘의 운동')} <span className="day-date">{fmtDate(td)}</span></h2>
          <button className="btn small ghost" onClick={() => { setYm(curYm); calRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}><CalendarDays aria-hidden size={16} strokeWidth={1.75} />{t('월간 운동표')}</button>
        </div>
        {todayDay && <div className="meals">{cards(td, todayDay)}</div>}
        {todayDay && <DayTotals day={todayDay} kg={kg} />}
        <div className="ex-main-actions no-print">
          <button className="btn primary big" onClick={() => recommend(curYm)}><Sparkles aria-hidden size={20} strokeWidth={1.75} />{t('운동추천')}</button>
          <button className="btn" onClick={changeToday}><Shuffle aria-hidden size={18} strokeWidth={1.75} />{t('오늘만 변경')}</button>
        </div>
        <p className="muted small">{t('세 시간대를 모두 해야 하는 것은 아니에요. 몸 상태에 맞게 하나만 해도 좋아요.')}</p>
      </section>

      <section className="panel" ref={calRef}>
        <h2><CalendarDays aria-hidden size={20} strokeWidth={1.75} />{t('월간 운동표')}</h2>
        <div className="pager">
          <button className="btn ghost" onClick={() => { setYm(addMonths(ym, -1)); setSel(null); }} aria-label={t('이전 달')}>◀<span className="hide-narrow"> {t('이전 달')}</span></button>
          <b>{fmtMonth(ym)}</b>
          <button className="btn ghost" onClick={() => { setYm(addMonths(ym, 1)); setSel(null); }} aria-label={t('다음 달')}><span className="hide-narrow">{t('다음 달')} </span>▶</button>
        </div>
        {ym !== curYm && (
          <div className="row wrap no-print">
            {ym > curYm && <button className="btn soft" onClick={() => recommend(ym)}><Sparkles aria-hidden size={18} strokeWidth={1.75} />{t('이 달 운동추천')}</button>}
            <button className="btn ghost" onClick={() => { setYm(curYm); setSel(null); }}>{t('이번 달로')}</button>
          </div>
        )}
        <div className="exc" role="grid" aria-label={t('{month} 운동 달력', { month: fmtMonth(ym) })}>
          {['월', '화', '수', '목', '금', '토', '일'].map((w) => <div key={w} className="cal-h" role="columnheader">{t(w)}</div>)}
          {Array.from({ length: lead }, (_, i) => <div key={`e${i}`} />)}
          {dates.map((d) => {
            const day = plan.days[d];
            const tt = calculateDailyTotals(day, kg);
            const wd = parse(d).getDay();
            const names = PERIODS.map((p) => `${t(PERIOD_LABEL[p])} ${isRest(day[p]) ? t('휴식') : `${t(EX_BY_ID[day[p].id].name)} ${t('{n}분', { n: day[p].minutes })}${day[p].completed ? ` ${t('완료')}` : ''}`}`).join(', ');
            return (
              <button key={d} role="gridcell" aria-pressed={d === selected} aria-label={`${fmtDate(d)} ${names}`}
                className={`exc-d ${d === selected ? 'sel' : ''} ${d === td ? 'today' : ''} ${wd === 0 ? 'sun' : wd === 6 ? 'sat' : ''}`} onClick={() => setSel(d === selected ? null : d)}>
                <span className="cal-n">{Number(d.slice(8))}</span>
                <span className="exc-slots">
                  {PERIODS.map((p) => (
                    <span key={p} className={`exc-s ${day[p].completed ? 'done' : ''} ${isRest(day[p]) ? 'rest' : ''}`}>
                      <ExerciseIcon ic={slotIcon(day[p])} size={13} />
                      <span className="exc-name">{isRest(day[p]) ? t('휴식') : `${t(EX_BY_ID[day[p].id].short)} ${day[p].minutes}`}</span>
                    </span>
                  ))}
                </span>
                <span className="cal-k">{tt.count ? <>{t('{n}분', { n: tt.minutes })}<span className="exc-kcal"> · {Math.round(tt.kcal)}kcal</span></> : t('휴식')}</span>
              </button>
            );
          })}
        </div>
        <p className="muted small">{t('날짜를 누르면 그날의 운동방법·준비물·주의사항을 볼 수 있어요. 색이 채워진 그림은 완료한 운동이에요.')}</p>
        {selected && (
          <div className="ex-sel">
            <h3>{fmtDate(selected)}</h3>
            <div className="meals">{cards(selected, plan.days[selected])}</div>
            <DayTotals day={plan.days[selected]} kg={kg} />
          </div>
        )}
      </section>

      <section className="panel">
        <h2><ChartNoAxesColumn aria-hidden size={20} strokeWidth={1.75} />{t('{month} 운동 통계', { month: fmtMonth(ym) })} <span className="est">{t('추정치')}</span></h2>
        <div className="kpis ex-kpis">
          <div><span className="muted small">{t('완료한 운동 시간')}</span><b>{t('{n}분', { n: stats.doneMinutes })}</b><span className="muted small">{t('계획 {n}분', { n: stats.minutes })}</span></div>
          <div><span className="muted small">{t('완료한 예상 칼로리')}</span><b>{Math.round(stats.doneKcal).toLocaleString()}kcal</b><span className="muted small">{t('계획 {n}kcal', { n: Math.round(stats.kcal).toLocaleString() })}</span></div>
          <div><span className="muted small">{t('유산소')}</span><b>{t('{n}회', { n: stats.kinds.aerobic.done })}</b><span className="muted small">{t('계획 {n}회', { n: stats.kinds.aerobic.planned })}</span></div>
          <div><span className="muted small">{t('근력')}</span><b>{t('{n}회', { n: stats.kinds.strength.done })}</b><span className="muted small">{t('계획 {n}회', { n: stats.kinds.strength.planned })}</span></div>
          <div><span className="muted small">{t('균형')}</span><b>{t('{n}회', { n: stats.kinds.balance.done })}</b><span className="muted small">{t('계획 {n}회', { n: stats.kinds.balance.planned })}</span></div>
          <div><span className="muted small">{t('완료율')}</span><b>{Math.round(stats.rate * 100)}%</b><span className="muted small">{t('{a}/{b}개 (휴식 제외)', { a: stats.done, b: stats.count })}</span></div>
        </div>
        <Progress value={stats.rate} label={t('완료율')} />
      </section>

      <section className="card">
        <h2>{t('안전하게 운동하려면')}</h2>
        <ul className="ex-safe">
          <li>{t('심혈관 질환, 최근 수술, 반복되는 낙상, 심한 관절통이 있으면 운동 범위를 의료진과 먼저 상의하세요.')}</li>
          <li><b>{t('가슴 통증, 실신, 심한 호흡곤란이 생기면 즉시 멈추고 응급 도움을 요청하세요.')}</b></li>
          <li>{t('준비운동과 정리운동은 운동 시간에 들어 있어요. 균형 운동은 꼭 의자나 벽을 잡고 하세요.')}</li>
          <li>{t('장기 목표는 주 150분 유산소, 근력 주 2일, 균형 주 3일이지만 처음부터 채우려 하지 말고 조금씩 늘려 주세요.')}</li>
          <li>{t('실제 날씨는 확인하지 않고 계절 기준으로만 추천해요. 미세먼지·폭염·빙판일 때는 실내 운동으로 바꿔 주세요.')}</li>
          <li>{t('칼로리는 MET 예시값으로 계산한 총 소모량 추정치예요 (MET × 3.5 × 체중 ÷ 200 × 분).')}</li>
          <li>{t('‘영상보기’는 유튜브 검색 결과로 연결돼요. 개별 영상은 검증하지 않았어요.')}</li>
        </ul>
      </section>

      {alt && <AltModal state={state} profile={profile} at={alt} onPick={pick} onClose={() => setAlt(null)} />}
      {settings && <SettingsModal profile={profile} onSave={saveSettings} onClose={() => setSettings(false)} />}
    </div>
  );
}

function Progress({ value, label }) {
  const pct = Math.round((value || 0) * 100);
  return (
    <div className="nbar-track ex-progress" role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="nbar-fill ok" style={{ width: `${pct}%` }} />
    </div>
  );
}

// 하루 합계: 계획과 완료를 나눠 보여 줌 (휴식은 완료율에서 제외)
function DayTotals({ day, kg }) {
  const tt = calculateDailyTotals(day, kg);
  if (!tt.count) return <p className="muted small">{t('이 날은 쉬는 날이에요.')}</p>;
  return (
    <div className="ex-totals">
      <div className="row between wrap">
        <span>{t('계획')} <b>{t('{n}분', { n: tt.minutes })}</b> · {kcalText(tt.kcal)} <span className="est">{t('추정치')}</span></span>
        <span>{t('완료')} <b>{t('{n}분', { n: tt.doneMinutes })}</b> · {kcalText(tt.doneKcal)} · {t('{a}/{b}개', { a: tt.done, b: tt.count })}</span>
      </div>
      <Progress value={tt.rate} label={t('오늘 완료율')} />
    </div>
  );
}

function AltModal({ state, profile, at, onPick, onClose }) {
  const plan = getMonthPlan(state, monthKey(at.date));
  const list = alternativesFor(plan, profile, at.date, at.period, neighborDays(state, monthKey(at.date)));
  return (
    <Modal title={t('{date} {period} 대체운동', { date: fmtDate(at.date), period: t(PERIOD_LABEL[at.period]) })} onClose={onClose}>
      <p className="muted">{t('내 설정과 계절, 앞뒤 날의 운동을 살펴 지금 바꿔도 안전한 운동만 보여 드려요. 피곤하거나 아프면 휴식을 고르세요.')}</p>
      <ul className="choice-list">
        {list.map(({ id, minutes }) => {
          const x = slotInfo({ id, minutes }, profile.weightKg);
          return (
            <li key={id}>
              <button className="choice" onClick={() => onPick(id, minutes)}>
                <span className="ex-ico" aria-hidden><ExerciseIcon ic={id === REST ? 'rest' : x.activity.ic} size={26} /></span>
                <span className="choice-body">
                  <b>{id === REST ? t('휴식') : t(x.activity.name)}</b>
                  <span className="meal-sub">{id === REST ? t('이 시간은 쉬어요') : <>{t('{n}분', { n: minutes })} · {kcalText(x.kcal)} · {t('강도')} {t(intensityOf(x.activity.met))}</>}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

function SettingsModal({ profile, onSave, onClose }) {
  const [d, setD] = useState(() => ({
    fitness: profile.fitness, goal: profile.goal, maxMinutes: profile.maxMinutes, joint: !!profile.joint,
    experience: { ...profile.experience }, facilities: { ...profile.facilities }, prefs: [...profile.prefs], times: { ...profile.times },
  }));
  const set = (patch) => setD((x) => ({ ...x, ...patch }));
  const flip = (key, k) => set({ [key]: { ...d[key], [k]: !d[key][k] } });
  // 지금 고른 시설·경험으로 할 수 있는 운동만 선호 운동 후보로
  const possible = EXERCISES.filter((a) => (!a.needs?.facility || d.facilities[a.needs.facility]) && (!a.needs?.experience || d.experience[a.needs.experience]));
  const save = () => onSave({ ...d, prefs: d.prefs.filter((id) => possible.some((a) => a.id === id)) });
  return (
    <Modal title={t('운동 설정')} onClose={onClose}>
      <div className="stack">
        <p className="muted small">
          {t('{age}세', { age: profile.age })} ({t(ageGroup(profile.age))}) · {profile.weightKg}kg — {t('나이와 체중은 ‘내 정보’에서 바꿀 수 있어요. 나이만으로 강도를 정하지 않고 체력과 몸 상태를 먼저 봐요.')}{' '}
          <button className="linklike" onClick={() => { onClose(); go('/settings'); }}>{t('내 정보 열기')}</button>
        </p>
        <div><div className="field-label">{t('체력')}</div><Seg label={t('체력')} value={d.fitness} onChange={(v) => set({ fitness: v })} options={FITNESS.map((f) => ({ value: f.key, label: t(f.label) }))} /></div>
        <div><div className="field-label">{t('운동 목표')}</div><Seg label={t('운동 목표')} value={d.goal} onChange={(v) => set({ goal: v })} options={GOALS.map((g) => ({ value: g.key, label: t(g.label) }))} /></div>
        <div><div className="field-label">{t('하루에 운동할 수 있는 시간')}</div><Seg label={t('하루에 운동할 수 있는 시간')} value={d.maxMinutes} onChange={(v) => set({ maxMinutes: v })} options={[20, 30, 40, 60, 90].map((n) => ({ value: n, label: t('{n}분', { n }) }))} /></div>
        <div>
          <div className="field-label">{t('이용할 수 있는 시설')}</div>
          <div className="chips">{FACILITIES.map((f) => <button key={f.key} className={`chip ${d.facilities[f.key] ? 'on' : ''}`} aria-pressed={!!d.facilities[f.key]} onClick={() => flip('facilities', f.key)}>{t(f.label)}</button>)}</div>
          <p className="muted small">{t('수영장은 안전요원이 있고 수영을 할 수 있을 때만 켜 주세요.')}</p>
        </div>
        <div>
          <div className="field-label">{t('해 본 적이 있는 운동')}</div>
          <div className="chips">{EXPERIENCES.map((f) => <button key={f.key} className={`chip ${d.experience[f.key] ? 'on' : ''}`} aria-pressed={!!d.experience[f.key]} onClick={() => flip('experience', f.key)}>{t(f.label)}</button>)}</div>
          <p className="muted small">{t('달리기·등산·테니스는 경험이 있고 체력이 중급 이상이며 관절이 불편하지 않을 때만, 봄·가을에 추천해요.')}</p>
        </div>
        <label className="check big"><input type="checkbox" checked={d.joint} onChange={(e) => set({ joint: e.target.checked })} /> {t('무릎·허리 등 관절이 불편해요')}</label>
        <div>
          <div className="field-label">{t('좋아하는 운동 (먼저 추천해요)')}</div>
          <div className="chips">{possible.map((a) => <button key={a.id} className={`chip ${d.prefs.includes(a.id) ? 'on' : ''}`} aria-pressed={d.prefs.includes(a.id)} onClick={() => set({ prefs: d.prefs.includes(a.id) ? d.prefs.filter((x) => x !== a.id) : [...d.prefs, a.id] })}>{t(a.name)}</button>)}</div>
        </div>
        <div>
          <div className="field-label">{t('운동하는 시각')}</div>
          <div className="ex-times">
            {PERIODS.map((p) => <label key={p} className="field"><span>{t(PERIOD_LABEL[p])}</span><input type="time" value={d.times[p] || DEFAULT_EX_PROFILE.times[p]} onChange={(e) => set({ times: { ...d.times, [p]: e.target.value } })} /></label>)}
          </div>
        </div>
        <button className="btn primary big" onClick={save}>{t('저장하기')}</button>
      </div>
    </Modal>
  );
}
