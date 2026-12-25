/* Bếp Việt — Supabase Admin Studio Logic */
(function () {
  'use strict';

  const SB = window.BepVietSupabase;
  const client = SB && SB.client;
  const BASE_DATA = window.TET_RECIPES_DATA || { dishes: [], feasts: [] };
  const BASE_DISHES = BASE_DATA.dishes || [];

  let currentUser = null;
  let dishes = [];
  let editingOriginalId = null;
  let draftIngredients = [];
  let draftSteps = [];
  let draftTips = [];
  let idTouched = false;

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

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  const lockScreen = document.getElementById('lockScreen');
  const adminApp = document.getElementById('adminApp');

  async function checkIsAdmin(user) {
    if (!client || !user) return false;
    const { data, error } = await client
      .from('admin_users')
      .select('user_id')
      .eq('user_id', user.id)
      .maybeSingle();
    return !error && Boolean(data);
  }

  async function enterApp(user) {
    const ok = await checkIsAdmin(user);
    if (!ok) {
      await client.auth.signOut();
      document.getElementById('lockError').textContent =
        `Tài khoản ${user.email} chưa được cấp quyền Admin trong bảng admin_users.`;
      return;
    }
    currentUser = user;
    document.getElementById('currentAdminEmail').textContent = user.email || user.id;
    document.getElementById('lockError').textContent = '';
    lockScreen.classList.add('hidden');
    adminApp.classList.remove('hidden');
    await loadCloudDishes();
  }

  async function initAuth() {
    if (!client) {
      document.getElementById('lockError').textContent = 'Không tải được thư viện Supabase JS. Kiểm tra kết nối mạng.';
      return;
    }
    const { data } = await client.auth.getSession();
    if (data && data.session && data.session.user) {
      await enterApp(data.session.user);
    }
  }

  document.getElementById('lockForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (!client) return;
    const email = document.getElementById('emailInput').value.trim();
    const password = document.getElementById('passInput').value;
    const btn = document.getElementById('loginSubmitBtn');
    const errEl = document.getElementById('lockError');
    errEl.textContent = '';
    btn.disabled = true;
    btn.textContent = 'Đang xác thực...';
    try {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) {
        errEl.textContent = 'Đăng nhập thất bại: ' + error.message;
        return;
      }
      await enterApp(data.user);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Đăng nhập quản trị';
    }
  });

  document.getElementById('logoutBtn').addEventListener('click', async () => {
    if (client) await client.auth.signOut();
    currentUser = null;
    adminApp.classList.add('hidden');
    lockScreen.classList.remove('hidden');
    document.getElementById('passInput').value = '';
  });

  async function loadCloudDishes() {
    const { data, error } = await client
      .from('dishes')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (error) {
      toast('Lỗi tải dữ liệu Supabase: ' + error.message);
      return;
    }
    dishes = (data || []).map(SB.rowToDish);
    const banner = document.getElementById('syncBanner');
    if (dishes.length === 0) {
      banner.classList.remove('hidden');
      document.getElementById('syncBannerText').textContent =
        `Bảng public.dishes hiện đang trống. Bấm nút bên cạnh để đẩy toàn bộ ${BASE_DISHES.length} món gốc lên Supabase!`;
    } else {
      banner.classList.add('hidden');
    }
    populateCategoryFilter();
    renderAll();
  }

  function populateCategoryFilter() {
    const sel = document.getElementById('adminCategory');
    const prev = sel.value;
    const cats = [...new Set(dishes.map(d => d.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
    sel.innerHTML = '<option value="all">Tất cả danh mục</option>' +
      cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    if (cats.includes(prev)) sel.value = prev;
  }

  function renderAll() {
    const totalSteps = dishes.reduce((sum, d) => sum + ((d.steps || []).length), 0);
    const totalViews = dishes.reduce((sum, d) => sum + (Number(d.views) || 0), 0);
    const cats = new Set(dishes.map(d => d.category));

    document.getElementById('statTotalDishes').textContent = dishes.length;
    document.getElementById('statTotalSteps').textContent = totalSteps.toLocaleString('vi-VN');
    document.getElementById('statTotalViews').textContent = totalViews.toLocaleString('vi-VN');
    document.getElementById('statTotalCats').textContent = cats.size;

    const q = normalizeVi(document.getElementById('adminSearch').value);
    const reg = document.getElementById('adminRegion').value;
    const cat = document.getElementById('adminCategory').value;
    const pub = document.getElementById('adminPubFilter').value;

    const filtered = dishes.filter(d => {
      if (reg !== 'all' && d.region !== reg) return false;
      if (cat !== 'all' && d.category !== cat) return false;
      if (pub === 'published' && d.isPublished === false) return false;
      if (pub === 'draft' && d.isPublished !== false) return false;
      if (q) {
        const hay = normalizeVi([
          d.name, d.id, d.category, d.region,
          ...(d.ingredients || []).map(i => i.item)
        ].join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    document.getElementById('adminResultsCount').textContent = `Hiển thị ${filtered.length} / ${dishes.length} món ăn (trực tiếp từ Supabase)`;

    const tbody = document.getElementById('dishTableBody');
    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:32px; color:var(--ink-soft);">Không tìm thấy món phù hợp.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(d => {
      const badge = d.isPublished !== false
        ? '<span class="tag tag-new">Công khai</span>'
        : '<span class="tag tag-edited">Bản nháp</span>';
      const img = d.image || `./public/images/${d.id}.jpg`;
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
          <td>${esc(d.timeMinutes || 0)} phút · <strong>${(d.steps || []).length} bước</strong><br /><span style="font-size:12px; color:var(--ink-soft);">${esc(d.calories || '')}</span></td>
          <td><strong>${(Number(d.views) || 0).toLocaleString('vi-VN')}</strong></td>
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

  ['adminSearch', 'adminRegion', 'adminCategory', 'adminPubFilter'].forEach(id => {
    document.getElementById(id).addEventListener('input', renderAll);
    document.getElementById(id).addEventListener('change', renderAll);
  });

  document.getElementById('dishTableBody').addEventListener('click', async e => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const { act, id } = btn.dataset;
    const dish = dishes.find(d => d.id === id);
    if (!dish) return;
    if (act === 'edit') openEditor(dish);
    else if (act === 'dup') {
      const copy = JSON.parse(JSON.stringify(dish));
      copy.id = dish.id + '-copy';
      copy.name = dish.name + ' (Bản sao)';
      copy.views = 0;
      openEditor(copy, true);
    } else if (act === 'del') {
      if (!confirm(`Xóa vĩnh viễn món "${dish.name}" trên Supabase?`)) return;
      const { error } = await client.from('dishes').delete().eq('id', id);
      if (error) {
        toast('Lỗi xóa: ' + error.message);
        return;
      }
      toast(`Đã xóa "${dish.name}" trên Supabase.`);
      await loadCloudDishes();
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
    document.getElementById('fPublished').value = dish?.isPublished === false ? 'false' : 'true';
    document.getElementById('fDesc').value = dish?.description || '';
    const imgVal = dish?.image || './public/images/hero-tet-feast.jpg';
    document.getElementById('fImage').value = imgVal;
    document.getElementById('fImagePreview').src = imgVal;
    document.getElementById('fPairWith').value = (dish?.pairWith || []).join(', ');
    document.getElementById('uploadImgStatus').textContent = 'Ảnh tự động nén tối ưu (JPEG ≤ 1200px) và lưu tại bucket dish-images.';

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

  // Upload compressed JPEG directly to Supabase Storage bucket `dish-images`
  document.getElementById('fImageFile').addEventListener('change', e => {
    const file = e.target.files?.[0];
    if (!file || !client) return;
    const statusEl = document.getElementById('uploadImgStatus');
    statusEl.textContent = 'Đang nén và tải ảnh lên Supabase Storage...';
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1200;
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(async blob => {
          if (!blob) {
            statusEl.textContent = 'Không thể nén ảnh.';
            return;
          }
          const slug = slugify(document.getElementById('fId').value || document.getElementById('fName').value || 'dish');
          const filePath = `${slug}-${Date.now()}.jpg`;
          const { error } = await client.storage
            .from(SB.bucket)
            .upload(filePath, blob, { contentType: 'image/jpeg', upsert: true });
          if (error) {
            statusEl.textContent = 'Lỗi tải ảnh: ' + error.message;
            toast('Lỗi upload ảnh: ' + error.message);
            return;
          }
          const { data: pub } = client.storage.from(SB.bucket).getPublicUrl(filePath);
          document.getElementById('fImage').value = pub.publicUrl;
          document.getElementById('fImagePreview').src = pub.publicUrl;
          statusEl.textContent = '✓ Đã tải ảnh lên Supabase Storage CDN!';
          toast('Upload ảnh thành công!');
        }, 'image/jpeg', 0.86);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  });

  function renderIngList() {
    document.getElementById('ingList').innerHTML = draftIngredients.map((ing, i) => `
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

  function renderStepList() {
    document.getElementById('stepList').innerHTML = draftSteps.map((st, i) => `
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
    if (rm) { draftSteps.splice(Number(rm.dataset.rmStep), 1); renderStepList(); return; }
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

  function renderTipList() {
    document.getElementById('tipList').innerHTML = draftTips.map((t, i) => `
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
    if (btn) { draftTips.splice(Number(btn.dataset.rmTip), 1); renderTipList(); }
  });

  // Save directly to Supabase
  document.getElementById('saveDishBtn').addEventListener('click', async () => {
    const name = document.getElementById('fName').value.trim();
    const id = slugify(document.getElementById('fId').value.trim() || name);
    const description = document.getElementById('fDesc').value.trim();
    if (!name || !id) {
      switchTab('info');
      toast('Vui lòng nhập Tên món và Mã URL (ID).');
      return;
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
        const obj = { title: (x.title || 'Bước thực hiện').trim(), detail: (x.detail || '').trim() };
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
      pairWith: document.getElementById('fPairWith').value.split(',').map(s => s.trim()).filter(Boolean),
      isPublished: document.getElementById('fPublished').value === 'true'
    };

    const btn = document.getElementById('saveDishBtn');
    btn.disabled = true;
    btn.textContent = 'Đang lưu...';
    try {
      const sortOrder = editingOriginalId ? undefined : 1;
      const row = SB.dishToRow(dishObj, sortOrder);
      const { error } = editingOriginalId
        ? await client.from('dishes').update(row).eq('id', editingOriginalId)
        : await client.from('dishes').upsert(row, { onConflict: 'id' });
      if (error) {
        toast('Lỗi lưu Supabase: ' + error.message);
        return;
      }
      closeEditor();
      await loadCloudDishes();
      toast(`✓ Đã lưu live "${name}" (${steps.length} bước) lên Supabase!`);
    } finally {
      btn.disabled = false;
      btn.textContent = '☁️ Lưu lên Supabase';
    }
  });

  // Seed 159 original dishes to Supabase
  async function seedBaseDishes(statusEl) {
    if (!BASE_DISHES.length) return;
    if (statusEl) {
      statusEl.classList.remove('err');
      statusEl.textContent = `Đang đẩy ${BASE_DISHES.length} món lên Supabase...`;
    }
    try {
      const chunkSize = 40;
      for (let i = 0; i < BASE_DISHES.length; i += chunkSize) {
        const rows = BASE_DISHES.slice(i, i + chunkSize).map((d, idx) => SB.dishToRow(d, i + idx + 1));
        const { error } = await client.from('dishes').upsert(rows, { onConflict: 'id' });
        if (error) throw error;
        if (statusEl) statusEl.textContent = `Đã đồng bộ ${Math.min(i + chunkSize, BASE_DISHES.length)} / ${BASE_DISHES.length} món...`;
      }
      if (statusEl) statusEl.textContent = `✓ Đã đồng bộ hoàn tất ${BASE_DISHES.length} món lên Supabase!`;
      toast(`Đồng bộ xong ${BASE_DISHES.length} món!`);
      await loadCloudDishes();
    } catch (err) {
      if (statusEl) {
        statusEl.classList.add('err');
        statusEl.textContent = 'Lỗi đồng bộ: ' + err.message;
      }
      toast('Lỗi đồng bộ: ' + err.message);
    }
  }

  const publishModal = document.getElementById('publishModal');
  document.getElementById('openPublishBtn').addEventListener('click', () => {
    document.getElementById('seedStatus').textContent = '';
    publishModal.classList.remove('hidden');
  });
  document.getElementById('closePublishBtn').addEventListener('click', () => publishModal.classList.add('hidden'));
  document.getElementById('seedSupabaseBtn').addEventListener('click', () => seedBaseDishes(document.getElementById('seedStatus')));
  document.getElementById('bannerSeedBtn').addEventListener('click', () => {
    publishModal.classList.remove('hidden');
    seedBaseDishes(document.getElementById('seedStatus'));
  });
  document.getElementById('refreshCloudBtn').addEventListener('click', async () => {
    await loadCloudDishes();
    toast('Đã tải lại dữ liệu mới nhất từ Supabase.');
  });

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

  function exportObj() {
    const clean = dishes.map(({ isPublished, views, sortOrder, ...rest }) => rest);
    return { dishes: clean, feasts: BASE_DATA.feasts || [] };
  }
  document.getElementById('exportJsonBtn').addEventListener('click', () => {
    const data = exportObj();
    downloadFile('recipes.json', JSON.stringify(data, null, 2) + '\n', 'application/json');
    toast(`Đã tải recipes.json (${data.dishes.length} món).`);
  });
  document.getElementById('exportJsBtn').addEventListener('click', () => {
    const data = exportObj();
    downloadFile('recipes.js', 'window.TET_RECIPES_DATA = ' + JSON.stringify(data, null, 2) + ';\n', 'text/javascript');
    toast(`Đã tải recipes.js (${data.dishes.length} món).`);
  });

  initAuth();
})();
