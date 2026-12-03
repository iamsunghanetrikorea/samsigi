import { useEffect, useRef, useState } from 'react';
import { Camera, BookOpen, Plus, Sparkles, RotateCcw, ExternalLink } from 'lucide-react';
import { useStore } from '../store';
import { Modal } from './ui';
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
      {file && <CameraFind file={file} onRetake={setFile} onClose={() => setFile(null)} />}
    </>
  );
}

const pct = (x) => `${Math.round(x * 100)}%`;
// 앱 레시피 이름과 같은 요리가 있는지 (내가 전에 만든 레시피 포함)
const sameTitle = (ko) => RECIPES.find((r) => r.title.replace(/\s/g, '') === ko.replace(/\s/g, ''));

function CameraFind({ file, onRetake, onClose }) {
  const { state, update, notify } = useStore();
  const [phase, setPhase] = useState('loading'); // loading → analyzing → done | error
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [chosen, setChosen] = useState(new Set());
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
        setChosen(new Set(r.ings.filter((x) => x.pre).map((x) => x.ref || x.ko)));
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

  // ── 재료: 고른 재료로 레시피 추천 (앱에 없는 재료는 찍은 사진과 함께 '내 재료'로 추가) ──
  const toggle = (key) => setChosen((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  const picked = result ? result.ings.filter((x) => chosen.has(x.ref || x.ko)) : [];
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
  const aiAsk = (names) => window.open(googleAiUrl([t('어르신 맞춤 쉬운 레시피'), ...names].join(' ')), '_blank', 'noopener,noreferrer');

  const name = (x) => (x.ref && ING[x.ref] ? ingLabel(x.ref) : t(x.ko));

  const dishSection = result && (
    <section className="cam-sec" aria-label={t('요리 후보')}>
      <h3>{t('어떤 요리인가요?')}</h3>
      <ul className="plain cam-dishes">
        {result.dishes.map((d) => {
          const id = d.ref && (RECIPE_BY_ID[d.ref] || PACK_BY_ID[d.ref]) ? d.ref : sameTitle(d.ko)?.id;
          const recipe = id && (RECIPE_BY_ID[id] || PACK_BY_ID[id]);
          return (
            <li key={d.ko} className="cam-dish">
              <span className="cam-dish-name"><b>{t(d.ko)}</b> <span className="muted small">{pct(d.share)}</span>
                {!recipe && <span className="tag-need">{t('레시피 모음에 없음')}</span>}</span>
              <span className="row wrap cam-acts">
                {recipe ? <>
                  <button className="btn small primary" onClick={() => openRecipe(id)}><BookOpen aria-hidden size={16} strokeWidth={1.75} />{t('레시피 보기')}</button>
                  <button className="btn small soft" onClick={() => addToShopping(recipe)}><Plus aria-hidden size={16} strokeWidth={1.75} />{t('장보기 담기')}</button>
                </> : <>
                  <button className="btn small primary" onClick={() => makeRecipe(d.ko)}><Sparkles aria-hidden size={16} strokeWidth={1.75} />{t('레시피 만들기')}</button>
                  <button className="btn small ghost" onClick={() => aiAsk([t(d.ko)])}>{t('AI 추천')}<ExternalLink aria-hidden size={14} strokeWidth={1.75} /></button>
                </>}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );

  const ingSection = result && (
    <section className="cam-sec" aria-label={t('재료 후보')}>
      <h3>{t('어떤 재료인가요?')}</h3>
      <p className="muted small">{t('맞는 재료를 모두 눌러 골라 주세요. 여러 재료를 함께 찍었으면 여러 개 고르세요.')}</p>
      <div className="chips">
        {result.ings.map((x) => {
          const key = x.ref || x.ko;
          const on = chosen.has(key);
          return (
            <button key={key} type="button" className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => toggle(key)}>
              <span aria-hidden>{CAT_EMOJI[x.cat] || '🍽️'} </span>{name(x)}{!x.ref && <small> · {t('새 재료')}</small>}
            </button>
          );
        })}
      </div>
      <div className="row wrap">
        <button className="btn primary" disabled={!picked.length} onClick={recommend}>{t('고른 재료로 레시피 추천')}</button>
        {newOnes.length > 0 && <button className="btn ghost" onClick={() => aiAsk(newOnes.map((x) => x.ko))}>{t('AI 레시피 추천')}<ExternalLink aria-hidden size={14} strokeWidth={1.75} /></button>}
      </div>
      {newOnes.length > 0 && <p className="muted small">{t('‘{names}’은(는) 앱 재료 목록에 없어서 찍은 사진과 함께 ‘내 재료’로 추가해요. AI 레시피 추천은 재료 이름만 구글로 보내요.', { names: newOnes.map((x) => x.ko).join(', ') })}</p>}
    </section>
  );

  return (
    <Modal title={t('사진으로 찾기')} onClose={() => { runId.current++; onClose(); }} wide>
      <div className="cam-body">
        {url && <img className="cam-photo" src={url} alt={t('찍은 사진')} />}
        <div className="cam-main">
          {phase === 'loading' && (
            <div className="stack" role="status">
              <p>{progress > 0 && progress < 1 ? t('처음 한 번만 사진 인식 모델(약 {mb}MB)을 받고 있어요… {p}', { mb: MODEL_MB, p: pct(progress) }) : t('사진 인식 준비 중…')}</p>
              <progress max="1" value={progress || undefined} className="cam-progress" />
              <p className="muted small">{t('사진은 기기 밖으로 보내지 않고 이 기기 안에서만 알아봐요. 모델은 한 번 받으면 저장되어 다음부터는 바로 시작돼요.')}</p>
            </div>
          )}
          {phase === 'analyzing' && <p role="status">{t('사진을 살펴보는 중…')}</p>}
          {phase === 'error' && <p className="warn" role="alert">{error}</p>}
          {phase === 'done' && result && <>
            <p className="cam-verdict" role="status">
              {result.kind === 'other' ? t('음식이나 재료 사진이 아닌 것 같아요. 가까이에서 다시 찍어 보세요.')
                : result.kind === 'dish' ? t('요리 사진 같아요.') : t('재료 사진 같아요.')}
              {' '}<span className="muted small">{t('사진 인식은 틀릴 수 있어요. 맞는 것을 골라 주세요.')}</span>
            </p>
            {result.kind === 'ing' ? <>{ingSection}{dishSection}</> : <>{dishSection}{ingSection}</>}
          </>}
          <div className="row wrap cam-foot">
            <label className="btn ghost">
              <RotateCcw aria-hidden size={18} strokeWidth={1.75} />{t('다시 찍기')}
              <input type="file" accept="image/*" capture="environment" className="sr-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onRetake(f); }} />
            </label>
            <button className="btn ghost" onClick={() => { runId.current++; onClose(); }}>{t('닫기')}</button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
