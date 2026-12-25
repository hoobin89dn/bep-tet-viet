/* Bếp Việt — Main Interactive App */
(function () {
  'use strict';

  const DATA = window.TET_RECIPES_DATA || { dishes: [], feasts: [] };
  const U = window.CookUtils;
  function loadMergedDishes(baseList) {
    try {
      const raw = localStorage.getItem('btv_admin_overrides_v1');
      if (!raw) return baseList;
      const o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return baseList;
      const delSet = new Set(Array.isArray(o.deleted) ? o.deleted : []);
      const updated = o.updated && typeof o.updated === 'object' ? o.updated : {};
      const added = Array.isArray(o.added) ? o.added : [];
      const merged = [];
      for (const d of baseList) {
        if (delSet.has(d.id)) continue;
        merged.push(updated[d.id] ? updated[d.id] : d);
      }
      for (const a of added) {
        if (a && a.id && !delSet.has(a.id)) merged.unshift(a);
      }
      return merged;
    } catch (e) {
      return baseList;
    }
  }
  let DISHES = loadMergedDishes(DATA.dishes || []);
  const TET_FEASTS = DATA.feasts || [];
  const PAGE_SIZE = 12;

  const DAILY_COMBOS = [
    {
      region: 'Cơm nhà 30–40 phút',
      title: 'Cơm Chiều Nhanh Gọn',
      subtitle: 'Bộ 3 món dễ nấu, đủ đạm – rau – canh cho bữa tối trong tuần',
      dishIds: ['thit-ram-man-ngot', 'canh-bi-do-thit-bam', 'rau-muong-xao-toi'],
      timelineNote: 'Ướp thịt ram trước 15 phút, song song nấu canh bí đỏ và xào rau muống ở lửa lớn.'
    },
    {
      region: 'Miền Tây & Đậm Đà',
      title: 'Mâm Cơm Miền Tây',
      subtitle: 'Cá kho tộ mặn ngọt ăn cùng canh chua cá lóc thanh mát và rau giòn',
      dishIds: ['ca-kho-to', 'canh-chua-ca-loc', 'muop-dang-xao-trung'],
      timelineNote: 'Kho cá tộ lửa nhỏ 40 phút, trong lúc đó sơ chế và nấu canh chua cá lóc cho nóng.'
    },
    {
      region: 'Cuối Tuần Sum Vầy',
      title: 'Bữa Tiệc Cuối Tuần',
      subtitle: 'Bún chả Hà Nội, gỏi ngó sen giòn mát và chè hạt sen thanh tao',
      dishIds: ['bun-cha', 'goi-ngo-sen', 'che-hat-sen-long-nhan'],
      timelineNote: 'Nấu chè hạt sen trước để lạnh, trộn gỏi ngó sen trước bữa ăn 10 phút, nướng chả sau cùng.'
    }
  ];

  const PANTRY_ITEMS = [
    'Thịt ba chỉ', 'Thịt gà', 'Thịt bò', 'Tôm', 'Trứng',
    'Cá', 'Đậu phụ', 'Cà chua', 'Hành lá', 'Mộc nhĩ',
    'Sả', 'Bún', 'Gạo nếp', 'Nước cốt dừa'
  ];

  function resolveImage(dish) {
    if (dish.image) return dish.image;
    return './public/images/' + dish.id + '.jpg';
  }

  const STORAGE_KEYS = {
    saved: 'btv_saved_dishes',
    shopping: 'btv_shopping_list',
    progress: 'btv_cooking_progress'
  };

  function readStore(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }
  function writeStore(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  const state = {
    region: 'all',
    occasion: 'all',
    category: 'all',
    sort: 'default',
    query: '',
    pantry: [],
    feastTab: 'daily',
    visibleCount: PAGE_SIZE,
    saved: readStore(STORAGE_KEYS.saved, []),
    shopping: readStore(STORAGE_KEYS.shopping, []),
    progress: readStore(STORAGE_KEYS.progress, {}),
    activeDishId: null,
    targetServings: 4,
    cookMode: {
      active: false,
      dishId: null,
      stepIdx: 0,
      wakeLock: null
    },
    timer: {
      intervalId: null,
      remaining: 0,
      label: '',
      running: false
    }
  };

  const els = {
    heroDishCount: document.getElementById('heroDishCount'),
    recipeGrid: document.getElementById('recipeGrid'),
    feastGrid: document.getElementById('feastGrid'),
    feastTabs: document.getElementById('feastTabs'),
    pantryChips: document.getElementById('pantryChips'),
    clearPantryBtn: document.getElementById('clearPantryBtn'),
    resultsMeta: document.getElementById('resultsMeta'),
    loadMoreWrap: document.getElementById('loadMoreWrap'),
    loadMoreBtn: document.getElementById('loadMoreBtn'),
    searchInput: document.getElementById('searchInput'),
    regionFilters: document.getElementById('regionFilters'),
    occasionFilter: document.getElementById('occasionFilter'),
    categoryFilter: document.getElementById('categoryFilter'),
    sortFilter: document.getElementById('sortFilter'),
    savedCount: document.getElementById('savedCount'),
    shoppingCount: document.getElementById('shoppingCount'),
    openSavedBtn: document.getElementById('openSavedBtn'),
    openShoppingBtn: document.getElementById('openShoppingBtn'),
    recipeModal: document.getElementById('recipeModal'),
    modalBody: document.getElementById('modalBody'),
    closeModalBtn: document.getElementById('closeModalBtn'),
    drawerBackdrop: document.getElementById('drawerBackdrop'),
    drawerTitle: document.getElementById('drawerTitle'),
    drawerBody: document.getElementById('drawerBody'),
    closeDrawerBtn: document.getElementById('closeDrawerBtn'),
    floatingTimer: document.getElementById('floatingTimer'),
    ftLabel: document.getElementById('ftLabel'),
    ftTime: document.getElementById('ftTime'),
    ftToggleBtn: document.getElementById('ftToggleBtn'),
    ftCloseBtn: document.getElementById('ftCloseBtn'),
    cookOverlay: document.getElementById('cookOverlay'),
    cookDishName: document.getElementById('cookDishName'),
    cookWakeBadge: document.getElementById('cookWakeBadge'),
    cookExitBtn: document.getElementById('cookExitBtn'),
    cookProgressFill: document.getElementById('cookProgressFill'),
    cookStage: document.getElementById('cookStage'),
    cookPrevBtn: document.getElementById('cookPrevBtn'),
    cookNextBtn: document.getElementById('cookNextBtn'),
    cookCounter: document.getElementById('cookCounter'),
    toast: document.getElementById('toast')
  };

  let toastTimeout = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove('hidden');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => els.toast.classList.add('hidden'), 2600);
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  function diffClass(diff) {
    if (diff === 'Dễ') return 'diff-de';
    if (diff === 'Khó') return 'diff-kho';
    return 'diff-tb';
  }
  function diffRank(diff) {
    if (diff === 'Dễ') return 1;
    if (diff === 'Trung bình') return 2;
    return 3;
  }

  function normalizeVi(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'd');
  }

  function countPantryMatches(dish) {
    if (!state.pantry.length) return 0;
    const ingText = normalizeVi((dish.ingredients || []).map(i => i.item).join(' '));
    return state.pantry.reduce((sum, p) => sum + (ingText.includes(normalizeVi(p)) ? 1 : 0), 0);
  }

  function getFilteredDishes() {
    const q = normalizeVi(state.query.trim());
    let list = DISHES.filter(d => {
      if (state.region !== 'all' && d.region !== state.region) return false;
      if (state.occasion !== 'all' && (d.occasion || 'Món Tết') !== state.occasion) return false;
      if (state.category !== 'all' && d.category !== state.category) return false;
      if (q) {
        const hay = normalizeVi([
          d.name, d.shortDesc, d.region, d.category, d.occasion || 'Món Tết',
          ...(d.ingredients || []).map(i => i.item)
        ].join(' '));
        if (!hay.includes(q)) return false;
      }
      if (state.pantry.length && countPantryMatches(d) === 0) return false;
      return true;
    });

    if (state.pantry.length) {
      list = [...list].sort((a, b) => countPantryMatches(b) - countPantryMatches(a));
    } else if (state.sort === 'time-asc') {
      list = [...list].sort((a, b) => (a.prepMinutes + a.cookMinutes) - (b.prepMinutes + b.cookMinutes));
    } else if (state.sort === 'difficulty') {
      list = [...list].sort((a, b) => diffRank(a.difficulty) - diffRank(b.difficulty));
    }
    return list;
  }

  function updateCounts() {
    if (els.heroDishCount) els.heroDishCount.textContent = String(DISHES.length);
    els.savedCount.textContent = String(state.saved.length);
    const unchecked = state.shopping.filter(i => !i.checked).length;
    els.shoppingCount.textContent = String(unchecked);
  }

  function renderPantry() {
    els.pantryChips.innerHTML = PANTRY_ITEMS.map(item => {
      const active = state.pantry.includes(item);
      return `<button type="button" class="pantry-chip ${active ? 'active' : ''}" data-pantry="${escapeHtml(item)}">${escapeHtml(item)}</button>`;
    }).join('');
    els.clearPantryBtn.classList.toggle('hidden', state.pantry.length === 0);

    els.pantryChips.querySelectorAll('[data-pantry]').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.pantry;
        if (state.pantry.includes(val)) {
          state.pantry = state.pantry.filter(x => x !== val);
        } else {
          state.pantry.push(val);
        }
        state.visibleCount = PAGE_SIZE;
        renderPantry();
        renderRecipes();
      });
    });
  }

  function toggleSave(dishId, e) {
    if (e) e.stopPropagation();
    const idx = state.saved.indexOf(dishId);
    if (idx === -1) {
      state.saved.push(dishId);
      showToast('Đã lưu vào mục Yêu thích');
    } else {
      state.saved.splice(idx, 1);
      showToast('Đã bỏ khỏi mục Yêu thích');
    }
    writeStore(STORAGE_KEYS.saved, state.saved);
    updateCounts();
    renderRecipes();
  }

  function renderRecipes() {
    const fullList = getFilteredDishes();
    const visible = fullList.slice(0, state.visibleCount);
    const pantryNote = state.pantry.length ? ` • lọc theo ${state.pantry.length} nguyên liệu tủ lạnh` : '';
    els.resultsMeta.textContent = `Đang hiển thị ${visible.length} / ${fullList.length} món (tổng ${DISHES.length} công thức)${pantryNote}`;

    if (!fullList.length) {
      els.recipeGrid.innerHTML = `
        <div class="empty-state">
          <p><strong>Không tìm thấy món ăn phù hợp.</strong></p>
          <p>Hãy thử bớt nguyên liệu tủ lạnh hoặc chuyển bộ lọc về "Tất cả miền".</p>
        </div>
      `;
      els.loadMoreWrap.classList.add('hidden');
      return;
    }

    els.recipeGrid.innerHTML = visible.map(d => {
      const saved = state.saved.includes(d.id);
      const totalMin = (d.prepMinutes || 0) + (d.cookMinutes || 0);
      const occ = d.occasion || 'Món Tết';
      const matches = countPantryMatches(d);
      const matchHtml = matches > 0
        ? `<span class="match-badge">✓ Khớp ${matches}/${state.pantry.length} nguyên liệu</span>`
        : '';
      return `
        <article class="recipe-card" data-dish-id="${escapeHtml(d.id)}">
          <div class="card-media">
            <img src="${escapeHtml(resolveImage(d))}" alt="${escapeHtml(d.name)}" width="1200" height="900" loading="lazy" />
            <div class="card-badges">
              <span class="tag tag-region">${escapeHtml(d.region)}</span>
              <span class="tag tag-cat">${escapeHtml(d.category)}</span>
              ${occ === 'Món Tết' ? `<span class="tag tag-occ">Tết</span>` : ''}
            </div>
            <button class="save-icon-btn ${saved ? 'saved' : ''}" data-save-id="${escapeHtml(d.id)}" type="button" aria-label="${saved ? 'Bỏ lưu' : 'Lưu món'} ${escapeHtml(d.name)}">
              ${saved ? '♥' : '♡'}
            </button>
          </div>
          <div class="card-body">
            ${matchHtml}
            <h3 class="card-title"><a href="./mon/${escapeHtml(d.id)}" data-seo-link="1">${escapeHtml(d.name)}</a></h3>
            <p class="card-desc">${escapeHtml(d.shortDesc)}</p>
            <div class="card-meta">
              <span>⏱ ${U.formatDuration(totalMin)}</span>
              <span>🍽 ${d.baseServings} phần</span>
              <span class="diff-badge ${diffClass(d.difficulty)}">${escapeHtml(d.difficulty)}</span>
            </div>
          </div>
        </article>
      `;
    }).join('');

    const remaining = fullList.length - visible.length;
    if (remaining > 0) {
      els.loadMoreBtn.textContent = `Xem thêm ${Math.min(remaining, PAGE_SIZE)} món (còn ${remaining})`;
      els.loadMoreWrap.classList.remove('hidden');
    } else {
      els.loadMoreWrap.classList.add('hidden');
    }

    els.recipeGrid.querySelectorAll('.recipe-card').forEach(card => {
      card.addEventListener('click', e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        const link = e.target.closest('a[data-seo-link]');
        if (link) e.preventDefault();
        openRecipeModal(card.dataset.dishId);
      });
    });
    els.recipeGrid.querySelectorAll('[data-save-id]').forEach(btn => {
      btn.addEventListener('click', e => toggleSave(btn.dataset.saveId, e));
    });
  }

  function renderFeasts() {
    const activeList = state.feastTab === 'daily' ? DAILY_COMBOS : TET_FEASTS;
    els.feastGrid.innerHTML = activeList.map((f, idx) => {
      const dishesHtml = (f.dishIds || []).map(id => {
        const d = DISHES.find(x => x.id === id);
        if (!d) return '';
        return `
          <div class="feast-dish-item" data-open-dish="${escapeHtml(d.id)}">
            <img src="${escapeHtml(resolveImage(d))}" alt="${escapeHtml(d.name)}" width="1200" height="900" loading="lazy" />
            <span>${escapeHtml(d.name)}</span>
          </div>
        `;
      }).join('');

      return `
        <article class="feast-card">
          <span class="feast-region">${escapeHtml(f.region)}</span>
          <h3>${escapeHtml(f.title)}</h3>
          <p class="feast-sub">${escapeHtml(f.subtitle)}</p>
          <div class="feast-dishes">${dishesHtml}</div>
          <p class="feast-timeline"><strong>Gợi ý chuẩn bị:</strong> ${escapeHtml(f.timelineNote)}</p>
          <button class="btn btn-secondary" data-add-feast="${idx}" type="button">
            + Thêm cả mâm vào giỏ đi chợ
          </button>
        </article>
      `;
    }).join('');

    els.feastGrid.querySelectorAll('[data-open-dish]').forEach(el => {
      el.addEventListener('click', () => openRecipeModal(el.dataset.openDish));
    });
    els.feastGrid.querySelectorAll('[data-add-feast]').forEach(btn => {
      btn.addEventListener('click', () => {
        const feast = activeList[Number(btn.dataset.addFeast)];
        if (feast) addDishesToShopping(feast.dishIds, state.feastTab === 'daily' ? 4 : 6, feast.title);
      });
    });
  }

  function addDishesToShopping(dishIds, servings, label) {
    const items = U.aggregateIngredients(DISHES, dishIds, servings);
    let added = 0;
    const map = new Map(state.shopping.map(i => [i.key, i]));

    items.forEach(it => {
      const key = `${it.item.toLowerCase()}|${it.unit.toLowerCase()}`;
      if (map.has(key)) {
        const existing = map.get(key);
        if (it.amount !== null) {
          existing.amount = existing.amount === null ? it.amount : existing.amount + it.amount;
        }
        existing.checked = false;
      } else {
        map.set(key, {
          key,
          item: it.item,
          amount: it.amount,
          unit: it.unit,
          group: it.group,
          note: it.note || '',
          checked: false
        });
        added++;
      }
    });

    state.shopping = Array.from(map.values());
    writeStore(STORAGE_KEYS.shopping, state.shopping);
    updateCounts();
    showToast(`Đã thêm nguyên liệu từ "${label}" (${added} mục mới)`);
  }

  function getDishProgress(dishId) {
    if (!state.progress[dishId]) state.progress[dishId] = { ing: [], steps: [] };
    return state.progress[dishId];
  }

  function openRecipeModal(dishId, updateHash = true) {
    const dish = DISHES.find(d => d.id === dishId);
    if (!dish) return;
    state.activeDishId = dishId;
    state.targetServings = dish.baseServings || 4;
    if (updateHash && window.location.hash !== `#mon=${dishId}`) {
      history.replaceState(null, '', `#mon=${dishId}`);
    }
    renderModalContent(dish);
    els.recipeModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    // Increment view counter in Supabase (fire-and-forget)
    const sb = window.BepVietSupabase;
    if (sb && sb.client) {
      sb.client.rpc('increment_dish_views', { p_dish_id: dishId }).catch(() => {});
    }
  }

  function closeRecipeModal() {
    els.recipeModal.classList.add('hidden');
    document.body.style.overflow = '';
    state.activeDishId = null;
    if (window.location.hash.startsWith('#mon=')) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }

  function shareDishLink(dish) {
    const url = `${window.location.origin}${window.location.pathname}#mon=${dish.id}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => {
        showToast(`Đã sao chép link: ${dish.name}`);
      }).catch(() => showToast(`Link: ${url}`));
    } else {
      showToast(`Link: ${url}`);
    }
  }

  function renderModalContent(dish) {
    const prog = getDishProgress(dish.id);
    const totalSteps = (dish.steps || []).length;
    const doneSteps = prog.steps.length;
    const pct = totalSteps ? Math.round((doneSteps / totalSteps) * 100) : 0;
    const occ = dish.occasion || 'Món Tết';

    const groups = new Map();
    (dish.ingredients || []).forEach((ing, idx) => {
      const g = ing.group || 'Nguyên liệu';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push({ ...ing, idx });
    });

    const ingHtml = Array.from(groups.entries()).map(([gName, items]) => `
      <div class="ing-group-title">${escapeHtml(gName)}</div>
      <ul class="ing-list">
        ${items.map(ing => {
          const checked = prog.ing.includes(ing.idx);
          const scaled = U.scaleAmount(ing.amount, dish.baseServings, state.targetServings);
          const amtText = scaled !== null ? `${U.formatAmount(scaled)} ${ing.unit}` : ing.unit;
          return `
            <li class="${checked ? 'checked' : ''}">
              <input type="checkbox" data-ing-idx="${ing.idx}" ${checked ? 'checked' : ''} />
              <span>
                <strong class="ing-amt">${escapeHtml(amtText)}</strong> ${escapeHtml(ing.item)}
                ${ing.note ? `<span class="ing-note">(${escapeHtml(ing.note)})</span>` : ''}
              </span>
            </li>
          `;
        }).join('')}
      </ul>
    `).join('');

    const stepsHtml = (dish.steps || []).map((st, idx) => {
      const done = prog.steps.includes(idx);
      const timerBtn = st.timerSeconds
        ? `<button type="button" class="timer-btn" data-timer-sec="${st.timerSeconds}" data-timer-label="${escapeHtml(dish.name + ' — ' + st.title)}">⏱ Bấm giờ ${U.formatTimer(st.timerSeconds)}</button>`
        : '';
      return `
        <div class="step-card ${done ? 'done' : ''}">
          <div class="step-head">
            <div class="step-title-wrap" data-step-idx="${idx}">
              <span class="step-num">${done ? '✓' : idx + 1}</span>
              <h4>${escapeHtml(st.title)}</h4>
            </div>
          </div>
          <p class="step-detail">${escapeHtml(st.detail)}</p>
          ${st.tip ? `<p class="step-tip"><strong>Mẹo:</strong> ${escapeHtml(st.tip)}</p>` : ''}
          <div class="step-actions">
            <button type="button" class="btn btn-outline btn-sm" data-step-idx="${idx}">
              ${done ? 'Hoàn tác bước này' : 'Đánh dấu hoàn thành'}
            </button>
            ${timerBtn}
          </div>
        </div>
      `;
    }).join('');

    const servingOptions = [2, 4, 6, 8, 12];
    const servingsHtml = servingOptions.map(n => `
      <button type="button" class="srv-btn ${state.targetServings === n ? 'active' : ''}" data-srv="${n}">${n}</button>
    `).join('');

    els.modalBody.innerHTML = `
      <div class="modal-hero">
        <img src="${escapeHtml(resolveImage(dish))}" alt="${escapeHtml(dish.name)}" />
        <div class="modal-hero-scrim"></div>
        <div class="modal-hero-text">
          <div class="card-badges" style="position:static;margin-bottom:8px;">
            <span class="tag tag-region">${escapeHtml(dish.region)}</span>
            <span class="tag tag-cat">${escapeHtml(dish.category)}</span>
            <span class="tag tag-occ">${escapeHtml(occ)}</span>
          </div>
          <h2 id="modalTitle">${escapeHtml(dish.name)}</h2>
          <p>${escapeHtml(dish.shortDesc)}</p>
        </div>
      </div>

      <div class="modal-content">
        <div class="modal-hero-actions">
          <button type="button" class="btn btn-secondary btn-sm" id="startCookModeBtn">🍳 Nấu toàn màn hình</button>
          <button type="button" class="btn btn-outline btn-sm" id="shareDishBtn">🔗 Chia sẻ link món</button>
          <button type="button" class="btn btn-outline btn-sm" id="printDishBtn">🖨 In công thức</button>
        </div>

        <div class="modal-stats">
          <div class="stat-box"><span>Sơ chế</span><strong>${U.formatDuration(dish.prepMinutes)}</strong></div>
          <div class="stat-box"><span>Chế biến</span><strong>${U.formatDuration(dish.cookMinutes)}</strong></div>
          <div class="stat-box"><span>Độ khó</span><strong>${escapeHtml(dish.difficulty)}</strong></div>
          <div class="stat-box"><span>Năng lượng</span><strong>${escapeHtml(dish.calories || '—')}</strong></div>
        </div>

        <div class="story-box"><strong>Câu chuyện món ăn:</strong> ${escapeHtml(dish.story)}</div>

        <div class="modal-grid">
          <div class="panel-box">
            <h3>Nguyên liệu</h3>
            <div class="servings-bar">
              <span>Khẩu phần:</span>
              <div class="servings-btns">${servingsHtml}</div>
            </div>
            ${ingHtml}
            <button type="button" class="btn btn-primary" id="modalAddCartBtn" style="width:100%;margin-top:16px;">
              + Thêm vào danh sách đi chợ
            </button>
          </div>

          <div>
            <div class="progress-wrap">
              <div class="progress-label">
                <strong>Hướng dẫn từng bước</strong>
                <span>Đã xong ${doneSteps}/${totalSteps} bước (${pct}%)</span>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            </div>

            ${stepsHtml}

            <div class="tips-storage">
              <div class="info-card">
                <h4>Bí quyết chuẩn vị</h4>
                <ul>${(dish.tips || []).map(t => `<li>${escapeHtml(t)}</li>`).join('')}</ul>
              </div>
              <div class="info-card">
                <h4>Bảo quản &amp; Gợi ý ăn kèm</h4>
                <p style="margin-bottom:8px;">${escapeHtml(dish.storage)}</p>
                <p><strong>Ăn kèm:</strong> ${(dish.pairings || []).map(escapeHtml).join(' • ')}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('startCookModeBtn').addEventListener('click', () => openCookMode(dish.id));
    document.getElementById('shareDishBtn').addEventListener('click', () => shareDishLink(dish));
    document.getElementById('printDishBtn').addEventListener('click', () => window.print());

    els.modalBody.querySelectorAll('[data-srv]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.targetServings = Number(btn.dataset.srv);
        renderModalContent(dish);
      });
    });
    els.modalBody.querySelectorAll('[data-ing-idx]').forEach(cb => {
      cb.addEventListener('change', () => {
        const idx = Number(cb.dataset.ingIdx);
        const p = getDishProgress(dish.id);
        if (cb.checked) {
          if (!p.ing.includes(idx)) p.ing.push(idx);
        } else {
          p.ing = p.ing.filter(x => x !== idx);
        }
        writeStore(STORAGE_KEYS.progress, state.progress);
        cb.closest('li').classList.toggle('checked', cb.checked);
      });
    });
    els.modalBody.querySelectorAll('[data-step-idx]').forEach(el => {
      el.addEventListener('click', () => {
        const idx = Number(el.dataset.stepIdx);
        const p = getDishProgress(dish.id);
        if (p.steps.includes(idx)) {
          p.steps = p.steps.filter(x => x !== idx);
        } else {
          p.steps.push(idx);
        }
        writeStore(STORAGE_KEYS.progress, state.progress);
        renderModalContent(dish);
      });
    });
    els.modalBody.querySelectorAll('[data-timer-sec]').forEach(btn => {
      btn.addEventListener('click', () => {
        startTimer(Number(btn.dataset.timerSec), btn.dataset.timerLabel);
      });
    });
    const addBtn = document.getElementById('modalAddCartBtn');
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        addDishesToShopping([dish.id], state.targetServings, dish.name);
      });
    }
  }

  // Hands-Free Fullscreen Cooking Mode
  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator) {
        state.cookMode.wakeLock = await navigator.wakeLock.request('screen');
        els.cookWakeBadge.classList.remove('hidden');
      }
    } catch (e) {
      els.cookWakeBadge.classList.add('hidden');
    }
  }
  function releaseWakeLock() {
    try {
      if (state.cookMode.wakeLock) {
        state.cookMode.wakeLock.release();
        state.cookMode.wakeLock = null;
      }
    } catch (e) {}
    els.cookWakeBadge.classList.add('hidden');
  }

  function openCookMode(dishId) {
    const dish = DISHES.find(d => d.id === dishId);
    if (!dish || !(dish.steps || []).length) return;
    state.cookMode.active = true;
    state.cookMode.dishId = dishId;
    state.cookMode.stepIdx = 0;
    els.cookDishName.textContent = dish.name;
    els.cookOverlay.classList.remove('hidden');
    els.recipeModal.setAttribute('aria-hidden', 'true');
    requestWakeLock();
    renderCookStep();
  }

  function closeCookMode() {
    state.cookMode.active = false;
    els.cookOverlay.classList.add('hidden');
    els.recipeModal.removeAttribute('aria-hidden');
    releaseWakeLock();
  }

  function renderCookStep() {
    const dish = DISHES.find(d => d.id === state.cookMode.dishId);
    if (!dish) return;
    const steps = dish.steps || [];
    const idx = Math.max(0, Math.min(steps.length - 1, state.cookMode.stepIdx));
    state.cookMode.stepIdx = idx;
    const st = steps[idx];
    const pct = Math.round(((idx + 1) / steps.length) * 100);

    els.cookProgressFill.style.width = `${pct}%`;
    els.cookCounter.textContent = `Bước ${idx + 1} / ${steps.length}`;
    els.cookPrevBtn.disabled = idx === 0;
    els.cookPrevBtn.style.opacity = idx === 0 ? '0.45' : '1';
    els.cookNextBtn.textContent = idx === steps.length - 1 ? 'Hoàn tất ✓' : 'Bước tiếp →';

    const timerHtml = st.timerSeconds
      ? `<button type="button" class="timer-btn" id="cookTimerBtn">⏱ Bấm giờ ${U.formatTimer(st.timerSeconds)}</button>`
      : '';

    els.cookStage.innerHTML = `
      <span class="cook-step-kicker">Bước ${idx + 1} trên ${steps.length}</span>
      <h2 class="cook-step-title">${escapeHtml(st.title)}</h2>
      <p class="cook-step-detail">${escapeHtml(st.detail)}</p>
      ${st.tip ? `<div class="cook-step-tip"><strong>Mẹo bếp:</strong> ${escapeHtml(st.tip)}</div>` : ''}
      ${timerHtml}
    `;

    const tBtn = document.getElementById('cookTimerBtn');
    if (tBtn) {
      tBtn.addEventListener('click', () => startTimer(st.timerSeconds, `${dish.name} — ${st.title}`));
    }
  }

  function startTimer(seconds, label) {
    stopTimerInterval();
    state.timer.remaining = seconds;
    state.timer.label = label;
    state.timer.running = true;
    renderFloatingTimer();
    els.floatingTimer.classList.remove('hidden');
    state.timer.intervalId = setInterval(() => {
      if (!state.timer.running) return;
      state.timer.remaining -= 1;
      if (state.timer.remaining <= 0) {
        state.timer.remaining = 0;
        state.timer.running = false;
        stopTimerInterval();
        U.playTimerChime();
        showToast(`⏰ Đã hết giờ: ${state.timer.label}`);
      }
      renderFloatingTimer();
    }, 1000);
    showToast(`Đã bắt đầu bấm giờ: ${label}`);
  }
  function stopTimerInterval() {
    if (state.timer.intervalId) {
      clearInterval(state.timer.intervalId);
      state.timer.intervalId = null;
    }
  }
  function renderFloatingTimer() {
    els.ftLabel.textContent = state.timer.label;
    els.ftTime.textContent = U.formatTimer(state.timer.remaining);
    els.ftToggleBtn.textContent = state.timer.running ? 'Tạm dừng' : (state.timer.remaining > 0 ? 'Tiếp tục' : 'Xong');
  }

  function openShoppingDrawer() {
    els.drawerTitle.textContent = 'Danh sách đi chợ';
    if (!state.shopping.length) {
      els.drawerBody.innerHTML = '<p style="color:var(--ink-soft);">Chưa có nguyên liệu nào. Hãy mở một món ăn hoặc chọn <strong>Mâm Cơm &amp; Mâm Cỗ</strong> để thêm nhanh.</p>';
    } else {
      const done = state.shopping.filter(i => i.checked).length;
      els.drawerBody.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;font-size:13px;color:var(--ink-soft);">
          <span>Đã mua ${done}/${state.shopping.length} mục</span>
          <button type="button" class="btn btn-outline btn-sm" id="clearCartBtn">Xóa tất cả</button>
        </div>
        ${state.shopping.map((it, idx) => {
          const amtText = it.amount !== null ? `${U.formatAmount(it.amount)} ${it.unit}` : it.unit;
          return `
            <div class="drawer-item ${it.checked ? 'checked' : ''}">
              <label>
                <input type="checkbox" data-cart-idx="${idx}" ${it.checked ? 'checked' : ''} style="accent-color:var(--bamboo);" />
                <span><strong>${escapeHtml(amtText)}</strong> ${escapeHtml(it.item)}</span>
              </label>
              <button type="button" data-del-idx="${idx}" style="border:none;background:none;color:var(--ink-soft);cursor:pointer;" aria-label="Xóa">✕</button>
            </div>
          `;
        }).join('')}
      `;

      els.drawerBody.querySelectorAll('[data-cart-idx]').forEach(cb => {
        cb.addEventListener('change', () => {
          state.shopping[Number(cb.dataset.cartIdx)].checked = cb.checked;
          writeStore(STORAGE_KEYS.shopping, state.shopping);
          updateCounts();
          openShoppingDrawer();
        });
      });
      els.drawerBody.querySelectorAll('[data-del-idx]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.shopping.splice(Number(btn.dataset.delIdx), 1);
          writeStore(STORAGE_KEYS.shopping, state.shopping);
          updateCounts();
          openShoppingDrawer();
        });
      });
      document.getElementById('clearCartBtn').addEventListener('click', () => {
        state.shopping = [];
        writeStore(STORAGE_KEYS.shopping, state.shopping);
        updateCounts();
        openShoppingDrawer();
      });
    }
    els.drawerBackdrop.classList.remove('hidden');
  }

  function openSavedDrawer() {
    els.drawerTitle.textContent = 'Món đã lưu';
    const items = state.saved.map(id => DISHES.find(d => d.id === id)).filter(Boolean);
    if (!items.length) {
      els.drawerBody.innerHTML = '<p style="color:var(--ink-soft);">Bạn chưa lưu món nào. Nhấn biểu tượng ♡ trên thẻ món để lưu lại.</p>';
    } else {
      els.drawerBody.innerHTML = items.map(d => `
        <div class="drawer-saved-card" data-open-saved="${escapeHtml(d.id)}">
          <img src="${escapeHtml(resolveImage(d))}" alt="${escapeHtml(d.name)}" />
          <div>
            <strong>${escapeHtml(d.name)}</strong>
            <div style="font-size:12px;color:var(--ink-soft);">${escapeHtml(d.region)} • ${U.formatDuration(d.prepMinutes + d.cookMinutes)}</div>
          </div>
        </div>
      `).join('');
      els.drawerBody.querySelectorAll('[data-open-saved]').forEach(card => {
        card.addEventListener('click', () => {
          closeDrawer();
          openRecipeModal(card.dataset.openSaved);
        });
      });
    }
    els.drawerBackdrop.classList.remove('hidden');
  }

  function closeDrawer() {
    els.drawerBackdrop.classList.add('hidden');
  }

  // Bind global controls
  els.searchInput.addEventListener('input', e => {
    state.query = e.target.value;
    state.visibleCount = PAGE_SIZE;
    renderRecipes();
  });
  els.regionFilters.querySelectorAll('.pill').forEach(btn => {
    btn.addEventListener('click', () => {
      els.regionFilters.querySelectorAll('.pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.region = btn.dataset.region;
      state.visibleCount = PAGE_SIZE;
      renderRecipes();
    });
  });
  els.occasionFilter.addEventListener('change', e => {
    state.occasion = e.target.value;
    state.visibleCount = PAGE_SIZE;
    renderRecipes();
  });
  els.categoryFilter.addEventListener('change', e => {
    state.category = e.target.value;
    state.visibleCount = PAGE_SIZE;
    renderRecipes();
  });
  els.sortFilter.addEventListener('change', e => {
    state.sort = e.target.value;
    renderRecipes();
  });
  els.loadMoreBtn.addEventListener('click', () => {
    state.visibleCount += PAGE_SIZE;
    renderRecipes();
  });
  els.clearPantryBtn.addEventListener('click', () => {
    state.pantry = [];
    state.visibleCount = PAGE_SIZE;
    renderPantry();
    renderRecipes();
  });
  els.feastTabs.querySelectorAll('[data-feast-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      els.feastTabs.querySelectorAll('[data-feast-tab]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.feastTab = btn.dataset.feastTab;
      renderFeasts();
    });
  });

  els.openShoppingBtn.addEventListener('click', openShoppingDrawer);
  els.openSavedBtn.addEventListener('click', openSavedDrawer);
  els.closeDrawerBtn.addEventListener('click', closeDrawer);
  els.drawerBackdrop.addEventListener('click', e => {
    if (e.target === els.drawerBackdrop) closeDrawer();
  });

  els.closeModalBtn.addEventListener('click', closeRecipeModal);
  els.recipeModal.addEventListener('click', e => {
    if (e.target === els.recipeModal) closeRecipeModal();
  });

  els.cookExitBtn.addEventListener('click', closeCookMode);
  els.cookPrevBtn.addEventListener('click', () => {
    if (state.cookMode.stepIdx > 0) {
      state.cookMode.stepIdx--;
      renderCookStep();
    }
  });
  els.cookNextBtn.addEventListener('click', () => {
    const dish = DISHES.find(d => d.id === state.cookMode.dishId);
    if (!dish) return;
    if (state.cookMode.stepIdx < dish.steps.length - 1) {
      state.cookMode.stepIdx++;
      renderCookStep();
    } else {
      showToast(`🎉 Chúc mừng bạn đã nấu xong ${dish.name}!`);
      closeCookMode();
    }
  });

  document.addEventListener('keydown', e => {
    if (state.cookMode.active) {
      if (e.key === 'ArrowRight') els.cookNextBtn.click();
      else if (e.key === 'ArrowLeft') els.cookPrevBtn.click();
      else if (e.key === 'Escape') closeCookMode();
      return;
    }
    if (e.key === 'Escape') {
      closeRecipeModal();
      closeDrawer();
    }
  });

  els.ftToggleBtn.addEventListener('click', () => {
    if (state.timer.remaining <= 0) {
      els.floatingTimer.classList.add('hidden');
      return;
    }
    state.timer.running = !state.timer.running;
    renderFloatingTimer();
  });
  els.ftCloseBtn.addEventListener('click', () => {
    stopTimerInterval();
    state.timer.running = false;
    els.floatingTimer.classList.add('hidden');
  });

  // Boot
  updateCounts();
  renderPantry();
  renderRecipes();
  renderFeasts();

  // Deep-link support (#mon=<id>)
  const match = window.location.hash.match(/^#mon=([a-z0-9-]+)$/i);
  if (match && DISHES.some(d => d.id === match[1])) {
    openRecipeModal(match[1], false);
  }

  // Live sync from Supabase (non-blocking; keeps local recipes.js as instant fallback)
  (async function syncFromSupabase() {
    const sb = window.BepVietSupabase;
    if (!sb || !sb.client) return;
    try {
      const { data, error } = await sb.client
        .from('dishes')
        .select('*')
        .eq('is_published', true)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });
      if (error || !Array.isArray(data) || data.length === 0) return;
      DISHES = data.map(sb.rowToDish);
      if (els.heroDishCount) els.heroDishCount.textContent = String(DISHES.length);
      renderRecipes();
      renderFeasts();
    } catch (e) {}
  })();

  // Register Service Worker for offline PWA support
  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').catch(() => {});
    });
  }
})();
