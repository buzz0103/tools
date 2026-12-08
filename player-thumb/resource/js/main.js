// 플레이어 기본 섬네일 제작기
// Figma 시안(youtube-thumb / thumb2 × light1 / dark1) 좌표를 1280×720 기준으로 옮기고,
// 저장 크기에 맞춰 비율(scale)로 키운다. 배경과 상단 마크는 타입마다 고정.

const BASE_WIDTH = 1280;
const BASE_HEIGHT = 720;
const FONT_FAMILY = 'Paperlogy';
const TITLE_MAX_LINES = 3;

// 그림 파일 (한 장짜리 HTML로 묶을 때는 data URI로 바뀐다)
const IMAGES = {
    rock: 'resource/images/exam/exam-bg-rock.jpg',
    rock2: 'resource/images/exam/exam-bg-rock2.jpg',
    mask: 'resource/images/exam/exam-bg-mask.svg',
    boltFront: 'resource/images/exam/bolt-front.svg',
    boltBurn: 'resource/images/exam/bolt-burn.svg',
    boltLight: 'resource/images/exam/bolt-light.svg',
    orbitLight: 'resource/images/review/orbit-light.jpg',
    orbitDark: 'resource/images/review/orbit-dark.jpg',
    layerLight: 'resource/images/review/layer-light.jpg',
    rocket: 'resource/images/review/rocket.png',
    rocketFlame: 'resource/images/review/rocket-flame.svg'
};
const assets = {};

// 상단 마크: 후기 = '시험 후 🚀 후기 특강' (폭 538 고정, 양 끝 정렬) / 시험 전 = '시험 전 ⚡ 적중 특강' (글자 사이 96)
const BADGES = {
    review: { color: '#701A1B', before: '시험 후', after: '후기 특강', icon: 'rocket', width: 538 },
    exam: { color: '#042BAB', before: '시험 전', after: '적중 특강', icon: 'bolt', width: 0 }
};

// 타입 × 모드 = 4가지
// grad: 141.3도 배경 그라데이션 / rock: 바위 질감 섞는 방식(없으면 생략) / rock2: 바위 파편 그림 한 겹 더 / haze: 하늘색 막 60%
// layers: 배경 그림 [그림, x, y, w, h, 불투명도] / fade: 아래쪽 그라데이션 [시작, 끝, 겹치는 횟수]
// meta: '브랜드 | 강사명' 글자색 / accent: 타이틀 첫 줄 색 / rest: 타이틀 나머지 줄(한 줄이면 그 줄) 색
const PRESETS = {
    'review-light': { grad: ['#FFE2E2', '#FFFFFF'], rock: '', haze: false, layers: [['orbitLight', -121, -22, 1522, 765, 0.3], ['layerLight', -782, -355, 2844, 1430, 1]], fade: ['rgba(255, 191, 194, 0)', '#FFBFC2', 4], meta: '#141414', accent: '#A22829', rest: '#141414' },
    'review-dark': { grad: ['#1B2648', '#092430'], rock: 'hard-light', haze: false, layers: [['orbitDark', -121, -22, 1522, 765, 1]], fade: ['rgba(113, 3, 4, 0)', '#710304', 1], meta: '#FFFFFF', accent: '#FFE962', rest: '#FFFFFF' },
    'exam-light': { grad: ['#C0DCFF', '#FFFFFF'], rock: 'source-over', rock2: true, haze: true, layers: [], fade: ['rgba(166, 204, 255, 0)', '#A6CCFF', 4], meta: '#141414', accent: '#042BAB', rest: '#141414' },
    'exam-dark': { grad: ['#1B2648', '#092430'], rock: 'hard-light', haze: false, layers: [], fade: ['rgba(0, 49, 114, 0)', '#003172', 1], meta: '#FFFFFF', accent: '#FFE962', rest: '#FFFFFF' }
};

const FORMATS = {
    png: { type: 'image/png', ext: 'png' },
    jpg: { type: 'image/jpeg', ext: 'jpg' },
    webp: { type: 'image/webp', ext: 'webp' }
};

const state = {
    brand: '',
    title: '',
    teacher: '',
    photo: null,
    play: 'none',
    type: 'review',
    mode: 'dark',
    width: 1280
};

function setFont(ctx, weight, size) {
    ctx.font = `${weight} ${size}px ${FONT_FAMILY}, 'Pretendard', sans-serif`;
}

// 넘치는 줄 끝을 …으로 줄인다
function truncateLine(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) {
        return text;
    }
    let result = text;
    while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) {
        result = result.slice(0, -1);
    }
    return `${result.trimEnd()}…`;
}

function drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

// 그림을 상자에 꽉 채워(object-fit: cover) 가운데 맞춰 그린다
function drawCover(ctx, img, x, y, w, h) {
    const ratio = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * ratio;
    const dh = img.naturalHeight * ratio;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.restore();
}

// 플레이 아이콘 레이어
function drawPlay(ctx, scale, position) {
    if (position === 'none') {
        return;
    }
    const radius = (position === 'center' ? 66 : 44) * scale;
    const cx = position === 'center' ? (BASE_WIDTH * scale) / 2 : BASE_WIDTH * scale - radius - 40 * scale;
    const cy = position === 'center' ? (BASE_HEIGHT * scale) / 2 : BASE_HEIGHT * scale - radius - 40 * scale;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    ctx.shadowBlur = 24 * scale;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.lineWidth = 4 * scale;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 2 * scale, 0, Math.PI * 2);
    ctx.stroke();

    // 삼각형은 시각 중심을 맞추려고 오른쪽으로 살짝 민다
    const size = radius * 0.62;
    const offset = size * 0.18;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.5 + offset, cy - size * 0.6);
    ctx.lineTo(cx + size * 0.6 + offset, cy);
    ctx.lineTo(cx - size * 0.5 + offset, cy + size * 0.6);
    ctx.closePath();
    ctx.fill();
}

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('배경 그림을 불러오지 못했어요.'));
        img.src = src;
    });
}

function loadAssets() {
    return Promise.all(Object.entries(IMAGES).map(([key, src]) => loadImage(src).then((img) => { assets[key] = img; })));
}

// CSS linear-gradient(각도, a 시작%, b 끝%)를 1280×720 캔버스 좌표로 옮긴다
function createCssGradient(ctx, angle, from, to, startStop, endStop) {
    const rad = angle * Math.PI / 180;
    const dx = Math.sin(rad);
    const dy = -Math.cos(rad);
    const length = Math.abs(BASE_WIDTH * dx) + Math.abs(BASE_HEIGHT * dy);
    const sx = BASE_WIDTH / 2 - dx * length / 2;
    const sy = BASE_HEIGHT / 2 - dy * length / 2;
    const gradient = ctx.createLinearGradient(sx + dx * length * startStop, sy + dy * length * startStop, sx + dx * length * endStop, sy + dy * length * endStop);
    gradient.addColorStop(0, from);
    gradient.addColorStop(1, to);
    return gradient;
}

// 마스크(위는 보이고 아래로 사라짐)를 씌운 레이어를 따로 그려서 돌려준다
function createMaskedLayer(canvas, scale, drawLayer) {
    const layer = document.createElement('canvas');
    layer.width = canvas.width;
    layer.height = canvas.height;
    const lctx = layer.getContext('2d');
    lctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawLayer(lctx);
    lctx.globalCompositeOperation = 'destination-in';
    lctx.drawImage(assets.mask, 0, 0, BASE_WIDTH, BASE_HEIGHT);
    return layer;
}

// 고정 배경: 그라데이션 → 바위 질감(마스크) → 하늘색 막 → 배경 그림
function drawBackground(canvas, ctx, scale, preset) {
    ctx.fillStyle = createCssGradient(ctx, 141.3052, preset.grad[0], preset.grad[1], 0.29373, 1.0453);
    ctx.fillRect(0, 0, BASE_WIDTH, BASE_HEIGHT);
    if (!assets.mask) {
        return;
    }
    if (preset.rock) {
        const rock = createMaskedLayer(canvas, scale, (lctx) => lctx.drawImage(assets.rock, -953, -200, 2249, 1265));
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = preset.rock;
        ctx.drawImage(rock, 0, 0);
        ctx.restore();
    }
    if (preset.rock2) {
        // 원본 3840×2160을 1:1로 두고 캔버스에 보이는 1280×720만 잘라 둔 파일
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(createMaskedLayer(canvas, scale, (lctx) => lctx.drawImage(assets.rock2, 0, 0, BASE_WIDTH, BASE_HEIGHT)), 0, 0);
        ctx.restore();
    }
    if (preset.haze) {
        const haze = createMaskedLayer(canvas, scale, (lctx) => {
            lctx.fillStyle = '#C0DCFF';
            lctx.fillRect(0, 0, BASE_WIDTH, BASE_HEIGHT);
        });
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 0.6;
        ctx.drawImage(haze, 0, 0);
        ctx.restore();
    }
    preset.layers.forEach(([key, x, y, w, h, alpha]) => {
        ctx.save();
        ctx.globalAlpha = alpha;
        drawCover(ctx, assets[key], x, y, w, h);
        ctx.restore();
    });
}

// 섬네일 전체 (Figma 좌표 그대로, 1280×720 기준)
function renderThumbnail(canvas) {
    const scale = state.width / BASE_WIDTH;
    canvas.width = state.width;
    canvas.height = Math.round(BASE_HEIGHT * scale);
    const ctx = canvas.getContext('2d');
    const preset = PRESETS[`${state.type}-${state.mode}`];
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    // 1. 고정 배경
    drawBackground(canvas, ctx, scale, preset);

    // 2. 강사 사진: 오른쪽 위에 너비 610으로 붙이고, 아래로 넘치면 잘린다
    if (state.photo) {
        const w = 610;
        const h = state.photo.naturalHeight * (w / state.photo.naturalWidth);
        const y = h < BASE_HEIGHT ? BASE_HEIGHT - h : 0;
        ctx.drawImage(state.photo, BASE_WIDTH - w, y, w, h);
    }

    // 3. 아래쪽 그라데이션 (사진 위까지 덮어 글자가 잘 보이게)
    const fade = ctx.createLinearGradient(0, 311, 0, 720);
    fade.addColorStop(0, preset.fade[0]);
    fade.addColorStop(1, preset.fade[1]);
    ctx.fillStyle = fade;
    for (let i = 0; i < preset.fade[2]; i += 1) {
        ctx.fillRect(0, 311, BASE_WIDTH, 409);
    }

    // 4. 상단 마크 (고정)
    drawBadge(ctx, BADGES[state.type]);

    // 5. 타이틀: 마지막 줄 top 521, 줄 간격 137 / 첫 줄 강조색, 나머지 줄 rest 색 (한 줄이면 rest 색)
    const lines = state.title.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, TITLE_MAX_LINES);
    const maxWidth = BASE_WIDTH - 74 - 40;
    let size = 116;
    ctx.letterSpacing = `${-size * 0.02}px`;
    setFont(ctx, 800, size);
    const widest = Math.max(0, ...lines.map((line) => ctx.measureText(line).width));
    if (widest > maxWidth) {
        size = Math.max(64, Math.floor(size * maxWidth / widest));
        ctx.letterSpacing = `${-size * 0.02}px`;
        setFont(ctx, 800, size);
    }
    const lineGap = size * (137 / 116);
    const ascent = ctx.measureText('가').fontBoundingBoxAscent || size * 0.9;
    const lastTop = 521 + (116 - size) * 0.5;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    // 타이틀 그림자는 쓰지 않는다 (Figma 시안의 12px 그림자는 뺌)
    lines.forEach((line, index) => {
        const top = lastTop - (lines.length - 1 - index) * lineGap;
        ctx.fillStyle = index === 0 && lines.length > 1 ? preset.accent : preset.rest;
        ctx.fillText(line, 74, top + ascent);
    });

    // 6. 타이틀 위 '브랜드 | 강사명' 줄: 타이틀 첫 줄 위 67px (2줄이면 Figma와 같은 top 317)
    const firstTop = lastTop - Math.max(0, lines.length - 1) * lineGap;
    drawMeta(ctx, preset.meta, firstTop - 67, maxWidth);
    ctx.letterSpacing = '0px';

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawPlay(ctx, scale, state.play);
}

// 브랜드(Bold) · 세로 막대(4×18, 40%) · 강사명(Medium, 70%), 사이 간격 16 / 강사가 여러 명이면 띄어쓰기로 나눔
function drawMeta(ctx, color, top, maxWidth) {
    const teachers = state.teacher.split(/\s+/).filter(Boolean);
    if (!state.brand && !teachers.length) {
        return;
    }
    ctx.save();
    ctx.letterSpacing = '-0.88px';
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    const middle = top + 28;
    let x = 74;
    if (state.brand) {
        setFont(ctx, 700, 44);
        const brandText = truncateLine(ctx, state.brand, maxWidth);
        ctx.fillText(brandText, x, middle + 2);
        x += ctx.measureText(brandText).width + 16;
    }
    if (state.brand && teachers.length) {
        ctx.globalAlpha = 0.4;
        ctx.fillRect(x, middle - 9, 4, 18);
        x += 4 + 16;
    }
    setFont(ctx, 500, 44);
    ctx.globalAlpha = 0.7;
    teachers.forEach((name) => {
        ctx.fillText(name, x, middle + 2);
        x += ctx.measureText(name).width + 16;
    });
    ctx.restore();
}

function drawBadge(ctx, badge) {
    const left = 72;
    const top = 47.92;
    const height = 93;
    ctx.save();
    ctx.letterSpacing = '-4.8px';
    setFont(ctx, 700, 60);
    // Figma는 마지막 글자 뒤 자간(-4.8)을 빼지 않아 글자 폭을 4.8씩 넓게 잡는다
    const beforeWidth = ctx.measureText(badge.before).width + 4.8;
    const afterWidth = ctx.measureText(badge.after).width + 4.8;
    const width = badge.width || 32 + beforeWidth + 96 + afterWidth + 32;
    ctx.fillStyle = badge.color;
    drawRoundRect(ctx, left, top, width, height, 24);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge.before, left + 32, top + height / 2 + 7);
    ctx.fillText(badge.after, left + width - 32 - afterWidth, top + height / 2 + 7);

    if (badge.icon === 'bolt' && assets.boltFront) {
        // 입체 번개: 마크 가운데에서 왼쪽으로 25.5px, 위로 30px 튀어나옴 (101×145 영역)
        const boltX = left + width / 2 - 25.5 - 101.376 / 2;
        const boltY = top - 30;
        ctx.beginPath();
        ctx.rect(boltX, boltY, 101.376, 145.152);
        ctx.clip();
        ctx.drawImage(assets.boltFront, boltX + 1.14, boltY + 12.52, 92.894, 132.126);
        ctx.globalCompositeOperation = 'color-burn';
        ctx.drawImage(assets.boltBurn, boltX + 1.14, boltY + 12.52, 92.894, 132.126);
        ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(assets.boltLight, boltX + 1.08, boltY + 12.5, 81.887, 124.757);
    }
    if (badge.icon === 'rocket' && assets.rocket) {
        // 로켓: 124×183 영역 가운데에 84×167 묶음을 15도 기울여 둔다 (불꽃이 아래, 로켓이 위)
        ctx.translate(left + 181.77 + 124.464 / 2, top - 34.97 + 183.437 / 2);
        ctx.rotate(15 * Math.PI / 180);
        ctx.translate(-42, -83.7);
        ctx.drawImage(assets.rocketFlame, 25.8 - 4.8, 119.4 - 4.8, 43.2, 57.6);
        ctx.beginPath();
        ctx.rect(0, 0, 84, 151.2);
        ctx.clip();
        ctx.drawImage(assets.rocket, -56.977, -18.855, 198.064, 213.404);
    }
    ctx.restore();
}

function loadImageFile(file) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('이미지를 읽지 못했어요.'));
        };
        img.src = url;
    });
}

function getFileName(ext) {
    const base = (state.title.split('\n')[0] || 'thumbnail').trim().replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_').slice(0, 30) || 'thumbnail';
    return `${base}_${state.width}x${Math.round(state.width * 9 / 16)}.${ext}`;
}

document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.querySelector('[data-canvas]');
    const noteEl = document.querySelector('[data-note]');
    const toastEl = document.querySelector('[data-toast]');
    const photoInput = document.querySelector('[data-photo]');
    const dropEl = document.querySelector('[data-drop]');
    const photoInfo = document.querySelector('[data-photo-info]');
    const photoName = document.querySelector('[data-photo-name]');
    const downloadBtn = document.querySelector('[data-download]');
    let toastTimer = null;

    const showToast = (message) => {
        toastEl.textContent = message;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => { toastEl.textContent = ''; }, 2400);
    };

    const render = () => renderThumbnail(canvas);

    // 입력값 읽기
    document.querySelectorAll('[data-field]').forEach((el) => {
        state[el.dataset.field] = el.value.trim();
    });

    document.addEventListener('input', (event) => {
        const field = event.target.dataset.field;
        if (field) {
            let value = event.target.value;
            // 타이틀은 3줄까지만 받는다
            if (field === 'title') {
                const lines = value.split('\n');
                if (lines.length > TITLE_MAX_LINES) {
                    value = lines.slice(0, TITLE_MAX_LINES).join('\n');
                    event.target.value = value;
                }
            }
            state[field] = value.trim();
            render();
        }
    });

    document.addEventListener('change', (event) => {
        if (event.target.matches('[data-size]')) {
            state.width = Number(event.target.value);
            render();
        }
    });

    // 버튼들: 이벤트 위임
    document.addEventListener('click', (event) => {
        const playBtn = event.target.closest('[data-play]');
        if (playBtn) {
            state.play = playBtn.dataset.play;
            document.querySelectorAll('[data-play]').forEach((btn) => btn.setAttribute('aria-pressed', String(btn === playBtn)));
            render();
            return;
        }
        // 특강 타입·모드: 같은 그룹 안에서 하나만 선택
        const optionBtn = event.target.closest('[data-type], [data-mode]');
        if (optionBtn) {
            const key = optionBtn.hasAttribute('data-type') ? 'type' : 'mode';
            state[key] = optionBtn.dataset[key];
            document.querySelectorAll(`[data-${key}]`).forEach((btn) => btn.setAttribute('aria-pressed', String(btn === optionBtn)));
            render();
            return;
        }
        if (event.target.closest('[data-photo-remove]')) {
            state.photo = null;
            photoInput.value = '';
            photoInfo.hidden = true;
            render();
            return;
        }
        if (event.target.closest('[data-download]')) {
            downloadThumbnail();
        }
    });

    const setPhoto = async (file) => {
        if (!file || !file.type.startsWith('image/')) {
            showToast('이미지 파일만 올릴 수 있어요.');
            return;
        }
        try {
            state.photo = await loadImageFile(file);
            photoName.textContent = file.name || '붙여넣은 이미지';
            photoInfo.hidden = false;
            render();
        } catch (error) {
            showToast(error.message);
        }
    };

    photoInput.addEventListener('change', () => setPhoto(photoInput.files[0]));
    dropEl.addEventListener('dragover', (event) => {
        event.preventDefault();
        dropEl.classList.add('drop-over');
    });
    dropEl.addEventListener('dragleave', () => dropEl.classList.remove('drop-over'));
    dropEl.addEventListener('drop', (event) => {
        event.preventDefault();
        dropEl.classList.remove('drop-over');
        setPhoto(event.dataTransfer.files[0]);
    });
    document.addEventListener('paste', (event) => {
        const item = [...event.clipboardData.items].find((entry) => entry.type.startsWith('image/'));
        if (item) {
            setPhoto(item.getAsFile());
        }
    });

    // 저장: 화면 미리보기와 같은 캔버스를 선택한 형식으로 내보낸다
    const downloadThumbnail = () => {
        const format = FORMATS[document.querySelector('[data-format]').value];
        downloadBtn.disabled = true;
        canvas.toBlob((blob) => {
            downloadBtn.disabled = false;
            if (!blob || blob.type !== format.type) {
                showToast('이 브라우저는 이 형식 저장을 지원하지 않아요. PNG로 받아 주세요.');
                return;
            }
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = getFileName(format.ext);
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 1000);
            showToast(`${link.download} 저장했어요.`);
        }, format.type, 0.92);
    };

    // Paperlogy를 불러온 뒤 다시 그린다 (캔버스는 글꼴이 준비돼야 적용됨)
    render();
    loadAssets().then(render).catch((error) => showToast(error.message));
    Promise.all([500, 700, 800].map((weight) => document.fonts.load(`${weight} 40px ${FONT_FAMILY}`, '가A')))
        .then((results) => {
            const loaded = results.every((fonts) => fonts.length > 0);
            noteEl.textContent = loaded
                ? '글꼴 Paperlogy 고정 · 강사 사진은 오른쪽에 자동으로 붙어요.'
                : 'Paperlogy 글꼴을 불러오지 못해 기본 글꼴로 보여요. 인터넷 연결을 확인해 주세요.';
            render();
        });
});
