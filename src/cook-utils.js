(function () {
  'use strict';

  function scaleAmount(amount, baseServings, targetServings) {
    if (amount === null || amount === undefined) return null;
    const value = Number(amount);
    const base = Number(baseServings);
    const target = Number(targetServings);
    if (!Number.isFinite(value) || !Number.isFinite(base) || !Number.isFinite(target) || base <= 0) return null;
    return value * target / base;
  }

  function formatAmount(val) {
    if (val === null || val === undefined || !Number.isFinite(Number(val))) return '';
    const value = Number(val);
    const sign = value < 0 ? '-' : '';
    const abs = Math.abs(value);
    const whole = Math.floor(abs);
    const fraction = abs - whole;
    const fractions = [
      [0.25, '1/4'],
      [0.5, '1/2'],
      [0.75, '3/4']
    ];

    for (const [target, label] of fractions) {
      if (Math.abs(fraction - target) < 0.01) {
        return sign + (whole > 0 ? whole + ' ' + label : label);
      }
    }

    if (Math.abs(fraction) < 0.01) return sign + String(whole);
    if (Math.abs(fraction - 1) < 0.01) return sign + String(whole + 1);

    return sign + abs.toFixed(1).replace('.', ',').replace(/,0$/, '');
  }

  function formatDuration(minutes) {
    const total = Math.max(0, Math.round(Number(minutes) || 0));
    const hours = Math.floor(total / 60);
    const mins = total % 60;
    if (hours === 0) return mins + ' phút';
    if (mins === 0) return hours + ' giờ';
    return hours + ' giờ ' + mins + ' phút';
  }

  function formatTimer(totalSeconds) {
    const total = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const pad = n => String(n).padStart(2, '0');
    return hours > 0
      ? pad(hours) + ':' + pad(minutes) + ':' + pad(seconds)
      : pad(minutes) + ':' + pad(seconds);
  }

  function aggregateIngredients(recipes, selectedIds, targetServings) {
    const selected = new Set(selectedIds || []);
    const merged = new Map();

    (recipes || [])
      .filter(recipe => selected.has(recipe.id))
      .forEach(recipe => {
        (recipe.ingredients || []).forEach(ingredient => {
          const item = String(ingredient.item || '').trim();
          const unit = String(ingredient.unit || '').trim();
          if (!item) return;

          const key = item.toLowerCase() + '|' + unit.toLowerCase();
          const scaled = scaleAmount(ingredient.amount, recipe.baseServings, targetServings);

          if (!merged.has(key)) {
            merged.set(key, {
              group: ingredient.group || 'Khác',
              item,
              amount: scaled,
              unit,
              notes: new Set()
            });
          } else if (scaled !== null) {
            const current = merged.get(key);
            current.amount = current.amount === null ? scaled : current.amount + scaled;
          }

          if (ingredient.note) merged.get(key).notes.add(String(ingredient.note).trim());
        });
      });

    return Array.from(merged.values())
      .map(({ notes, ...ingredient }) => ({
        ...ingredient,
        ...(notes.size ? { note: Array.from(notes).join('; ') } : {})
      }))
      .sort((a, b) =>
        a.group.localeCompare(b.group, 'vi') ||
        a.item.localeCompare(b.item, 'vi')
      );
  }

  function playTimerChime() {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;

      const context = new AudioContextClass();
      if (context.state === 'suspended') context.resume();

      const notes = [659.25, 783.99, 1046.5]; // E5, G5, C6
      const startAt = context.currentTime + 0.02;

      notes.forEach((frequency, index) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const noteStart = startAt + index * 0.18;
        const noteEnd = noteStart + 0.55;

        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(frequency, noteStart);

        gain.gain.setValueAtTime(0.0001, noteStart);
        gain.gain.exponentialRampToValueAtTime(0.18, noteStart + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, noteEnd);

        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(noteStart);
        oscillator.stop(noteEnd + 0.05);
      });

      window.setTimeout(() => {
        try { context.close(); } catch (error) {}
      }, 1400);
    } catch (error) {
      // Trình duyệt có thể chặn audio nếu chưa có tương tác của người dùng.
    }
  }

  window.CookUtils = {
    scaleAmount,
    formatAmount,
    formatDuration,
    formatTimer,
    aggregateIngredients,
    playTimerChime
  };
})();
