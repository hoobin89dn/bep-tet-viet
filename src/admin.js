/* Bếp Việt — Admin Studio Logic */
(function () {
  'use strict';

  const OVERRIDES_KEY = 'btv_admin_overrides_v1';
  const PASS_KEY = 'btv_admin_pass_hash_v1';
  const SESSION_KEY = 'btv_admin_unlocked_v1';
  const GH_CFG_KEY = 'btv_admin_gh_cfg_v1';
  // Default initial passcode: bepviet2026 (SHA-256 computed dynamically)
  const DEFAULT_PASS = 'bepviet2026';

  const BASE_DATA = window.TET_RECIPES_DATA || { dishes: [], feasts: [] };
  const BASE_DISHES = BASE_DATA.dishes || [];
  const BASE_MAP = new Map(BASE_DISHES.map(d => [d.id, d]));

  function normalizeVi(str) {
    if (window.CookUtils && typeof window.CookUtils.normalizeVi === 'function') {
      return window.CookUtils.normalizeVi(str);
    }
    return String(str || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd').replace(/Đ/g, 'd').trim();
  }

  function slugify(str) {
    return normalizeVi(str)
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }

  async function sha256(text) {
    const buf = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  }
  function writeJson(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  }

  function readOverrides() {
    const o = readJson(OVERRIDES_KEY, null);
    if (!o || typeof o !== 'object') return { added: [], updated: {}, deleted: [] };
    return {
      added: Array.isArray(o.added) ? o.added : [],
      updated: o.updated && typeof o.updated === 'object' ? o.updated : {},
      deleted: Array.isArray(o.deleted) ? o.deleted : []
    };
  }

  let overrides = readOverrides();
  let editingOriginalId = null; // null = creating new
  let draftIngredients = [];
  let draftSteps = [];
  let draftTips = [];
  let idTouched = false;

  function getMergedDishes() {
    const delSet = new Set(overrides.deleted);
    const list = [];
    for (const d of BASE_DISHES) {
      if (delSet.has(d.id)) continue;
      if (overrides.updated[d.id]) {
        list.push({ ...overrides.updated[d.id], _status: 'edited' });
      } else {
        list.push({ ...d, _status: 'base' });
      }
    }
    for (const a of overrides.added) {
      if (delSet.has(a.id)) continue;
      list.push({ ...a, _status: 'new' });
    }
    return list;
  }

  function getCleanExportData() {
    const dishes = getMergedDishes().map(({ _status, ...rest }) => rest);
    return { dishes, feasts: BASE_DATA.feasts || [] };
  }

  function countLocalChanges() {
    return overrides.added.length + Object.keys(overrides.updated).length + overrides.deleted.length;
  }

  // Toast
  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  // Escape HTML
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  // Lock Screen
  const lockScreen = document.getElementById('lockScreen');
  const adminApp = document.getElementById('adminApp');

  async function initAuth() {
    let savedHash = localStorage.getItem(PASS_KEY);
    if (!savedHash) {
      savedHash = await sha256(DEFAULT_PASS);
      localStorage.setItem(PASS_KEY, savedHash);
    }
    if (sessionStorage.getItem(SESSION_KEY) === '1') {
      unlockUI();
    }
  }

  function unlockUI() {
    lockScreen.classList.add('hidden');
    adminApp.classList.remove('hidden');
    populateCategoryFilter();
    renderAll();
  }

  document.getElementById('lockForm').addEventListener('submit', async e => {
    e.preventDefault();
    const val = document.getElementById('passInput').value;
    const h = await sha256(val);
    const saved = localStorage.getItem(PASS_KEY);
    if (h === saved) {
      sessionStorage.setItem(SESSION_KEY, '1');
      document.getElementById('lockError').textContent = '';
      document.getElementById('passInput').value = '';
      unlockUI();
    } else {
      document.getElementById('lockError').textContent = 'Mật khẩu chưa đúng. Mặc định lần đầu: bepviet2026';
    }
  });

  document.getElementById('lockBtn').addEventListener('click', () => {
    sessionStorage.removeItem(SESSION_KEY);
    adminApp.classList.add('hidden');
    lockScreen.classList.remove('hidden');
  });

  // Categories
  function populateCategoryFilter() {
    const sel = document.getElementById('adminCategory');
    const prev = sel.value;
    const cats = [...new Set(getMergedDishes().map(d => d.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
    sel.innerHTML = '<option value="all">Tất cả danh mục</option>' +
      cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    if (cats.includes(prev)) sel.value = prev;
  }

  // Render dashboard & table
  function renderAll() {
    const dishes = getMergedDishes();
    const totalSteps = dishes.reduce((sum, d) => sum + ((d.steps || []).length), 0);
    const cats = new Set(dishes.map(d => d.category));
    const changes = countLocalChanges();

    document.getElementById('statTotalDishes').textContent = dishes.length;
    document.getElementById('statTotalSteps').textContent = totalSteps.toLocaleString('vi-VN');
    document.getElementById('statTotalCats').textContent = cats.size;
    document.getElementById('statLocalChanges').textContent = changes;

    const banner = document.getElementById('syncBanner');
    if (changes > 0) {
      banner.classList.remove('hidden');
      document.getElementById('syncBannerText').textContent =
        `Bạn có ${changes} thay đổi cục bộ chưa xuất bản (${overrides.added.length} mới, ${Object.keys(overrides.updated).length} đã sửa, ${overrides.deleted.length} đã ẩn). Đã hiển thị ngay trên trang chủ trình duyệt này!`;
    } else {
      banner.classList.add('hidden');
    }

    // Filter
    const q = normalizeVi(document.getElementById('adminSearch').value);
    const reg = document.getElementById('adminRegion').value;
    const cat = document.getElementById('adminCategory').value;
    const st = document.getElementById('adminStatus').value;

    const filtered = dishes.filter(d => {
      if (reg !== 'all' && d.region !== reg) return false;
      if (cat !== 'all' && d.category !== cat) return false;
      if (st !== 'all' && d._status !== st) return false;
      if (q) {
        const hay = normalizeVi([
          d.name, d.id, d.category, d.region,
          ...(d.ingredients || []).map(i => i.item)
        ].join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    document.getElementById('adminResultsCount').textContent = `Hiển thị ${filtered.length} / ${dishes.length} món ăn`;

    const tbody = document.getElementById('dishTableBody');
    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:32px; color:var(--ink-soft);">Không tìm thấy món phù hợp.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(d => {
      const badge = d._status === 'new'
        ? '<span class="tag tag-new">Mới thêm</span>'
        : d._status === 'edited'
          ? '<span class="tag tag-edited">Đã sửa</span>'
          : '<span class="tag tag-base">Gốc</span>';
      const img = d.image || `./public/images/${d.id}.jpg`;
      const stepsLen = (d.steps || []).length;
      return `
        <tr>
          <td>
            <div class="dish-cell">
              <img class="dish-thumb" src="${esc(img)}" alt="${esc(d.name)}" loading="lazy" onerror="this.src='./public/images/hero-tet-feast.jpg'" />
              <div>
                <div class="dish-name">${esc(d.name)}</div>
                <div class="dish-id">${esc(d.id)}</div>
              </div>
            </div>
          </td>
          <td>${esc(d.region || '')} · <strong>${esc(d.category || '')}</strong><br /><span style="font-size:12px; color:var(--ink-soft);">${esc(d.occasion || '')}</span></td>
          <td>${esc(d.timeMinutes || 0)} phút · <strong>${stepsLen} bước</strong><br /><span style="font-size:12px; color:var(--ink-soft);">${esc(d.calories || '')}</span></td>
          <td>${badge}</td>
          <td>
            <div class="row-actions">
              <button type="button" class="btn btn-outline btn-sm" data-act="edit" data-id="${esc(d.id)}">Sửa</button>
              <button type="button" class="btn btn-outline btn-sm" data-act="dup" data-id="${esc(d.id)}">Nhân bản</button>
              <a class="btn btn-outline btn-sm" href="./#mon=${encodeURIComponent(d.id)}" target="_blank" rel="noopener">Xem</a>
              <button type="button" class="btn btn-danger btn-sm" data-act="del" data-id="${esc(d.id)}">Xóa</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  ['adminSearch', 'adminRegion', 'adminCategory', 'adminStatus'].forEach(id => {
    document.getElementById(id).addEventListener('input', renderAll);
    document.getElementById(id).addEventListener('change', renderAll);
  });

  document.getElementById('dishTableBody').addEventListener('click', e => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const { act, id } = btn.dataset;
    const dish = getMergedDishes().find(d => d.id === id);
    if (!dish) return;
    if (act === 'edit') openEditor(dish);
    else if (act === 'dup') {
      const copy = JSON.parse(JSON.stringify(dish));
      delete copy._status;
      copy.id = dish.id + '-copy';
      copy.name = dish.name + ' (Bản sao)';
      openEditor(copy, true);
    } else if (act === 'del') {
      if (!confirm(`Xóa món "${dish.name}" khỏi danh sách?`)) return;
      const inAdded = overrides.added.findIndex(x => x.id === id);
      if (inAdded >= 0) overrides.added.splice(inAdded, 1);
      delete overrides.updated[id];
      if (BASE_MAP.has(id) && !overrides.deleted.includes(id)) overrides.deleted.push(id);
      writeJson(OVERRIDES_KEY, overrides);
      populateCategoryFilter();
      renderAll();
      toast(`Đã xóa "${dish.name}".`);
    }
  });

  // Editor Modal
  const editorModal = document.getElementById('editorModal');
  function switchTab(name) {
    document.querySelectorAll('.editor-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === name));
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('hidden', p.dataset.pane !== name));
  }
  document.getElementById('editorTabs').addEventListener('click', e => {
    const t = e.target.closest('.editor-tab');
    if (t) switchTab(t.dataset.tab);
  });

  function openEditor(dish = null, isNewCopy = false) {
    const isNew = !dish || isNewCopy;
    editingOriginalId = isNew ? null : dish.id;
    idTouched = !isNew;
    document.getElementById('editorTitle').textContent = isNew ? 'Thêm món ăn mới' : `Chỉnh sửa: ${dish.name}`;
    document.getElementById('fName').value = dish?.name || '';
    document.getElementById('fId').value = dish?.id || '';
    document.getElementById('fId').readOnly = !isNew;
    document.getElementById('fRegion').value = dish?.region || 'Nam';
    document.getElementById('fCategory').value = dish?.category || 'Món chính';
    document.getElementById('fOccasion').value = dish?.occasion || 'Hàng ngày';
    document.getElementById('fDifficulty').value = dish?.difficulty || 'Trung bình';
    document.getElementById('fTime').value = dish?.timeMinutes || 35;
    document.getElementById('fServings').value = dish?.servings || 4;
    document.getElementById('fCalories').value = dish?.calories || '400 kcal/phần';
    document.getElementById('fDesc').value = dish?.description || '';
    const imgVal = dish?.image || './public/images/hero-tet-feast.jpg';
    document.getElementById('fImage').value = imgVal;
    document.getElementById('fImagePreview').src = imgVal;
    document.getElementById('fPairWith').value = (dish?.pairWith || []).join(', ');

    draftIngredients = JSON.parse(JSON.stringify(dish?.ingredients || [
      { group: 'Nguyên liệu chính', item: '', amount: 500, unit: 'g' }
    ]));
    draftSteps = JSON.parse(JSON.stringify(dish?.steps || [
      { title: 'Sơ chế nguyên liệu', detail: '', timerSeconds: 600, tip: '' }
    ]));
    draftTips = JSON.parse(JSON.stringify(dish?.tips || ['']));

    renderIngList();
    renderStepList();
    renderTipList();
    switchTab('info');
    editorModal.classList.remove('hidden');
  }

  function closeEditor() {
    editorModal.classList.add('hidden');
  }

  document.getElementById('addDishBtn').addEventListener('click', () => openEditor(null));
  document.getElementById('closeEditorBtn').addEventListener('click', closeEditor);
  document.getElementById('cancelEditorBtn').addEventListener('click', closeEditor);

  document.getElementById('fName').addEventListener('input', e => {
    if (!editingOriginalId && !idTouched) {
      document.getElementById('fId').value = slugify(e.target.value);
    }
  });
  document.getElementById('fId').addEventListener('input', () => { idTouched = true; });
  document.getElementById('fImage').addEventListener('input', e => {
    document.getElementById('fImagePreview').src = e.target.value.trim() || './public/images/hero-tet-feast.jpg';
  });

  // Image compress to JPEG dataURL for quick preview/local storage
  document.getElementById('fImageFile').addEventListener('change', e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const maxW = 900;
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        document.getElementById('fImage').value = dataUrl;
        document.getElementById('fImagePreview').src = dataUrl;
        toast('Đã nén và gắn ảnh từ máy.');
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });

  // Ingredients dynamic editor
  function renderIngList() {
    const box = document.getElementById('ingList');
    box.innerHTML = draftIngredients.map((ing, i) => `
      <div class="list-row ing-row" data-i="${i}">
        <input class="input" data-k="group" placeholder="Nhóm" value="${esc(ing.group || '')}" />
        <input class="input" data-k="item" placeholder="Tên nguyên liệu" value="${esc(ing.item || '')}" />
        <input class="input" data-k="amount" type="number" step="any" placeholder="Số lượng" value="${esc(ing.amount ?? '')}" />
        <input class="input" data-k="unit" placeholder="Đơn vị" value="${esc(ing.unit || '')}" />
        <button type="button" class="btn btn-danger btn-sm" data-rm-ing="${i}">✕</button>
      </div>
    `).join('');
  }
  document.getElementById('addIngBtn').addEventListener('click', () => {
    draftIngredients.push({ group: 'Gia vị', item: '', amount: 1, unit: 'thìa canh' });
    renderIngList();
  });
  document.getElementById('ingList').addEventListener('input', e => {
    const row = e.target.closest('.ing-row');
    if (!row) return;
    const i = Number(row.dataset.i);
    const k = e.target.dataset.k;
    draftIngredients[i][k] = k === 'amount' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value;
  });
  document.getElementById('ingList').addEventListener('click', e => {
    const btn = e.target.closest('[data-rm-ing]');
    if (!btn) return;
    draftIngredients.splice(Number(btn.dataset.rmIng), 1);
    renderIngList();
  });

  // Steps dynamic editor (NO 4-step cap!)
  function renderStepList() {
    const box = document.getElementById('stepList');
    box.innerHTML = draftSteps.map((st, i) => `
      <div class="list-row" data-i="${i}">
        <div class="step-head">
          <span class="step-num">Bước ${i + 1}</span>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn btn-outline btn-sm" data-mv-step="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''}>↑</button>
            <button type="button" class="btn btn-outline btn-sm" data-mv-step="${i}" data-dir="1" ${i === draftSteps.length - 1 ? 'disabled' : ''}>↓</button>
            <button type="button" class="btn btn-danger btn-sm" data-rm-step="${i}">Xóa</button>
          </div>
        </div>
        <div class="step-meta">
          <input class="input" data-k="title" placeholder="Tiêu đề bước" value="${esc(st.title || '')}" />
          <input class="input" data-k="timerSeconds" type="number" min="0" placeholder="Hẹn giờ (giây)" value="${esc(st.timerSeconds ?? '')}" />
        </div>
        <textarea class="textarea" data-k="detail" rows="3" placeholder="Hướng dẫn chi tiết mức lửa, thời gian, dấu hiệu chín/đạt...">${esc(st.detail || '')}</textarea>
        <div class="char-count" data-cc="${i}">${(st.detail || '').length} ký tự (gợi ý 140–220 ký tự)</div>
        <input class="input" data-k="tip" style="margin-top:6px;" placeholder="Mẹo nhỏ cho bước này (tùy chọn)" value="${esc(st.tip || '')}" />
      </div>
    `).join('');
  }
  document.getElementById('addStepBtn').addEventListener('click', () => {
    draftSteps.push({ title: '', detail: '', timerSeconds: 300, tip: '' });
    renderStepList();
  });
  document.getElementById('stepList').addEventListener('input', e => {
    const row = e.target.closest('.list-row');
    if (!row) return;
    const i = Number(row.dataset.i);
    const k = e.target.dataset.k;
    draftSteps[i][k] = k === 'timerSeconds' ? (e.target.value === '' ? 0 : Number(e.target.value)) : e.target.value;
    if (k === 'detail') {
      const cc = row.querySelector(`[data-cc="${i}"]`);
      if (cc) cc.textContent = `${e.target.value.length} ký tự (gợi ý 140–220 ký tự)`;
    }
  });
  document.getElementById('stepList').addEventListener('click', e => {
    const rm = e.target.closest('[data-rm-step]');
    if (rm) {
      draftSteps.splice(Number(rm.dataset.rmStep), 1);
      renderStepList();
      return;
    }
    const mv = e.target.closest('[data-mv-step]');
    if (mv) {
      const idx = Number(mv.dataset.mvStep);
      const next = idx + Number(mv.dataset.dir);
      if (next >= 0 && next < draftSteps.length) {
        [draftSteps[idx], draftSteps[next]] = [draftSteps[next], draftSteps[idx]];
        renderStepList();
      }
    }
  });

  // Tips dynamic editor
  function renderTipList() {
    const box = document.getElementById('tipList');
    box.innerHTML = draftTips.map((t, i) => `
      <div class="list-row tip-row" data-i="${i}">
        <input class="input" data-k="tip" placeholder="Nhập mẹo nấu ăn..." value="${esc(t || '')}" />
        <button type="button" class="btn btn-danger btn-sm" data-rm-tip="${i}">✕</button>
      </div>
    `).join('');
  }
  document.getElementById('addTipBtn').addEventListener('click', () => {
    draftTips.push('');
    renderTipList();
  });
  document.getElementById('tipList').addEventListener('input', e => {
    const row = e.target.closest('.tip-row');
    if (row) draftTips[Number(row.dataset.i)] = e.target.value;
  });
  document.getElementById('tipList').addEventListener('click', e => {
    const btn = e.target.closest('[data-rm-tip]');
    if (btn) {
      draftTips.splice(Number(btn.dataset.rmTip), 1);
      renderTipList();
    }
  });

  // Save dish
  document.getElementById('saveDishBtn').addEventListener('click', () => {
    const name = document.getElementById('fName').value.trim();
    const id = slugify(document.getElementById('fId').value.trim() || name);
    const description = document.getElementById('fDesc').value.trim();

    if (!name || !id) {
      switchTab('info');
      toast('Vui lòng nhập Tên món và Mã URL (ID).');
      return;
    }
    if (!editingOriginalId) {
      const exists = getMergedDishes().some(d => d.id === id);
      if (exists) {
        switchTab('info');
        toast(`Mã "${id}" đã tồn tại. Hãy đổi mã khác.`);
        return;
      }
    }

    const ingredients = draftIngredients
      .filter(x => (x.item || '').trim())
      .map(x => ({
        group: (x.group || 'Nguyên liệu').trim(),
        item: x.item.trim(),
        amount: x.amount === '' ? '' : Number(x.amount),
        unit: (x.unit || '').trim()
      }));

    const steps = draftSteps
      .filter(x => (x.title || '').trim() || (x.detail || '').trim())
      .map(x => {
        const obj = {
          title: (x.title || 'Bước thực hiện').trim(),
          detail: (x.detail || '').trim()
        };
        if (Number(x.timerSeconds) > 0) obj.timerSeconds = Number(x.timerSeconds);
        if ((x.tip || '').trim()) obj.tip = x.tip.trim();
        return obj;
      });

    if (steps.length === 0) {
      switchTab('steps');
      toast('Hãy thêm ít nhất 1 bước nấu.');
      return;
    }

    const dishObj = {
      id,
      name,
      region: document.getElementById('fRegion').value,
      category: document.getElementById('fCategory').value,
      occasion: document.getElementById('fOccasion').value,
      timeMinutes: Math.max(1, Number(document.getElementById('fTime').value) || 30),
      servings: Math.max(1, Number(document.getElementById('fServings').value) || 4),
      difficulty: document.getElementById('fDifficulty').value,
      calories: (document.getElementById('fCalories').value || '400 kcal/phần').trim(),
      description,
      image: (document.getElementById('fImage').value || `./public/images/${id}.jpg`).trim(),
      ingredients,
      steps,
      tips: draftTips.map(t => (t || '').trim()).filter(Boolean),
      pairWith: document.getElementById('fPairWith').value.split(',').map(s => s.trim()).filter(Boolean)
    };

    if (editingOriginalId) {
      const idxAdded = overrides.added.findIndex(x => x.id === editingOriginalId);
      if (idxAdded >= 0) overrides.added[idxAdded] = dishObj;
      else overrides.updated[editingOriginalId] = dishObj;
    } else {
      overrides.deleted = overrides.deleted.filter(x => x !== id);
      overrides.added.unshift(dishObj);
    }

    writeJson(OVERRIDES_KEY, overrides);
    populateCategoryFilter();
    renderAll();
    closeEditor();
    toast(`Đã lưu "${name}" (${steps.length} bước).`);
  });

  // Publish / Backup Modal
  const publishModal = document.getElementById('publishModal');
  function openPublish() {
    const cfg = readJson(GH_CFG_KEY, {});
    if (cfg.repo) document.getElementById('ghRepo').value = cfg.repo;
    if (cfg.branch) document.getElementById('ghBranch').value = cfg.branch;
    if (cfg.token) document.getElementById('ghToken').value = cfg.token;
    document.getElementById('ghStatus').textContent = '';
    document.getElementById('passStatus').textContent = '';
    publishModal.classList.remove('hidden');
  }
  document.getElementById('openPublishBtn').addEventListener('click', openPublish);
  document.getElementById('bannerPublishBtn').addEventListener('click', openPublish);
  document.getElementById('closePublishBtn').addEventListener('click', () => publishModal.classList.add('hidden'));

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  document.getElementById('exportJsonBtn').addEventListener('click', () => {
    const data = getCleanExportData();
    downloadFile('recipes.json', JSON.stringify(data, null, 2) + '\n', 'application/json');
    toast(`Đã tải recipes.json (${data.dishes.length} món).`);
  });
  document.getElementById('exportJsBtn').addEventListener('click', () => {
    const data = getCleanExportData();
    downloadFile('recipes.js', 'window.TET_RECIPES_DATA = ' + JSON.stringify(data, null, 2) + ';\n', 'text/javascript');
    toast(`Đã tải recipes.js (${data.dishes.length} món).`);
  });

  document.getElementById('importJsonInput').addEventListener('change', e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const parsed = JSON.parse(ev.target.result);
        const list = Array.isArray(parsed) ? parsed : (parsed.dishes || []);
        if (!Array.isArray(list) || list.length === 0) throw new Error('Không thấy mảng dishes.');
        let imported = 0;
        for (const item of list) {
          if (!item.id || !item.name) continue;
          if (BASE_MAP.has(item.id)) overrides.updated[item.id] = item;
          else {
            const idx = overrides.added.findIndex(x => x.id === item.id);
            if (idx >= 0) overrides.added[idx] = item;
            else overrides.added.push(item);
          }
          imported++;
        }
        writeJson(OVERRIDES_KEY, overrides);
        populateCategoryFilter();
        renderAll();
        toast(`Đã nhập ${imported} món từ file JSON.`);
      } catch (err) {
        toast('File JSON không hợp lệ: ' + err.message);
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  });

  // Publish directly to GitHub via Contents API
  function b64EncodeUnicode(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(bin);
  }

  async function ghPutFile(repo, branch, path, content, message, token) {
    const api = `https://api.github.com/repos/${repo}/contents/${path}`;
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github+json',
      'Content-Type': 'application/json'
    };
    const getRes = await fetch(`${api}?ref=${encodeURIComponent(branch)}`, { headers });
    let sha;
    if (getRes.ok) {
      const info = await getRes.json();
      sha = info.sha;
    } else if (getRes.status !== 404) {
      throw new Error(`Không đọc được ${path} (HTTP ${getRes.status})`);
    }
    const putRes = await fetch(api, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        message,
        content: b64EncodeUnicode(content),
        branch,
        ...(sha ? { sha } : {})
      })
    });
    if (!putRes.ok) {
      const err = await putRes.json().catch(() => ({}));
      throw new Error(err.message || `Lỗi ghi ${path} (HTTP ${putRes.status})`);
    }
    return putRes.json();
  }

  document.getElementById('publishGhBtn').addEventListener('click', async () => {
    const repo = document.getElementById('ghRepo').value.trim();
    const branch = document.getElementById('ghBranch').value.trim() || 'main';
    const token = document.getElementById('ghToken').value.trim();
    const message = document.getElementById('ghCommitMsg').value.trim() || 'chore(admin): update dishes';
    const st = document.getElementById('ghStatus');
    st.classList.remove('err');

    if (!repo || !token) {
      st.classList.add('err');
      st.textContent = 'Vui lòng nhập đầy đủ Repo GitHub và Token (PAT).';
      return;
    }
    writeJson(GH_CFG_KEY, { repo, branch, token });

    try {
      const data = getCleanExportData();
      const jsonStr = JSON.stringify(data, null, 2) + '\n';
      const jsStr = 'window.TET_RECIPES_DATA = ' + jsonStr.trimEnd() + ';\n';
      st.textContent = 'Đang gửi src/data/recipes.json lên GitHub...';
      await ghPutFile(repo, branch, 'src/data/recipes.json', jsonStr, message, token);
      st.textContent = 'Đang gửi src/data/recipes.js lên GitHub...';
      await ghPutFile(repo, branch, 'src/data/recipes.js', jsStr, message, token);
      st.textContent = `✓ Đã đăng thành công ${data.dishes.length} món lên ${repo}@${branch}! Vercel sẽ tự động build bản mới sau ~15–30 giây.`;
      toast('Xuất bản GitHub thành công!');
    } catch (err) {
      st.classList.add('err');
      st.textContent = 'Lỗi xuất bản: ' + err.message;
    }
  });

  // Change password
  document.getElementById('changePassBtn').addEventListener('click', async () => {
    const val = document.getElementById('newPassInput').value;
    const st = document.getElementById('passStatus');
    st.classList.remove('err');
    if (val.length < 6) {
      st.classList.add('err');
      st.textContent = 'Mật khẩu phải có ít nhất 6 ký tự.';
      return;
    }
    localStorage.setItem(PASS_KEY, await sha256(val));
    document.getElementById('newPassInput').value = '';
    st.textContent = '✓ Đã cập nhật mật khẩu quản trị!';
  });

  // Reset local overrides
  document.getElementById('resetLocalBtn').addEventListener('click', () => {
    if (!confirm('Xóa toàn bộ thay đổi cục bộ và quay về dữ liệu gốc?')) return;
    overrides = { added: [], updated: {}, deleted: [] };
    localStorage.removeItem(OVERRIDES_KEY);
    populateCategoryFilter();
    renderAll();
    publishModal.classList.add('hidden');
    toast('Đã đặt lại về dữ liệu gốc.');
  });

  initAuth();
})();
