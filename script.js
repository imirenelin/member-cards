// ════════════════════════════════════════════════════════════════
//  ★ 設定區：填入你的 Google Apps Script Web App URL
// ════════════════════════════════════════════════════════════════
const GAS_URL = 'https://script.google.com/macros/s/AKfycbwW8Od4H6vJb_H38BglgLGeeqSolc-66esoqGBz8EmDnE8uMEN6ZEsBgPdLKq349hY8jg/exec';

// ────────────────────────────────────────────────────────────────
//  Data Layer — JSONP（無 CORS 問題）
// ────────────────────────────────────────────────────────────────
const DataSource = {
  isConfigured() {
    return GAS_URL && GAS_URL !== 'YOUR_WEB_APP_URL_HERE';
  },

  _call(params) {
    return new Promise((resolve, reject) => {
      const cb = '_cb_' + Date.now() + '_' + Math.random().toString(36).slice(2);
      const timer = setTimeout(() => {
        delete window[cb];
        reject(new Error('連線逾時，請重試'));
      }, 20000);

      window[cb] = (data) => {
        clearTimeout(timer);
        delete window[cb];
        data.success ? resolve(data) : reject(new Error(data.error || '伺服器錯誤'));
      };

      const qs = Object.entries({ ...params, callback: cb })
        .map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v))
        .join('&');

      const s = document.createElement('script');
      s.src = GAS_URL + '?' + qs;
      s.onerror = () => {
        clearTimeout(timer);
        delete window[cb];
        reject(new Error('無法載入 Script，請確認部署設定'));
      };
      document.head.appendChild(s);
      setTimeout(() => s.remove(), 25000);
    });
  },

  async getAll() {
    if (!this.isConfigured()) return this._localFallback();
    const r = await this._call({ action: 'getAll' });
    return r.data;
  },

  async add(card) {
    if (!this.isConfigured()) {
      card.id = Date.now().toString(36);
      const all = this._localRead(); all.unshift(card); this._localWrite(all); return card;
    }
    const r = await this._call({ action: 'add', payload: JSON.stringify(card) });
    return r.card;
  },

  async update(card) {
    if (!this.isConfigured()) {
      const all = this._localRead();
      const i = all.findIndex(c => c.id === card.id);
      if (i !== -1) all[i] = card; this._localWrite(all); return card;
    }
    const r = await this._call({ action: 'update', payload: JSON.stringify(card) });
    return r.card;
  },

  async delete(id) {
    if (!this.isConfigured()) {
      this._localWrite(this._localRead().filter(c => c.id !== id)); return;
    }
    await this._call({ action: 'delete', id });
  },

  _KEY: 'member_cards_v1',
  _localRead() { try { return JSON.parse(localStorage.getItem(this._KEY)) || []; } catch { return []; } },
  _localWrite(arr) { localStorage.setItem(this._KEY, JSON.stringify(arr)); },
  _localFallback() {
    let d = this._localRead();
    if (!d.length) {
      d = [
        { id:'demo1', storeName:'星巴克 Starbucks', level:'金卡', cardNumber:'SB-6391-8821', points:'4,580 星', benefits:'消費每 50 元累積 1 顆星，集滿 25 星換一杯免費飲品；生日當月免費飲品一杯' },
        { id:'demo2', storeName:'全聯福利中心',     level:'銀卡', cardNumber:'0912-3456-789', points:'1,200 點', benefits:'PX Pay 消費回饋 0.5%，每週特定商品加碼優惠' },
        { id:'demo3', storeName:'誠品書店',         level:'一般', cardNumber:'ES-2024-00571', points:'',         benefits:'消費滿 500 元可折 20 元，會員專屬新書 9 折' },
      ];
      this._localWrite(d);
    }
    return d;
  }
};

// ────────────────────────────────────────────────────────────────
//  Loading UI
// ────────────────────────────────────────────────────────────────
function showLoading(msg = '讀取中...') {
  document.getElementById('loadingText').textContent = msg;
  document.getElementById('loadingOverlay').classList.add('show');
}
function hideLoading() {
  document.getElementById('loadingOverlay').classList.remove('show');
}
function showSkeletons() {
  document.getElementById('cardList').innerHTML = [1,2,3].map(() => `
    <div class="skeleton-card">
      <div class="skeleton-stripe"></div>
      <div class="skeleton-body">
        <div class="skeleton-line medium"></div>
        <div class="skeleton-line short"></div>
        <div class="skeleton-line" style="width:85%;margin-top:4px"></div>
      </div>
    </div>`).join('');
}

// ────────────────────────────────────────────────────────────────
//  App State & Render
// ────────────────────────────────────────────────────────────────
let cards = [];

function badgeClass(level) {
  if (['金卡','鑽石','VIP'].includes(level)) return 'badge-gold';
  if (level === '銀卡') return 'badge-silver';
  if (level === '銅卡') return 'badge-bronze';
  return 'badge-default';
}

function esc(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function render() {
  const list = document.getElementById('cardList');
  document.getElementById('totalCount').textContent  = cards.length;
  document.getElementById('goldCount').textContent   = cards.filter(c => ['金卡','鑽石','VIP'].includes(c.level)).length;
  document.getElementById('silverCount').textContent = cards.filter(c => c.level === '銀卡').length;

  if (cards.length === 0) {
    list.innerHTML = `<div class="empty"><div class="empty-icon">💳</div><p>還沒有會員卡<br>點擊下方按鈕新增第一張吧！</p></div>`;
    return;
  }

  list.innerHTML = cards.map((c, i) => `
    <div class="member-card" style="animation-delay:${i * 0.06}s">
      <div class="card-stripe"></div>
      <div class="card-header">
        <div>
          <div class="store-name">${esc(c.storeName)}</div>
          <div class="card-number">${c.cardNumber ? esc(c.cardNumber) : '— 未設定卡號 —'}</div>
        </div>
        <span class="badge ${badgeClass(c.level)}">${esc(c.level)}</span>
      </div>
      <div class="card-body">
        ${c.points ? `<div style="font-size:.82rem;color:var(--accent);margin-bottom:6px;font-weight:600;">💎 ${esc(c.points)}</div>` : ''}
        <div class="benefits">${c.benefits ? esc(c.benefits) : '<span style="opacity:.45">尚無權益說明</span>'}</div>
      </div>
      <div class="card-footer">
        <button class="btn btn-edit" onclick="openModal('${c.id}')">
          <svg width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          編輯
        </button>
        <button class="btn btn-delete" onclick="deleteCard('${c.id}')">
          <svg width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
          刪除
        </button>
      </div>
    </div>`).join('');
}

// ────────────────────────────────────────────────────────────────
//  Modal
// ────────────────────────────────────────────────────────────────
function openModal(id) {
  document.getElementById('editId').value = id || '';
  document.getElementById('modalTitle').textContent = id ? '編輯會員卡' : '新增會員卡';
  const c = id ? cards.find(x => x.id === id) : {};
  document.getElementById('storeName').value  = c.storeName  || '';
  document.getElementById('level').value      = c.level      || '一般';
  document.getElementById('cardNumber').value = c.cardNumber || '';
  document.getElementById('points').value     = c.points     || '';
  document.getElementById('benefits').value   = c.benefits   || '';
  document.getElementById('modalOverlay').classList.add('open');
  setTimeout(() => document.getElementById('storeName').focus(), 300);
}
function closeModal() { document.getElementById('modalOverlay').classList.remove('open'); }
function handleOverlayClick(e) { if (e.target === document.getElementById('modalOverlay')) closeModal(); }

// ────────────────────────────────────────────────────────────────
//  CRUD
// ────────────────────────────────────────────────────────────────
async function saveCard() {
  const storeName = document.getElementById('storeName').value.trim();
  if (!storeName) { showToast('請輸入店家名稱'); document.getElementById('storeName').focus(); return; }

  const id = document.getElementById('editId').value;
  const cardData = {
    storeName,
    level:      document.getElementById('level').value,
    cardNumber: document.getElementById('cardNumber').value.trim(),
    points:     document.getElementById('points').value.trim(),
    benefits:   document.getElementById('benefits').value.trim(),
  };

  const saveBtn = document.querySelector('.btn-save');
  const origText = saveBtn.textContent;
  saveBtn.classList.add('saving');
  saveBtn.textContent = '儲存中';

  try {
    if (id) {
      cardData.id = id;
      const updated = await DataSource.update(cardData);
      const idx = cards.findIndex(c => c.id === id);
      cards[idx] = updated;
      showToast('✅ 已更新');
    } else {
      const newCard = await DataSource.add(cardData);
      cards.unshift(newCard);
      showToast('✅ 新增成功');
    }
    closeModal();
    render();
  } catch (err) {
    showToast('❌ 儲存失敗：' + err.message);
  } finally {
    saveBtn.classList.remove('saving');
    saveBtn.textContent = origText;
  }
}

async function deleteCard(id) {
  if (!confirm('確定要刪除這張會員卡？')) return;
  showLoading('刪除中...');
  try {
    await DataSource.delete(id);
    cards = cards.filter(c => c.id !== id);
    render();
    showToast('🗑 已刪除');
  } catch (err) {
    showToast('❌ 刪除失敗：' + err.message);
  } finally {
    hideLoading();
  }
}

// ────────────────────────────────────────────────────────────────
//  Toast
// ────────────────────────────────────────────────────────────────
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2400);
}

// ────────────────────────────────────────────────────────────────
//  PWA：Service Worker 註冊
// ────────────────────────────────────────────────────────────────
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then(() => console.log('SW registered'))
      .catch(err => console.log('SW failed:', err));
  });
}

// ────────────────────────────────────────────────────────────────
//  Init
// ────────────────────────────────────────────────────────────────
async function init() {
  showSkeletons();
  try {
    showLoading('載入會員卡資料...');
    cards = await DataSource.getAll();
    render();
  } catch (err) {
    showToast('❌ 載入失敗：' + err.message);
    document.getElementById('cardList').innerHTML = `<div class="empty"><div class="empty-icon">⚠️</div><p>無法連線，請確認網路或重新整理</p></div>`;
  } finally {
    hideLoading();
  }
}

init();
