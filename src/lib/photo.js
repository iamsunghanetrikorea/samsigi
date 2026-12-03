import { t } from '../i18n';

// 올린 사진을 가운데 정사각으로 잘라 240px JPEG로 줄임 (기기 안에만 저장)
export function shrinkPhoto(src) {
  return new Promise((resolve, reject) => {
    const isFile = typeof src !== 'string';
    const url = isFile ? URL.createObjectURL(src) : src;
    const img = new Image();
    if (!isFile) img.crossOrigin = 'anonymous'; // 인터넷 사진도 잘라 저장할 수 있게
    const done = () => { if (isFile) URL.revokeObjectURL(url); };
    img.onload = () => {
      try {
        const s = Math.min(img.naturalWidth, img.naturalHeight);
        const c = document.createElement('canvas');
        c.width = c.height = 240;
        c.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 240, 240);
        resolve(c.toDataURL('image/jpeg', 0.82));
      } catch (e) { reject(new Error(t('이 사진은 가져올 수 없어요'))); }
      done();
    };
    img.onerror = () => { done(); reject(new Error(t('사진을 읽지 못했어요'))); };
    img.src = url;
  });
}

