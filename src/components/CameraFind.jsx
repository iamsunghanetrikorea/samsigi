import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, BookOpen, Plus, Sparkles, RotateCcw, ExternalLink, Check } from 'lucide-react';
import { useStore } from '../store';
import { Modal, Seg } from './ui';
import { go } from '../router';
import { RECIPES, RECIPE_BY_ID } from '../data/recipes';
import { PACK_BY_ID, syncPack } from '../data/recipePack';
import { ING } from '../data/ingredients';
import { isBasic, ingLabel, CAT_EMOJI } from '../lib/market';
import { analyzePhoto, MODEL_MB } from '../lib/vision';
import { shrinkPhoto } from '../lib/photo';
import { googleAiUrl } from '../lib/share';
import { t } from '../i18n';

// 장보기 '재료 검색' 마이크 아래 카메라 단추: 사진을 찍거나 고르면 알아보기 창을 엶
// (휴대폰에서는 capture 속성으로 바로 뒤쪽 카메라가 열리고, 컴퓨터에서는 사진 파일을 고름)
export function CameraButton() {
  const [file, setFile] = useState(null);
  const onPick = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) setFile(f);
  };
  return (
    <>
      <label className="mic-btn mic-inline cam-btn" aria-label={t('사진으로 찾기')} title={t('사진으로 찾기')}>
        <Camera aria-hidden size={24} strokeWidth={1.75} />
        <input type="file" accept="image/*" capture="environment" className="sr-file" onChange={onPick} />
      </label>
      {/* 창은 페이지 맨 바깥(body)에 그림 — 제목줄(sticky) 안에 두면 위·아래 메뉴줄이 창을 가림 */}
      {file && createPortal(<CameraFind file={file} onRetake={setFile} onClose={() => setFile(null)} />, document.body)}
    </>
  );
}

const pct = (x) => `${Math.max(1, Math.round(x * 100))}%`;
// 앱 레시피 이름과 같은 요리가 있는지 (내가 전에 만든 레시피 포함)
const sameTitle = (ko) => RECIPES.find((r) => r.title.replace(/\s/g, '') === ko.replace(/\s/g, ''));
// 요리 후보의 앱 레시피 (없으면 null)
const recipeIdOf = (d) => (d.ref && (RECIPE_BY_ID[d.ref] || PACK_BY_ID[d.ref]) ? d.ref : sameTitle(d.ko)?.id || null);
// 거의 가능성이 없는 후보는 빼서 목록을 짧게 (적어도 3개는 보여 줌)
const shortList = (list) => list.filter((x, i) => i < 3 || x.share >= 0.03);

function CameraFind({ file, onRetake, onClose }) {
  const { state, update, notify } = useStore();
  const [phase, setPhase] = useState('loading'); // loading → analyzing → done | error
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [mode, setMode] = useState('dish'); // 지금 보는 쪽: 요리 / 재료
  const [dishKey, setDishKey] = useState(''); // 고른 요리 (하나)
  const [chosen, setChosen] = useState(new Set()); // 고른 재료 (여러 개)
  const [url, setUrl] = useState('');
  const runId = useRef(0);

  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    const id = ++runId.current;
    setPhase('loading'); setResult(null); setError('');
    (async () => {
      try {
        const r = await analyzePhoto(file, (p) => { if (id === runId.current) { setProgress(p); if (p >= 1) setPhase('analyzing'); } });
        if (id !== runId.current) return;
        setResult(r);
        const ing = r.kind === 'ing';
        setMode(ing ? 'ing' : 'dish');
        setDishKey(r.dishes[0]?.ko || '');
        // 재료 사진일 때만 재료를 미리 골라 둠 (요리 사진에서 재료로 바꾸면 직접 고름)
        setChosen(new Set(ing ? r.ings.filter((x) => x.pre).map((x) => x.ref || x.ko) : []));
        setPhase('done');
      } catch (e) {
        if (id !== runId.current) return;
        console.error(e);
        setError(navigator.onLine === false ? t('처음 한 번은 인터넷에 연결되어 있어야 사진 인식 모델을 받을 수 있어요.') : t('사진을 알아보지 못했어요. 다시 해 주세요.'));
        setPhase('error');
      }
    })();
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const close = () => { runId.current++; onClose(); };

  // ── 요리: 레시피 보기 / 장보기 담기 / 새 레시피 만들기 ──
  const openRecipe = (id) => {
    if (!RECIPE_BY_ID[id] && PACK_BY_ID[id]) {
      // 아직 레시피 모음에 넣지 않은 추천 메뉴면 넣고 연다
      const added = [...state.addedRecipes, id];
      syncPack(added);
      update('addedRecipes', () => added);
      notify(t('‘{title}’을(를) 레시피 모음에 추가했어요', { title: t(PACK_BY_ID[id].title) }));
    }
    onClose();
    go(`/recipe/${id}`);
  };
  const addToShopping = (recipe) => {
    const items = recipe.items.filter(([id]) => ING[id] && !isBasic(id));
    update('shopping', (sh) => {
      const extras = [...(sh.extras || [])];
      for (const [id, g] of items) {
        const ex = extras.find((e) => e.id === id);
        if (ex) ex.grams += g; else extras.push({ id, grams: g, from: recipe.title, checked: false });
      }
      return { ...sh, extras };
    });
    notify(t('‘{title}’ 재료 {n}가지를 장보기 목록에 담았어요', { title: t(recipe.title), n: items.length }));
  };
  const makeRecipe = (ko) => { onClose(); go(`/recipes?make=${encodeURIComponent(ko)}`); };
  const aiAsk = (names) => window.open(googleAiUrl([t('어르신 맞춤 쉬운 레시피'), ...names].join(' ')), '_blank', 'noopener,noreferrer');

  // ── 재료: 고른 재료로 레시피 추천 (앱에 없는 재료는 찍은 사진과 함께 '내 재료'로 추가) ──
  const toggle = (key) => setChosen((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  const done = phase === 'done' && result;
  const dishes = done ? shortList(result.dishes) : [];
  const dish = dishes.find((d) => d.ko === dishKey) || null;
  const dishId = dish && recipeIdOf(dish);
  const dishRecipe = dishId && (RECIPE_BY_ID[dishId] || PACK_BY_ID[dishId]);
  // 재료 후보: 고른 요리의 레시피 재료를 먼저(요리 사진에서 재료로 바꿨을 때 그 요리에 든 재료), 그다음 사진에서 본 재료
  const fromDish = mode === 'ing' && dishRecipe && result.kind !== 'ing'
    ? dishRecipe.items.filter(([id]) => ING[id] && !isBasic(id)).map(([id]) => ({ ref: id, ko: ING[id].name, cat: ING[id].cat, fromDish: true }))
    : [];
  const ings = done ? [...fromDish, ...shortList(result.ings).filter((x) => !fromDish.some((f) => f.ref === x.ref))] : [];
  const picked = ings.filter((x) => chosen.has(x.ref || x.ko));
  const newOnes = picked.filter((x) => !x.ref);
  const recommend = async () => {
    if (!picked.length) { notify(t('재료를 하나 이상 골라 주세요')); return; }
    let thumb = '';
    if (newOnes.length) { try { thumb = await shrinkPhoto(file); } catch { thumb = ''; } }
    update('market', (m0) => {
      const m = m0 || { picked: [], custom: [] };
      const custom = [...(m.custom || [])];
      const ids = [];
      for (const x of picked) {
        if (x.ref) { if (!ids.includes(x.ref)) ids.push(x.ref); continue; }
        let c = custom.find((cc) => cc.name === x.ko);
        if (!c) { c = { id: `c_${Date.now().toString(36)}${custom.length}`, name: x.ko, cat: x.cat || '기타', ...(thumb ? { photo: thumb } : {}) }; custom.push(c); }
        ids.push(c.id);
      }
      return { ...m, custom, picked: ids };
    });
    if (newOnes.length) notify(t('새 재료 ‘{names}’을(를) 내 재료에 추가했어요', { names: newOnes.map((x) => x.ko).join(', ') }));
    onClose();
    go('/shopping?step=result');
  };

  const ingName = (x) => (x.ref && ING[x.ref] ? ingLabel(x.ref) : t(x.ko));

  // 사진 옆 한 줄 풀이
  const verdict = !done ? null
    : result.kind === 'other' ? t('음식이나 재료 사진이 아닌 것 같아요. 가까이에서 다시 찍어 보세요.')
      : result.kind === 'dish' ? t('‘{name}’ 같아요.', { name: t(result.dishes[0]?.ko || '') })
        : t('‘{name}’ 같아요.', { name: result.ings.filter((x) => x.pre).map(ingName).join(', ') });

  return (
    <Modal title={t('사진으로 찾기')} onClose={close} wide>
      <div className="cam-body">
        <div className="cam-top">
          {url && <img className="cam-photo" src={url} alt={t('찍은 사진')} />}
          <div className="cam-status" role="status">
            {phase === 'loading' && <>
              <p>{progress > 0 && progress < 1 ? t('처음 한 번만 사진 인식 모델(약 {mb}MB)을 받고 있어요… {p}', { mb: MODEL_MB, p: pct(progress) }) : t('사진 인식 준비 중…')}</p>
              <progress max="1" value={progress || undefined} className="cam-progress" />
            </>}
            {phase === 'analyzing' && <p>{t('사진을 살펴보는 중…')}</p>}
            {phase === 'error' && <p className="warn" role="alert">{error}</p>}
            {done && <>
              <p className="cam-verdict">{verdict}</p>
              <p className="muted small">{t('틀릴 수 있으니 아래에서 골라 주세요.')}</p>
            </>}
          </div>
        </div>
        {phase === 'loading' && <p className="muted small">{t('사진은 기기 밖으로 보내지 않고 이 기기 안에서만 알아봐요. 모델은 한 번 받으면 저장되어 다음부터는 바로 시작돼요.')}</p>}

        {done && <>
          <Seg label={t('찾을 것')} value={mode} onChange={setMode}
            options={[{ value: 'dish', label: t('요리로 찾기') }, { value: 'ing', label: t('재료로 찾기') }]} />

          {mode === 'dish' ? (
            <section className="cam-sec" aria-label={t('요리 후보')}>
              <p className="cam-ask">{t('맞는 요리 하나를 눌러 주세요.')}</p>
              <ul className="plain cam-list" role="radiogroup" aria-label={t('요리 후보')}>
                {dishes.map((d) => {
                  const on = d.ko === dishKey;
                  return (
                    <li key={d.ko}>
                      <button type="button" role="radio" aria-checked={on} className={`cam-opt ${on ? 'on' : ''}`} onClick={() => setDishKey(d.ko)}>
                        <span className="cam-tick" aria-hidden>{on && <Check size={18} strokeWidth={3} />}</span>
                        <span className="cam-opt-name">{t(d.ko)}</span>
                        {!recipeIdOf(d) && <span className="tag-need">{t('새 메뉴')}</span>}
                        <span className="cam-pct">{pct(d.share)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {dish && !dishRecipe && <p className="muted small">{t('레시피 모음에 없는 요리예요. ‘레시피 만들기’를 누르면 1인분 초안을 만들어 드려요.')}</p>}
            </section>
          ) : (
            <section className="cam-sec" aria-label={t('재료 후보')}>
              <p className="cam-ask">{fromDish.length ? t('‘{name}’ 재료예요. 가진 것을 모두 눌러 주세요.', { name: t(dish.ko) }) : t('맞는 재료를 모두 눌러 주세요.')}</p>
              <ul className="plain cam-list cam-grid" aria-label={t('재료 후보')}>
                {ings.map((x) => {
                  const key = x.ref || x.ko;
                  const on = chosen.has(key);
                  return (
                    <li key={key}>
                      <button type="button" aria-pressed={on} className={`cam-opt ${on ? 'on' : ''}`} onClick={() => toggle(key)}>
                        <span className="cam-tick" aria-hidden>{on ? <Check size={18} strokeWidth={3} /> : CAT_EMOJI[x.cat] || '🍽️'}</span>
                        <span className="cam-opt-name">{ingName(x)}</span>
                        {!x.ref && <span className="tag-need">{t('새 재료')}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {newOnes.length > 0 && <p className="muted small">{t('‘{names}’은(는) 앱 재료 목록에 없어서 찍은 사진과 함께 ‘내 재료’로 추가해요. AI 추천은 재료 이름만 구글로 보내요.', { names: newOnes.map((x) => x.ko).join(', ') })}</p>}
            </section>
          )}
        </>}
        {/* 다시 찍기·닫기는 목록 끝에 (창 위 X로도 닫힘) — 아래 고정 줄을 낮게 해서 큰 글씨에서도 목록이 보이게 */}
        <div className="cam-sub">
          <label className="btn ghost small">
            <RotateCcw aria-hidden size={16} strokeWidth={1.75} />{t('다시 찍기')}
            <input type="file" accept="image/*" capture="environment" className="sr-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onRetake(f); }} />
          </label>
          <button className="btn ghost small" onClick={close}>{t('닫기')}</button>
        </div>
      </div>

      {/* 창 아래에 늘 붙어 있는 단추 — 목록을 내려도 바로 누를 수 있게 */}
      {done && <div className="cam-foot">
        {done && mode === 'dish' && dish && (
          <div className="cam-acts">
            {dishRecipe ? <>
              <button className="btn primary" onClick={() => openRecipe(dishId)}><BookOpen aria-hidden size={18} strokeWidth={1.75} />{t('레시피 보기')}</button>
              <button className="btn soft" onClick={() => addToShopping(dishRecipe)}><Plus aria-hidden size={18} strokeWidth={1.75} />{t('장보기 담기')}</button>
            </> : <>
              <button className="btn primary" onClick={() => makeRecipe(dish.ko)}><Sparkles aria-hidden size={18} strokeWidth={1.75} />{t('레시피 만들기')}</button>
              <button className="btn ghost" onClick={() => aiAsk([t(dish.ko)])}>{t('AI 추천')}<ExternalLink aria-hidden size={16} strokeWidth={1.75} /></button>
            </>}
          </div>
        )}
        {done && mode === 'ing' && (
          <div className="cam-acts">
            <button className="btn primary" disabled={!picked.length} onClick={recommend}>
              {picked.length ? t('재료 {n}개로 레시피 추천', { n: picked.length }) : t('재료를 골라 주세요')}
            </button>
            {newOnes.length > 0 && <button className="btn ghost" onClick={() => aiAsk(newOnes.map((x) => x.ko))}>{t('AI 추천')}<ExternalLink aria-hidden size={16} strokeWidth={1.75} /></button>}
          </div>
        )}
      </div>}
    </Modal>
  );
}
