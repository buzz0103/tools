// 플레이어 기본 섬네일 제작기
// 기준 크기 1280×720에서 좌표를 잡고, 저장 크기에 맞춰 비율(scale)로 키운다.

const BASE_WIDTH = 1280;
const BASE_HEIGHT = 720;
const FONT_FAMILY = 'Paperlogy';

// 배경 테마: 배경색 · 글자색 · 브랜드 뱃지색
const THEMES = {
    navy: { bg: '#0F1B3D', text: '#FFFFFF', accent: '#1775F0' },
    blue: { bg: '#1775F0', text: '#FFFFFF', accent: '#0B2A66' },
    black: { bg: '#141414', text: '#FFFFFF', accent: '#1775F0' },
    light: { bg: '#EEF2F8', text: '#111111', accent: '#1775F0' }
};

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
    theme: THEMES.navy,
    textColor: 'auto',
    gradient: false,
    gradientEnd: '#1775F0',
    gradientDir: 'diagonal',
    width: 1280
};

// 그라데이션 방향별 시작·끝 좌표
function getGradientPoints(dir, w, h) {
    if (dir === 'horizontal') {
        return [0, 0, w, 0];
    }
    if (dir === 'vertical') {
        return [0, 0, 0, h];
    }
    return [0, 0, w, h];
}

// 밝은 배경이면 어두운 글자를 쓰도록 밝기 계산
function getLuminance(hex) {
    const value = hex.replace('#', '');
    const r = parseInt(value.slice(0, 2), 16);
    const g = parseInt(value.slice(2, 4), 16);
    const b = parseInt(value.slice(4, 6), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function buildCustomTheme(hex) {
    const isLight = getLuminance(hex) > 0.6;
    return { bg: hex, text: isLight ? '#111111' : '#FFFFFF', accent: isLight ? '#1775F0' : '#FFFFFF', accentText: isLight ? '#FFFFFF' : hex };
}

function toHex(r, g, b) {
    return `#${[r, g, b].map((value) => Math.round(value).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

// 사진 배경색 찾기: 위쪽 가장자리와 좌우 가장자리(위 70%) 픽셀을 모아 평균을 낸다
// - 투명한 픽셀이 있으면(배경 지운 PNG) null
// - 가장자리 색이 너무 제각각이면(복잡한 배경) { busy: true }
function detectPhotoBackground(img) {
    const sampleWidth = 80;
    const sampleHeight = Math.max(1, Math.round(img.naturalHeight * (sampleWidth / img.naturalWidth)));
    const sampler = document.createElement('canvas');
    sampler.width = sampleWidth;
    sampler.height = sampleHeight;
    const samplerCtx = sampler.getContext('2d', { willReadFrequently: true });
    samplerCtx.drawImage(img, 0, 0, sampleWidth, sampleHeight);
    const data = samplerCtx.getImageData(0, 0, sampleWidth, sampleHeight).data;

    const pixels = [];
    const pick = (x, y) => {
        const i = (y * sampleWidth + x) * 4;
        pixels.push([data[i], data[i + 1], data[i + 2], data[i + 3]]);
    };
    for (let x = 0; x < sampleWidth; x += 1) {
        pick(x, 0);
        pick(x, 1);
    }
    const edgeBottom = Math.floor(sampleHeight * 0.7);
    for (let y = 0; y < edgeBottom; y += 1) {
        pick(0, y);
        pick(1, y);
        pick(sampleWidth - 1, y);
        pick(sampleWidth - 2, y);
    }

    if (pixels.some((pixel) => pixel[3] < 250)) {
        return null;
    }
    const avg = [0, 1, 2].map((c) => pixels.reduce((sum, pixel) => sum + pixel[c], 0) / pixels.length);
    const spread = pixels.reduce((sum, pixel) => sum + Math.abs(pixel[0] - avg[0]) + Math.abs(pixel[1] - avg[1]) + Math.abs(pixel[2] - avg[2]), 0) / pixels.length;
    if (spread > 45) {
        return { busy: true };
    }
    return { hex: toHex(avg[0], avg[1], avg[2]) };
}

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

function renderThumbnail(canvas) {
    const scale = state.width / BASE_WIDTH;
    canvas.width = state.width;
    canvas.height = Math.round(BASE_HEIGHT * scale);
    const ctx = canvas.getContext('2d');
    const theme = state.theme;
    // 글자색: 자동이면 배경 밝기에 맞춘 테마 색, 아니면 고른 색
    const textColor = state.textColor === 'auto' ? theme.text : state.textColor;
    const s = (value) => value * scale;

    // 배경
    if (state.gradient) {
        const grad = ctx.createLinearGradient(...getGradientPoints(state.gradientDir, canvas.width, canvas.height));
        grad.addColorStop(0, theme.bg);
        grad.addColorStop(1, state.gradientEnd);
        ctx.fillStyle = grad;
    } else {
        ctx.fillStyle = theme.bg;
    }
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
        ctx.fillStyle = theme.accentText || '#FFFFFF';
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
    const customColor = document.querySelector('[data-custom-color]');
    const downloadBtn = document.querySelector('[data-download]');
    let toastTimer = null;

    const showToast = (message) => {
        toastEl.textContent = message;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => { toastEl.textContent = ''; }, 2400);
    };

    const render = () => renderThumbnail(canvas);
    const photoBgBtn = document.querySelector('[data-photo-bg]');
    let photoBgColor = null;

    // 글자색: 'auto' 또는 색 코드. 버튼 중 같은 값이 없으면 '직접'이 선택된 상태
    const inkCustomWrap = document.querySelector('[data-ink-custom-wrap]');
    const setTextColor = (value) => {
        state.textColor = value;
        let matched = false;
        document.querySelectorAll('[data-ink]').forEach((btn) => {
            const isMatch = btn.dataset.ink.toLowerCase() === value.toLowerCase();
            matched = matched || isMatch;
            btn.setAttribute('aria-pressed', String(isMatch));
        });
        inkCustomWrap.classList.toggle('swatch_custom-active', !matched);
        render();
    };

    // '직접' 색으로 배경 지정 (색 고르기·사진 배경색 공통)
    const applyCustomColor = (hex) => {
        customColor.value = hex.toLowerCase();
        state.theme = buildCustomTheme(hex);
        document.querySelectorAll('[data-theme]').forEach((btn) => btn.setAttribute('aria-pressed', 'false'));
        customColor.parentElement.classList.add('swatch_custom-active');
        render();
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
        if (event.target.matches('[data-gradient-color]')) {
            state.gradientEnd = event.target.value;
            render();
        }
        if (event.target.matches('[data-custom-color]')) {
            applyCustomColor(event.target.value);
        }
        if (event.target.matches('[data-ink-color]')) {
            setTextColor(event.target.value);
        }
    });

    document.addEventListener('change', (event) => {
        if (event.target.matches('[data-size]')) {
            state.width = Number(event.target.value);
            render();
        }
        if (event.target.matches('[data-gradient]')) {
            state.gradient = event.target.checked;
            document.querySelector('[data-gradient-color]').disabled = !state.gradient;
            document.querySelector('[data-gradient-dirs]').hidden = !state.gradient;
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
        const inkBtn = event.target.closest('[data-ink]');
        if (inkBtn) {
            setTextColor(inkBtn.dataset.ink);
            return;
        }
        const dirBtn = event.target.closest('[data-dir]');
        if (dirBtn) {
            state.gradientDir = dirBtn.dataset.dir;
            document.querySelectorAll('[data-dir]').forEach((btn) => btn.setAttribute('aria-pressed', String(btn === dirBtn)));
            render();
            return;
        }
        const themeBtn = event.target.closest('[data-theme]');
        if (themeBtn) {
            state.theme = THEMES[themeBtn.dataset.theme];
            document.querySelectorAll('[data-theme]').forEach((btn) => btn.setAttribute('aria-pressed', String(btn === themeBtn)));
            customColor.parentElement.classList.remove('swatch_custom-active');
            render();
            return;
        }
        if (event.target.closest('[data-photo-remove]')) {
            state.photo = null;
            photoBgColor = null;
            photoInput.value = '';
            photoInfo.hidden = true;
            photoBgBtn.hidden = true;
            render();
            return;
        }
        if (event.target.closest('[data-photo-bg]') && photoBgColor) {
            applyCustomColor(photoBgColor);
            showToast(`사진 배경색 ${photoBgColor}을 배경에 넣었어요.`);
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

            // 배경 있는 사진이면 그 배경색을 4번 배경에 자동으로 넣는다
            const detected = detectPhotoBackground(state.photo);
            photoBgColor = detected && detected.hex ? detected.hex : null;
            photoBgBtn.hidden = !photoBgColor;
            if (photoBgColor) {
                applyCustomColor(photoBgColor);
                showToast(`사진 배경색 ${photoBgColor}을 배경에 맞췄어요.`);
            } else {
                if (detected && detected.busy) {
                    showToast('사진 배경이 여러 색이라 배경색은 그대로 뒀어요.');
                }
                render();
            }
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
    Promise.all([500, 700, 800].map((weight) => document.fonts.load(`${weight} 40px ${FONT_FAMILY}`, '가A')))
        .then((results) => {
            const loaded = results.every((fonts) => fonts.length > 0);
            noteEl.textContent = loaded
                ? '글꼴 Paperlogy 고정 · 강사 사진은 오른쪽 아래로 자동 정렬돼요.'
                : 'Paperlogy 글꼴을 불러오지 못해 기본 글꼴로 보여요. 인터넷 연결을 확인해 주세요.';
            render();
        });
});
