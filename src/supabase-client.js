/* Bếp Việt — Supabase Client & Helpers */
(function () {
  'use strict';

  const SUPABASE_URL = 'https://nsvihkbyovbtcteczdem.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_7nHXdwJ1fGI9YhZumIVUDQ_nATJp-jv';
  const STORAGE_BUCKET = 'dish-images';

  function createClient() {
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      return null;
    }
    return window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  }

  function rowToDish(r) {
    return {
      id: r.id,
      name: r.name,
      region: r.region || 'Toàn quốc',
      category: r.category || 'Món chính',
      occasion: r.occasion || 'Hàng ngày',
      timeMinutes: Number(r.time_minutes) || 30,
      servings: Number(r.servings) || 4,
      difficulty: r.difficulty || 'Trung bình',
      calories: r.calories || '400 kcal/phần',
      description: r.description || '',
      image: r.image || `./public/images/${r.id}.jpg`,
      ingredients: Array.isArray(r.ingredients) ? r.ingredients : [],
      steps: Array.isArray(r.steps) ? r.steps : [],
      tips: Array.isArray(r.tips) ? r.tips : [],
      pairWith: Array.isArray(r.pair_with) ? r.pair_with : [],
      isPublished: r.is_published !== false,
      views: Number(r.views) || 0,
      sortOrder: Number(r.sort_order) || 1000
    };
  }

  function dishToRow(d, sortOrder) {
    return {
      id: d.id,
      name: d.name,
      region: d.region || 'Toàn quốc',
      category: d.category || 'Món chính',
      occasion: d.occasion || 'Hàng ngày',
      time_minutes: Math.max(1, Number(d.timeMinutes) || 30),
      servings: Math.max(1, Number(d.servings) || 4),
      difficulty: d.difficulty || 'Trung bình',
      calories: d.calories || '400 kcal/phần',
      description: d.description || '',
      image: d.image || `./public/images/${d.id}.jpg`,
      ingredients: Array.isArray(d.ingredients) ? d.ingredients : [],
      steps: Array.isArray(d.steps) ? d.steps : [],
      tips: Array.isArray(d.tips) ? d.tips : [],
      pair_with: Array.isArray(d.pairWith) ? d.pairWith : [],
      is_published: d.isPublished !== false,
      ...(typeof sortOrder === 'number' ? { sort_order: sortOrder } : {})
    };
  }

  window.BepVietSupabase = {
    url: SUPABASE_URL,
    publishableKey: SUPABASE_PUBLISHABLE_KEY,
    bucket: STORAGE_BUCKET,
    client: createClient(),
    rowToDish,
    dishToRow
  };
})();
