import { ChristmasScene } from './scene.js';
import { ChristmasAudio } from './audio.js';

const DEFAULT_GIFTS = [
  {
    tag: 'Kado Kehangatan',
    title: 'Damai & Sukacita Natal',
    message:
      'Semoga cahaya Natal membawa ketenangan di hati, senyum hangat di setiap pagi, dan keberkahan yang melimpah untukmu dan keluarga.',
  },
  {
    tag: 'Kado Harapan',
    title: 'Langkah Baru yang Cerah',
    message:
      'Apa pun doa dan impian yang sedang kamu perjuangkan, semoga semesta membuka jalan terbaiknya di tahun yang akan datang.',
  },
  {
    tag: 'Kado Persahabatan',
    title: 'Terima Kasih Sudah Ada',
    message:
      'Kehadiranmu adalah salah satu hal terbaik yang patut dirayakan. Semoga hari-harimu selalu dikelilingi orang-orang yang tulus menyayangimu.',
  },
  {
    tag: 'Kado Spesial',
    title: 'Pesan Natal Untukmu ✨',
    message:
      'Selamat Hari Natal! Semoga malam musim dingin ini terasa hangat, penuh tawa, cinta, dan kenangan indah yang tak terlupakan.',
  },
  {
    tag: 'Kado Kesehatan',
    title: 'Selalu Kuat & Bahagia',
    message:
      'Semoga kesehatan, ketabahan, dan rasa syukur selalu menyertai setiap langkah kecil maupun besar yang kamu ambil.',
  },
  {
    tag: 'Kado Keajaiban',
    title: 'Percaya Pada Keajaiban',
    message:
      'Seperti salju lembut yang turun di malam sunyi, keajaiban kecil selalu datang di waktu yang paling indah.',
  },
  {
    tag: 'Kado Akhir Tahun',
    title: 'Selamat Menyambut Tahun Baru',
    message:
      'Tutup lembaran tahun ini dengan lega dan sambut tahun baru dengan semangat baru, hati yang ringan, dan penuh rasa optimis!',
  },
];

function encodeGiftPayload(data) {
  const json = JSON.stringify(data);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeGiftPayload(hashStr) {
  try {
    const clean = hashStr.replace(/^#?gift=/, '');
    if (!clean) return null;
    const b64 = clean.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

function readCustomGiftFromURL() {
  const params = new URLSearchParams(window.location.search);
  if (window.location.hash.startsWith('#gift=')) {
    const decoded = decodeGiftPayload(window.location.hash);
    if (decoded) return decoded;
  }
  const to = params.get('to');
  const from = params.get('from');
  const msg = params.get('msg');
  if (to || from || msg) {
    return { to: to || '', from: from || '', msg: msg || '' };
  }
  return null;
}

function showToast(text) {
  const toast = document.getElementById('toast');
  toast.textContent = text;
  toast.classList.remove('hidden');
  clearTimeout(showToast._tid);
  showToast._tid = setTimeout(() => toast.classList.add('hidden'), 2800);
}

// State
let customGift = readCustomGiftFromURL() || {
  to: '',
  from: '@fhrchtz_',
  msg: '',
};

const container = document.getElementById('canvas-container');
const loader = document.getElementById('loader');
const greetingTitle = document.getElementById('greeting-title');
const greetingSubtitle = document.getElementById('greeting-subtitle');
const giftOpenedCountEl = document.getElementById('gift-opened-count');
const giftTotalCountEl = document.getElementById('gift-total-count');

const giftModal = document.getElementById('gift-modal');
const giftModalTag = document.getElementById('gift-modal-tag');
const giftModalTitle = document.getElementById('gift-modal-title');
const giftModalMessage = document.getElementById('gift-modal-message');
const giftModalFrom = document.getElementById('gift-modal-from');

const customizeModal = document.getElementById('customize-modal');
const customizeForm = document.getElementById('customize-form');
const inputTo = document.getElementById('input-to');
const inputFrom = document.getElementById('input-from');
const inputMsg = document.getElementById('input-msg');
const shareOutput = document.getElementById('share-output');
const shareUrlInput = document.getElementById('share-url');

const audio = new ChristmasAudio();

function applyGreetingHeader() {
  if (customGift.to) {
    greetingTitle.textContent = `Merry Christmas, ${customGift.to}!`;
    greetingSubtitle.textContent = `Ada kado natal spesial menunggumu di bawah pohon. Sentuh kotaknya untuk membuka 🎁`;
  } else {
    greetingTitle.textContent = 'Merry Christmas';
    greetingSubtitle.textContent = 'Sentuh kado di bawah pohon untuk membuka pesan spesial ✨';
  }
}

function openGiftModal(index) {
  const base = DEFAULT_GIFTS[index % DEFAULT_GIFTS.length];
  const isFeaturedGift = index === 3 || index === 0;

  giftModalTag.textContent = base.tag;
  giftModalTitle.textContent = customGift.to
    ? `${base.title} — Untuk ${customGift.to}`
    : base.title;

  if (isFeaturedGift && customGift.msg) {
    giftModalMessage.textContent = customGift.msg;
  } else {
    giftModalMessage.textContent = base.message;
  }

  const sender = customGift.from || '@fhrchtz_';
  giftModalFrom.textContent = `— Dengan hangat, ${sender}`;
  giftModal.classList.remove('hidden');

  giftOpenedCountEl.textContent = String(scene.getOpenedCount());
}

const scene = new ChristmasScene(container, {
  onGiftClick: (idx) => openGiftModal(idx),
  onHoverChange: (hovering) => {
    container.classList.toggle('pointer-hover', hovering);
  },
});

giftTotalCountEl.textContent = String(scene.getGiftTotal());
applyGreetingHeader();

// Dismiss loading screen smoothly once first frames render
requestAnimationFrame(() => {
  setTimeout(() => {
    loader.classList.add('fade-out');
  }, 450);
});

// Light Theme Buttons
document.querySelectorAll('[data-light-theme]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document
      .querySelectorAll('[data-light-theme]')
      .forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    scene.setLightTheme(btn.dataset.lightTheme);
  });
});

// Effect Toggles
const btnTwinkle = document.getElementById('btn-twinkle');
btnTwinkle.addEventListener('click', () => {
  const next = !btnTwinkle.classList.contains('active');
  btnTwinkle.classList.toggle('active', next);
  scene.setTwinkle(next);
});

const btnSnow = document.getElementById('btn-snow');
btnSnow.addEventListener('click', () => {
  const next = !btnSnow.classList.contains('active');
  btnSnow.classList.toggle('active', next);
  scene.setSnow(next);
});

const btnRotate = document.getElementById('btn-rotate');
btnRotate.addEventListener('click', () => {
  const next = !btnRotate.classList.contains('active');
  btnRotate.classList.toggle('active', next);
  scene.setAutoRotate(next);
});

// Camera Presets
document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document
      .querySelectorAll('.preset-btn')
      .forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    scene.focusPreset(btn.dataset.preset);
  });
});

// Music Button
const btnMusic = document.getElementById('btn-music');
btnMusic.addEventListener('click', () => {
  const isPlaying = audio.toggle();
  btnMusic.classList.toggle('active', isPlaying);
  btnMusic.setAttribute('aria-pressed', String(isPlaying));
  showToast(isPlaying ? '🎵 Musik Natal diputar' : '🔇 Musik Natal dijeda');
});

// Gift Reveal Modal Controls
document.getElementById('close-gift-modal').addEventListener('click', () => {
  giftModal.classList.add('hidden');
});
document.getElementById('btn-next-gift').addEventListener('click', () => {
  giftModal.classList.add('hidden');
});
giftModal.addEventListener('click', (e) => {
  if (e.target === giftModal) giftModal.classList.add('hidden');
});

// Customize Modal Controls
document.getElementById('btn-customize').addEventListener('click', () => {
  inputTo.value = customGift.to || '';
  inputFrom.value = customGift.from || '@fhrchtz_';
  inputMsg.value = customGift.msg || '';
  customizeModal.classList.remove('hidden');
});

document.getElementById('close-customize-modal').addEventListener('click', () => {
  customizeModal.classList.add('hidden');
});
customizeModal.addEventListener('click', (e) => {
  if (e.target === customizeModal) customizeModal.classList.add('hidden');
});

customizeForm.addEventListener('submit', (e) => {
  e.preventDefault();
  customGift = {
    to: inputTo.value.trim(),
    from: inputFrom.value.trim() || '@fhrchtz_',
    msg: inputMsg.value.trim(),
  };

  const encoded = encodeGiftPayload(customGift);
  const url = `${window.location.origin}${window.location.pathname}#gift=${encoded}`;
  window.history.replaceState(null, '', `#gift=${encoded}`);
  applyGreetingHeader();

  shareUrlInput.value = url;
  shareOutput.classList.remove('hidden');
  showToast('🎁 Ucapan diterapkan! Salin link untuk dibagikan');
});

document.getElementById('btn-copy-link').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(shareUrlInput.value);
    showToast('✅ Link kado berhasil disalin!');
  } catch {
    shareUrlInput.select();
    document.execCommand('copy');
    showToast('✅ Link kado disalin!');
  }
});

// Snapshot Postcard Download (includes @fhrchtz_ watermark!)
document.getElementById('btn-snapshot').addEventListener('click', () => {
  const glCanvas = scene.captureCanvas();
  const out = document.createElement('canvas');
  out.width = glCanvas.width;
  out.height = glCanvas.height;
  const ctx = out.getContext('2d');

  ctx.drawImage(glCanvas, 0, 0);

  // Elegant Top Greeting on Postcard
  const scale = Math.max(1, out.width / 1280);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `700 ${Math.round(36 * scale)}px Cinzel, Georgia, serif`;
  ctx.fillStyle = '#ffe9ad';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
  ctx.shadowBlur = 16 * scale;
  const titleText = customGift.to
    ? `Merry Christmas, ${customGift.to}`
    : 'Merry Christmas';
  ctx.fillText(titleText, out.width / 2, 68 * scale);

  // Crisp Watermark @fhrchtz_ on exported postcard
  ctx.textAlign = 'right';
  ctx.font = `700 ${Math.round(20 * scale)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = 'rgba(255, 246, 220, 0.92)';
  ctx.fillText('❄ @fhrchtz_', out.width - 30 * scale, out.height - 28 * scale);
  ctx.restore();

  const link = document.createElement('a');
  link.download = 'merry-christmas-3d-fhrchtz.png';
  link.href = out.toDataURL('image/png');
  link.click();
  showToast('📸 Kartu Natal tersimpan dengan watermark @fhrchtz_');
});
