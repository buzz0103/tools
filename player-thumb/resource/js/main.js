// 플레이어 기본 섬네일 제작기
// 기준 크기 1280×720에서 좌표를 잡고, 저장 크기에 맞춰 비율(scale)로 키운다.

const BASE_WIDTH = 1280;
const BASE_HEIGHT = 720;
const FONT_FAMILY = 'Paperlogy';

// 후기 특강 × 모드(라이트·다크). 배경·글자색은 타입에 고정
// bg: 배경 / text: 제목·소제목·강사명 / accent: 브랜드 뱃지 / accentText: 뱃지 글자
const PRESETS = {
    'review-light': { bg: '#EEF3FB', text: '#111111', accent: '#1775F0', accentText: '#FFFFFF' },
    'review-dark': { bg: '#0F1B3D', text: '#FFFFFF', accent: '#1775F0', accentText: '#FFFFFF' }
};

// 시험 전 특강(Figma youtube-thumb-light1 / dark1): 배경과 상단 '시험 전 ⚡ 적중 특강' 마크는 고정
// grad: 141.3도 배경 그라데이션 / fade: 아래쪽 어둡게 덮는 그라데이션
const EXAM_PRESETS = {
// meta: 타이틀 위 '브랜드 | 강사명' 글자색
    light: { grad: ['#C0DCFF', '#FFFFFF'], rockBlend: 'source-over', haze: true, fade: ['rgba(5, 15, 27, 0)', '#3D6EAD'], meta: '#141414' },
    dark: { grad: ['#1B2648', '#092430'], rockBlend: 'hard-light', haze: false, fade: ['rgba(0, 49, 114, 0)', '#003172'], meta: '#FFFFFF' }
};

const EXAM_IMAGES = {
    rock: 'resource/images/exam/exam-bg-rock.jpg',
    mask: 'resource/images/exam/exam-bg-mask.svg',
    boltFront: 'resource/images/exam/bolt-front.svg',
    boltBurn: 'resource/images/exam/bolt-burn.svg',
    boltLight: 'resource/images/exam/bolt-light.svg'
};
const examAssets = {};

const FORMATS = {
    png: { type: 'image/png', ext: 'png' },
    jpg: { type: 'image/jpeg', ext: 'jpg' },
    webp: { type: 'image/webp', ext: 'webp' }
};

const state = {
    brand: '',
    title: '',
    subtitle: '',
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

// 한 줄을 maxWidth에 맞게 나눈다: 띄어쓰기 기준, 한 단어가 넘치면 글자 단위
function wrapLine(ctx, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let current = '';
    words.forEach((word) => {
        const next = current ? `${current} ${word}` : word;
        if (ctx.measureText(next).width <= maxWidth) {
            current = next;
            return;
        }
        if (current) {
            lines.push(current);
        }
        current = '';
        // 단어 하나가 너무 길면 글자 단위로 자른다
        let piece = '';
        [...word].forEach((char) => {
            if (ctx.measureText(piece + char).width > maxWidth && piece) {
                lines.push(piece);
                piece = char;
            } else {
                piece += char;
            }
        });
        current = piece;
    });
    if (current) {
        lines.push(current);
    }
    return lines;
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

// 타이틀을 최대 3줄에 맞추고, 넘치면 글자 크기를 줄인다
// 엔터로 나눈 줄 수를 지키는 게 우선: 엔터로 2줄을 나눴으면 2줄 안에서 줄이고,
// 한 줄로 길게 쓴 제목은 2줄 크기가 3줄 크기의 90% 미만일 때만 3줄로 넘긴다.
// 3줄일 때는 세로 공간이 모자라지 않게 최대 크기의 86%부터 시작
const TITLE_MAX_LINES = 3;
function findTitleSize(ctx, paragraphs, maxWidth, fromSize, minSize, maxLines) {
    for (let size = fromSize; size >= minSize; size -= 2) {
        setFont(ctx, 800, size);
        const lines = paragraphs.flatMap((line) => wrapLine(ctx, line, maxWidth));
        if (lines.length <= maxLines) {
            return { lines, size };
        }
    }
    return null;
}

function fitTitle(ctx, text, maxWidth, maxSize, minSize) {
    const paragraphs = text.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, TITLE_MAX_LINES);
    if (!paragraphs.length) {
        return { lines: [], size: maxSize };
    }
    const threeLineMax = maxSize * 0.86;
    const twoLines = paragraphs.length <= 2 ? findTitleSize(ctx, paragraphs, maxWidth, maxSize, minSize, 2) : null;
    const threeLines = findTitleSize(ctx, paragraphs, maxWidth, threeLineMax, minSize, TITLE_MAX_LINES);
    // 엔터로 2줄을 나눴으면 그대로 2줄, 한 줄로 길게 쓴 제목만 크기를 비교해 2줄·3줄 중 고른다
    const keepTwo = twoLines && (paragraphs.length === 2 || !threeLines || twoLines.size >= threeLines.size * 0.9);
    const picked = keepTwo ? twoLines : threeLines;
    if (picked) {
        // measureText를 위해 고른 크기로 글꼴을 다시 맞춰 둔다
        setFont(ctx, 800, picked.size);
        return picked;
    }
    setFont(ctx, 800, minSize);
    const lines = paragraphs.flatMap((line) => wrapLine(ctx, line, maxWidth));
    const kept = lines.slice(0, TITLE_MAX_LINES);
    const last = TITLE_MAX_LINES - 1;
    kept[last] = truncateLine(ctx, `${kept[last]} ${lines.slice(TITLE_MAX_LINES).join(' ')}`, maxWidth);
    return { lines: kept, size: minSize };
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

// 강사 사진: 오른쪽 아래 기준으로 자동 정렬
function drawPhoto(ctx, img, scale) {
    const maxHeight = BASE_HEIGHT * 0.94 * scale;
    const maxWidth = BASE_WIDTH * 0.46 * scale;
    const ratio = Math.min(maxHeight / img.naturalHeight, maxWidth / img.naturalWidth);
    const w = img.naturalWidth * ratio;
    const h = img.naturalHeight * ratio;
    const x = BASE_WIDTH * scale - w - 40 * scale;
    const y = BASE_HEIGHT * scale - h;
    ctx.drawImage(img, x, y, w, h);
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
        img.onerror = () => reject(new Error(`${src}를 불러오지 못했어요.`));
        img.src = src;
    });
}

function loadExamAssets() {
    return Promise.all(Object.entries(EXAM_IMAGES).map(([key, src]) => loadImage(src).then((img) => { examAssets[key] = img; })));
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
    lctx.drawImage(examAssets.mask, 0, 0, BASE_WIDTH, BASE_HEIGHT);
    return layer;
}

// 시험 전 특강 섬네일 (Figma 좌표 그대로, 1280×720 기준)
function renderExamThumbnail(canvas, ctx, scale) {
    const preset = EXAM_PRESETS[state.mode];
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    // 1. 배경 그라데이션
    ctx.fillStyle = createCssGradient(ctx, 141.3052, preset.grad[0], preset.grad[1], 0.29373, 1.0453);
    ctx.fillRect(0, 0, BASE_WIDTH, BASE_HEIGHT);

    if (examAssets.rock) {
        // 2. 바위 질감: 위쪽만 보이게 마스크, 다크는 hard-light로 섞는다
        const rock = createMaskedLayer(canvas, scale, (lctx) => lctx.drawImage(examAssets.rock, -953, -200, 2249, 1265));
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = preset.rockBlend;
        ctx.drawImage(rock, 0, 0);
        ctx.restore();

        // 3. 라이트: 하늘색 막을 60%로 한 번 더 덮는다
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
    }

    // 4. 강사 사진: 오른쪽 위에 너비 610으로 붙이고, 아래로 넘치면 잘린다
    if (state.photo) {
        const w = 610;
        const h = state.photo.naturalHeight * (w / state.photo.naturalWidth);
        const y = h < BASE_HEIGHT ? BASE_HEIGHT - h : 0;
        ctx.drawImage(state.photo, BASE_WIDTH - w, y, w, h);
    }

    // 5. 아래쪽 그라데이션 (사진 위까지 덮어 글자가 잘 보이게)
    const fade = ctx.createLinearGradient(0, 311, 0, 720);
    fade.addColorStop(0, preset.fade[0]);
    fade.addColorStop(1, preset.fade[1]);
    ctx.fillStyle = fade;
    ctx.fillRect(0, 311, BASE_WIDTH, 409);

    // 6. 상단 마크: '시험 전 ⚡ 적중 특강' (고정)
    drawExamBadge(ctx);

    // 7. 타이틀: 마지막 줄 top 521, 줄 간격 137 / 첫 줄 노랑, 나머지 흰색 (한 줄이면 흰색)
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
    ctx.save();
    // 그림자 거리는 캔버스 변환을 받지 않아 직접 곱한다
    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    ctx.shadowOffsetX = 12 * scale;
    ctx.shadowOffsetY = 12 * scale;
    lines.forEach((line, index) => {
        const top = lastTop - (lines.length - 1 - index) * lineGap;
        ctx.fillStyle = index === 0 && lines.length > 1 ? '#FFE962' : '#FFFFFF';
        ctx.fillText(line, 74, top + ascent);
    });
    ctx.restore();

    // 8. 타이틀 위 '브랜드 | 강사명' 줄: 타이틀 첫 줄 위 67px (2줄이면 Figma와 같은 top 317)
    const firstTop = lastTop - Math.max(0, lines.length - 1) * lineGap;
    drawExamMeta(ctx, preset.meta, firstTop - 67, maxWidth);
    ctx.letterSpacing = '0px';

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawPlay(ctx, scale, state.play);
}

// 브랜드(Bold) · 세로 막대(4×18, 40%) · 강사명(Medium, 70%), 사이 간격 16 / 강사가 여러 명이면 띄어쓰기로 나눔
function drawExamMeta(ctx, color, top, maxWidth) {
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

function drawExamBadge(ctx) {
    const left = 72;
    const top = 47.92;
    const height = 93;
    ctx.save();
    ctx.letterSpacing = '-4.8px';
    setFont(ctx, 700, 60);
    const before = '시험 전';
    const after = '적중 특강';
    // Figma는 마지막 글자 뒤 자간(-4.8)을 빼지 않아 글자 폭을 4.8씩 넓게 잡는다
    const beforeWidth = ctx.measureText(before).width + 4.8;
    const afterWidth = ctx.measureText(after).width + 4.8;
    const width = 32 + beforeWidth + 96 + afterWidth + 32;
    ctx.fillStyle = '#042BAB';
    drawRoundRect(ctx, left, top, width, height, 24);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'middle';
    ctx.fillText(before, left + 32, top + height / 2 + 7);
    ctx.fillText(after, left + 32 + beforeWidth + 96, top + height / 2 + 7);

    // 입체 번개: 마크 가운데에서 왼쪽으로 25.5px, 위로 30px 튀어나옴 (101×145 영역)
    if (examAssets.boltFront) {
        const boltX = left + width / 2 - 25.5 - 101.376 / 2;
        const boltY = top - 30;
        ctx.beginPath();
        ctx.rect(boltX, boltY, 101.376, 145.152);
        ctx.clip();
        ctx.drawImage(examAssets.boltFront, boltX + 1.14, boltY + 12.52, 92.894, 132.126);
        ctx.globalCompositeOperation = 'color-burn';
        ctx.drawImage(examAssets.boltBurn, boltX + 1.14, boltY + 12.52, 92.894, 132.126);
        ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(examAssets.boltLight, boltX + 1.08, boltY + 12.5, 81.887, 124.757);
    }
    ctx.restore();
}

function renderThumbnail(canvas) {
    const scale = state.width / BASE_WIDTH;
    canvas.width = state.width;
    canvas.height = Math.round(BASE_HEIGHT * scale);
    const ctx = canvas.getContext('2d');
    if (state.type === 'exam') {
        renderExamThumbnail(canvas, ctx, scale);
        return;
    }
    const theme = PRESETS[`${state.type}-${state.mode}`];
    const textColor = theme.text;
    const s = (value) => value * scale;

    // 배경
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (state.photo) {
        drawPhoto(ctx, state.photo, scale);
    }

    const padX = s(80);
    // 글자 영역: 사진이 있으면 왼쪽 60%까지 (사진 가장자리와 살짝 겹쳐도 글자가 위)
    const textWidth = state.photo ? s(BASE_WIDTH * 0.6) - padX : canvas.width - padX * 2;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';

    // 브랜드 · 타이틀 · 소제목 묶음 높이를 먼저 계산
    const title = fitTitle(ctx, state.title, textWidth, s(100), s(60));
    const titleLineHeight = title.size * 1.22;
    const brandHeight = state.brand ? s(52) : 0;
    const brandGap = state.brand ? s(32) : 0;
    const subtitleSize = s(34);
    const subtitleGap = state.subtitle ? s(24) : 0;
    const subtitleHeight = state.subtitle ? subtitleSize * 1.3 : 0;
    const blockHeight = brandHeight + brandGap + title.lines.length * titleLineHeight + subtitleGap + subtitleHeight;

    // 강사명은 아래쪽에 두고, 나머지는 그 위 공간의 세로 가운데
    const teacherArea = state.teacher ? s(120) : 0;
    let y = Math.max(s(64), (canvas.height - teacherArea - blockHeight) / 2);

    // 브랜드 뱃지
    if (state.brand) {
        setFont(ctx, 700, s(26));
        const brandText = truncateLine(ctx, state.brand, textWidth - s(48));
        const brandWidth = ctx.measureText(brandText).width + s(48);
        ctx.fillStyle = theme.accent;
        drawRoundRect(ctx, padX, y, brandWidth, brandHeight, brandHeight / 2);
        ctx.fill();
        ctx.fillStyle = theme.accentText;
        ctx.textBaseline = 'middle';
        ctx.fillText(brandText, padX + s(24), y + brandHeight / 2 + s(2));
        ctx.textBaseline = 'alphabetic';
        y += brandHeight + brandGap;
    }

    // 타이틀
    setFont(ctx, 800, title.size);
    ctx.fillStyle = textColor;
    title.lines.forEach((line) => {
        y += titleLineHeight;
        ctx.fillText(line, padX, y - titleLineHeight * 0.2);
    });

    // 소제목
    if (state.subtitle) {
        setFont(ctx, 500, subtitleSize);
        ctx.globalAlpha = 0.82;
        y += subtitleGap + subtitleHeight;
        const subtitleText = truncateLine(ctx, state.subtitle, textWidth);
        ctx.fillText(subtitleText, padX, y - subtitleHeight * 0.22);
        ctx.globalAlpha = 1;
    }

    // 강사명: 왼쪽 아래, 다른 글자와 같은 왼쪽 선에 맞춤
    if (state.teacher) {
        const baseY = canvas.height - s(72);
        ctx.fillStyle = textColor;
        setFont(ctx, 700, s(34));
        ctx.fillText(truncateLine(ctx, state.teacher, textWidth), padX, baseY);
    }

    drawPlay(ctx, scale, state.play);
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

    // 시험 전 특강은 브랜드·소제목·강사명 없이 타이틀만 쓴다
    const syncTypeFields = () => {
        document.querySelectorAll('[data-review-only]').forEach((el) => { el.hidden = state.type === 'exam'; });
        document.querySelector('[data-type-hint]').textContent = state.type === 'exam'
            ? '배경·상단 마크 고정 · 소제목은 안 써요'
            : '배경·글자색은 타입에 맞춰 고정';
    };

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
            syncTypeFields();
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
    loadExamAssets().then(render).catch((error) => showToast(error.message));
    Promise.all([500, 700, 800].map((weight) => document.fonts.load(`${weight} 40px ${FONT_FAMILY}`, '가A')))
        .then((results) => {
            const loaded = results.every((fonts) => fonts.length > 0);
            noteEl.textContent = loaded
                ? '글꼴 Paperlogy 고정 · 강사 사진은 오른쪽 아래로 자동 정렬돼요.'
                : 'Paperlogy 글꼴을 불러오지 못해 기본 글꼴로 보여요. 인터넷 연결을 확인해 주세요.';
            render();
        });
});
