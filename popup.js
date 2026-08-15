/* OTP Vault — popup 逻辑 + 中英文切换 */
'use strict';

const STORAGE_KEY = 'otp_vault_items';
const STORAGE_LANG = 'otp_vault_lang';

/* ── i18n ── */
const I18N = {
  en: {
    appTitle: 'OTP Vault',
    appSub: 'Two-factor code vault',
    searchPlaceholder: 'Search name or URL…',
    emptyState: '🗝️ No codes yet\nClick the ＋ button to add one',
    export: 'Export',
    import: 'Import',
    addTitle: 'Add Code',
    fieldLabel: 'Name',
    labelPh: 'e.g. GitHub',
    fieldSecret: 'Secret',
    secretPh: 'Paste base32 secret, or an otpauth:// link',
    advanced: 'Advanced',
    fieldAlgo: 'Algorithm',
    fieldDigits: 'Digits',
    fieldPeriod: 'Period (s)',
    save: 'Save',
    cancel: 'Cancel',
    confirmDel: 'Delete this code? This cannot be undone.',
    yes: 'Delete',
    copied: 'Copied',
    deleted: 'Deleted',
    saved: 'Saved',
    imported: 'Imported',
    exported: 'Exported to clipboard',
    importEmpty: 'Clipboard has no data',
    importInvalid: 'Clipboard data is not valid',
    secretRequired: 'Secret is required',
    nameDefault: 'Unnamed',
    scanQr: '📷 Scan QR',
    scanHint: 'Pick an image with otpauth QR, auto-fill',
    qrTitle: 'QR Code',
    qrTip: 'Scan with your authenticator app to migrate',
    scanFailed: 'QR not recognized',
    scanNoOtp: 'QR has no otpauth key',
    currentSite: 'Current site',
  },
  zh: {
    appTitle: 'OTP Vault',
    appSub: '验证码保险库',
    searchPlaceholder: '搜索名称或网址…',
    emptyState: '🗝️ 还没有验证码\n点右上角「＋」添加第一条',
    export: '导出',
    import: '导入',
    addTitle: '添加验证码',
    fieldLabel: '名称',
    labelPh: '例如 GitHub',
    fieldSecret: '密钥 (Secret)',
    secretPh: '粘贴 base32 密钥，或 otpauth:// 链接自动识别',
    advanced: '高级选项',
    fieldAlgo: '算法',
    fieldDigits: '位数',
    fieldPeriod: '周期(秒)',
    save: '保存',
    cancel: '取消',
    confirmDel: '确定删除这条验证码吗？此操作不可恢复。',
    yes: '删除',
    copied: '已复制',
    deleted: '已删除',
    saved: '已保存',
    imported: '已导入',
    exported: '已导出到剪贴板',
    importEmpty: '剪贴板没有数据',
    importInvalid: '剪贴板数据格式无效',
    secretRequired: '请填写密钥',
    nameDefault: '未命名',
    scanQr: '📷 识别二维码',
    scanHint: '选择含 otpauth 二维码的图片，自动填入',
    qrTitle: '二维码',
    qrTip: '用手机验证器 App 扫描此码，即可迁移到手机',
    scanFailed: '二维码识别失败',
    scanNoOtp: '二维码里没有 otpauth 密钥',
    currentSite: '当前网站',
  },
};

let lang = 'en';

function t(key) {
  return (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
}

function applyI18n() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(key);
  });
  document.querySelectorAll('[data-i18n-ph]').forEach(el => {
    const key = el.getAttribute('data-i18n-ph');
    el.placeholder = t(key);
  });
  document.getElementById('langBtn').textContent = lang === 'zh' ? 'English' : '中文';
}

/* ── storage ── */
function loadItems() {
  return new Promise(resolve => {
    chrome.storage.local.get(STORAGE_KEY, r => resolve(r[STORAGE_KEY] || []));
  });
}
function saveItems(items) {
  return new Promise(resolve => {
    chrome.storage.local.set({ [STORAGE_KEY]: items }, resolve);
  });
}
function loadLang() {
  return new Promise(resolve => {
    chrome.storage.local.get(STORAGE_LANG, r => resolve(r[STORAGE_LANG] || 'en'));
  });
}
function saveLang(l) {
  chrome.storage.local.set({ [STORAGE_LANG]: l });
}

/* ── 渲染 ── */
const listEl = document.getElementById('list');
const emptyEl = document.getElementById('emptyState');
let items = [];
let editingId = null;
let confirmCallback = null;

function ringSvg(fraction, sec) {
  const r = 16;
  const c = 2 * Math.PI * r;
  const warn = sec <= 10 ? (sec <= 5 ? 'danger' : 'warn') : '';
  return `
    <svg width="40" height="40" viewBox="0 0 40 40">
      <circle class="ring-bg" cx="20" cy="20" r="${r}" fill="none" stroke-width="3"/>
      <circle class="ring-fg ${warn}" cx="20" cy="20" r="${r}" fill="none" stroke-width="3"
        stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - fraction)}"/>
    </svg>
    <div class="ring-txt">${sec}s</div>`;
}

async function render() {
  const keyword = document.getElementById('searchInput').value.trim().toLowerCase();
  const currentHost = await getCurrentHost();

  let filtered = items.filter(it =>
    !keyword ||
    (it.name || '').toLowerCase().includes(keyword) ||
    (it.issuer || '').toLowerCase().includes(keyword)
  );

  // 当前网站匹配的排最前，其余保持原顺序
  if (currentHost) {
    filtered = [...filtered].sort((a, b) => {
      const am = matchesHost(a, currentHost) ? 1 : 0;
      const bm = matchesHost(b, currentHost) ? 1 : 0;
      return bm - am;
    });
  }

  listEl.innerHTML = '';
  for (const it of filtered) {
    const div = document.createElement('div');
    div.className = 'item';
    div.dataset.id = it.id;
    const isCurrent = currentHost && matchesHost(it, currentHost);
    if (isCurrent) div.classList.add('current-site');
    div.innerHTML = `
      <div class="ring">${ringSvg(0, 30)}</div>
      <div class="info">
        <div class="name"></div>
        <div class="meta"></div>
      </div>
      <div class="code">------</div>
      <button class="qr" title="QR Code">▦</button>
      <button class="del" title="Delete">✕</button>
    `;
    div.querySelector('.name').textContent = it.name;
    const metaText = it.issuer
      ? `${it.issuer} · ${it.algorithm.replace('SHA-', 'SHA')} · ${it.digits}位`
      : `${it.algorithm.replace('SHA-', 'SHA')} · ${it.digits}位`;
    div.querySelector('.meta').textContent = isCurrent
      ? `${t('currentSite')} · ${metaText}` : metaText;
    div.addEventListener('click', () => copyCode(it, div));
    div.querySelector('.qr').addEventListener('click', (e) => {
      e.stopPropagation();
      showQr(it);
    });
    div.querySelector('.del').addEventListener('click', (e) => {
      e.stopPropagation();
      askDelete(it);
    });
    listEl.appendChild(div);
    updateItemCode(div, it);
  }

  emptyEl.hidden = filtered.length > 0;
  listEl.hidden = filtered.length === 0;
}

/* ── 当前网站识别 ── */
function getCurrentHost() {
  return new Promise(resolve => {
    try {
      chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
        if (chrome.runtime.lastError || !tabs || !tabs[0] || !tabs[0].url) {
          resolve('');
          return;
        }
        try {
          resolve(new URL(tabs[0].url).hostname.toLowerCase());
        } catch (e) {
          resolve('');
        }
      });
    } catch (e) {
      resolve('');
    }
  });
}

function matchesHost(it, host) {
  if (!host) return false;
  // 用名称/issuer 的域名部分去匹配当前 host
  const candidates = [it.issuer, it.name].filter(Boolean).map(s => s.toLowerCase());
  const hostCore = host.replace(/^www\./, '').split('.')[0];
  for (const c of candidates) {
    if (!c) continue;
    // 直接包含关系：host 含名称，或名称含 host 主域名
    if (host.includes(c) || c.includes(host) || c.includes(hostCore) || hostCore.includes(c)) {
      return true;
    }
    // 特殊：GitHub → github.com 这类常见服务名
    if (c === 'github' && hostCore === 'github') return true;
    if (c === 'gitlab' && hostCore === 'gitlab') return true;
  }
  return false;
}

async function updateItemCode(div, it) {
  const period = it.period || 30;
  const code = await OTPVault.generate(it.secret, it, undefined);
  const sec = OTPVault.secondsRemaining(period);
  div.querySelector('.code').textContent = code;
  const fraction = sec / period;
  const ringEl = div.querySelector('.ring');
  ringEl.innerHTML = ringSvg(fraction, sec);
}

async function copyCode(it, div) {
  const code = await OTPVault.generate(it.secret, it, undefined);
  try {
    await navigator.clipboard.writeText(code);
    div.classList.add('copied');
    setTimeout(() => div.classList.remove('copied'), 600);
    showToast(`${t('copied')}: ${code}`);
  } catch (e) {
    showToast('Copy failed');
  }
}

/* ── 每秒刷新 ── */
setInterval(async () => {
  const divs = listEl.querySelectorAll('.item');
  for (const div of divs) {
    const id = div.dataset.id;
    const it = items.find(x => x.id === id);
    if (it) updateItemCode(div, it);
  }
}, 1000);

/* ── 添加/编辑 ── */
function openAdd() {
  editingId = null;
  document.getElementById('addTitle').textContent = t('addTitle');
  document.getElementById('inLabel').value = '';
  document.getElementById('inSecret').value = '';
  document.getElementById('inAlgo').value = 'SHA-1';
  document.getElementById('inDigits').value = '6';
  document.getElementById('inPeriod').value = '30';
  document.getElementById('dialogAdd').hidden = false;
}

function closeModal(id) {
  document.getElementById(id).hidden = true;
}

document.getElementById('btnSave').addEventListener('click', async () => {
  let secretInput = document.getElementById('inSecret').value.trim();
  let labelInput = document.getElementById('inLabel').value.trim();

  // 尝试解析 otpauth:// 链接
  const parsed = OTPVault.parseOtpAuthUrl(secretInput);
  let entry;
  if (parsed) {
    entry = {
      name: labelInput || parsed.account || parsed.label || t('nameDefault'),
      secret: parsed.secret,
      algorithm: parsed.algorithm,
      digits: parsed.digits,
      period: parsed.period,
      issuer: parsed.issuer || '',
    };
  } else {
    const secret = secretInput.replace(/[\s]/g, '');
    if (!secret) { showToast(t('secretRequired')); return; }
    entry = {
      name: labelInput || t('nameDefault'),
      secret,
      algorithm: document.getElementById('inAlgo').value,
      digits: parseInt(document.getElementById('inDigits').value, 10),
      period: parseInt(document.getElementById('inPeriod').value, 10) || 30,
      issuer: '',
    };
  }

  if (editingId) {
    const idx = items.findIndex(x => x.id === editingId);
    if (idx >= 0) items[idx] = { ...items[idx], ...entry };
  } else {
    entry.id = 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    items.push(entry);
  }
  await saveItems(items);
  closeModal('dialogAdd');
  render();
  showToast(t('saved'));
});

/* ── 删除 ── */
function askDelete(it) {
  document.getElementById('confirmText').textContent = t('confirmDel');
  document.getElementById('dialogConfirm').hidden = false;
  confirmCallback = async () => {
    items = items.filter(x => x.id !== it.id);
    await saveItems(items);
    render();
    showToast(t('deleted'));
  };
}
document.getElementById('btnConfirmYes').addEventListener('click', async () => {
  closeModal('dialogConfirm');
  if (confirmCallback) { const cb = confirmCallback; confirmCallback = null; cb(); }
});

/* ── 导出 / 导入 ── */
document.getElementById('btnExport').addEventListener('click', async () => {
  const lines = items.map(it =>
    `${it.name}\t${it.secret}\t${it.algorithm}\t${it.digits}\t${it.period}\t${it.issuer || ''}`);
  const text = lines.join('\n');
  if (!text) { showToast(t('importEmpty')); return; }
  await navigator.clipboard.writeText(text);
  showToast(t('exported'));
});

document.getElementById('btnImport').addEventListener('click', async () => {
  let text;
  try { text = await navigator.clipboard.readText(); } catch (e) { showToast(t('importEmpty')); return; }
  if (!text) { showToast(t('importEmpty')); return; }
  const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const imported = [];
  for (const line of lines) {
    // 支持 otpauth:// 链接
    const parsed = OTPVault.parseOtpAuthUrl(line);
    if (parsed) {
      imported.push({
        id: 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + imported.length,
        name: parsed.account || parsed.label || t('nameDefault'),
        secret: parsed.secret,
        algorithm: parsed.algorithm,
        digits: parsed.digits,
        period: parsed.period,
        issuer: parsed.issuer || '',
      });
      continue;
    }
    // 支持 tab 分隔的导出格式
    const parts = line.split('\t');
    if (parts.length >= 2) {
      imported.push({
        id: 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + imported.length,
        name: parts[0] || t('nameDefault'),
        secret: parts[1],
        algorithm: parts[2] || 'SHA-1',
        digits: parseInt(parts[3] || '6', 10),
        period: parseInt(parts[4] || '30', 10),
        issuer: parts[5] || '',
      });
    }
  }
  if (imported.length === 0) { showToast(t('importInvalid')); return; }
  items = items.concat(imported);
  await saveItems(items);
  render();
  showToast(`${t('imported')}: ${imported.length}`);
});

/* ── 二维码：生成 otpauth:// 链接并展示 ── */
function buildOtpAuthUrl(it) {
  const label = it.issuer
    ? `${encodeURIComponent(it.issuer)}:${encodeURIComponent(it.name)}`
    : encodeURIComponent(it.name);
  const params = new URLSearchParams({
    secret: it.secret,
    algorithm: it.algorithm,
    digits: String(it.digits),
    period: String(it.period),
  });
  if (it.issuer) params.set('issuer', it.issuer);
  return `otpauth://totp/${label}?${params.toString()}`;
}

function showQr(it) {
  const url = buildOtpAuthUrl(it);
  const box = document.getElementById('qrBox');
  box.innerHTML = '';
  try {
    new QRCode(box, {
      text: url,
      width: 180,
      height: 180,
      colorDark: '#e6edf3',
      colorLight: '#0d1117',
      correctLevel: QRCode.CorrectLevel.M,
    });
  } catch (e) {
    box.textContent = 'QR error';
  }
  document.getElementById('qrName').textContent = it.name;
  document.getElementById('dialogQr').hidden = false;
}

/* ── 二维码：识别图片并填入 secret ── */
document.getElementById('btnScanQr').addEventListener('click', () => {
  document.getElementById('fileSelect').click();
});

document.getElementById('fileSelect').addEventListener('change', (evt) => {
  const file = evt.target.files[0];
  if (!file) return;
  const canvas = document.getElementById('scanCanvas');
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    URL.revokeObjectURL(url);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height);
    if (!code || !code.data) {
      showToast(t('scanFailed'));
      return;
    }
    // 识别到的内容可能是 otpauth:// 链接或纯 secret
    const parsed = OTPVault.parseOtpAuthUrl(code.data);
    if (parsed) {
      document.getElementById('inSecret').value = parsed.secret;
      document.getElementById('inAlgo').value = parsed.algorithm;
      document.getElementById('inDigits').value = String(parsed.digits);
      document.getElementById('inPeriod').value = String(parsed.period);
      if (!document.getElementById('inLabel').value.trim()) {
        document.getElementById('inLabel').value = parsed.account || parsed.issuer || '';
      }
      showToast('✓');
    } else if (/^[A-Za-z2-7]+$/.test(code.data.trim())) {
      document.getElementById('inSecret').value = code.data.trim();
      showToast('✓');
    } else {
      showToast(t('scanNoOtp'));
    }
  };
  img.onerror = () => showToast(t('scanFailed'));
  img.src = url;
  evt.target.value = '';
});

/* ── Toast ── */
let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 1500);
}

/* ── 事件绑定 ── */
document.getElementById('btnAdd').addEventListener('click', openAdd);
document.getElementById('btnClose').addEventListener('click', () => window.close());
document.getElementById('langBtn').addEventListener('click', async () => {
  lang = lang === 'zh' ? 'en' : 'zh';
  await saveLang(lang);
  applyI18n();
  render();
});
document.getElementById('searchInput').addEventListener('input', render);
document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', () => closeModal(btn.getAttribute('data-close')));
});
// 点遮罩关闭
document.querySelectorAll('.modal-overlay').forEach(ov => {
  ov.addEventListener('click', (e) => {
    if (e.target === ov) ov.hidden = true;
  });
});

/* ── 启动 ── */
(async function init() {
  lang = await loadLang();
  applyI18n();
  items = await loadItems();
  render();
})();
