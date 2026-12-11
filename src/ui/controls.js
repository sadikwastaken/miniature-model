/**
 * Wire the showcase UI controls: bottom model switcher (All 3 / solo views)
 * and the light / dark lighting switch.
 *
 * Every listener is bound to an AbortController so `destroy()` tears down cleanly.
 */
export function initControlsUI({ state, studio, cameraCtrl, onFocusChange }) {
  const ac = new AbortController();
  const { signal } = ac;

  const announcer = document.getElementById('status-announcer');

  function announce(msg) {
    if (!announcer) return;
    announcer.textContent = '';
    requestAnimationFrame(() => {
      if (!signal.aborted) announcer.textContent = msg;
    });
  }

  function setPressedInGroup(selector, attr, activeValue) {
    document.querySelectorAll(selector).forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.getAttribute(attr) === activeValue));
    });
  }

  function syncThemeSwitches() {
    const isDark = Boolean(state.warmLighting);
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.setAttribute('aria-checked', String(isDark));
      btn.setAttribute('aria-label', isDark ? 'Switch to light lighting' : 'Switch to dark lighting');
    });
    const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
    if (colorSchemeMeta) colorSchemeMeta.setAttribute('content', isDark ? 'dark' : 'light');
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) themeColorMeta.setAttribute('content', isDark ? '#141619' : '#eef1f4');
  }

  document.documentElement.style.setProperty('--top-bar-clear', '14px');
  setPressedInGroup('.dock-btn', 'data-focus', state.focus);
  syncThemeSwitches();

  // Model focus (All 3 trio / solo isolation)
  document.querySelectorAll('.dock-btn').forEach((btn) => {
    btn.addEventListener(
      'click',
      () => {
        const nextFocus = btn.getAttribute('data-focus') || 'all';
        if (onFocusChange) {
          onFocusChange(nextFocus, { angle: state.angle });
        } else {
          state.focus = nextFocus;
          setPressedInGroup('.dock-btn', 'data-focus', state.focus);
          cameraCtrl.moveTo(state.focus, state.angle);
        }
        const label = btn.getAttribute('data-label') || btn.textContent?.trim() || state.focus;
        announce(nextFocus === 'all' ? 'Showing all 3 models side by side' : `Solo view: ${label}`);
      },
      { signal }
    );
  });

  // Light / dark lighting switch
  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener(
      'click',
      () => {
        state.warmLighting = !state.warmLighting;
        document.body.classList.toggle('theme-warm', state.warmLighting);
        syncThemeSwitches();
        studio.setLightingMode(state.warmLighting);
        announce(`Lighting switched to ${state.warmLighting ? 'Dark' : 'Light'} mode`);
      },
      { signal }
    );
  });

  function destroy() {
    ac.abort();
    const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
    if (colorSchemeMeta) colorSchemeMeta.setAttribute('content', 'light dark');
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) themeColorMeta.setAttribute('content', '#eef1f4');
  }

  return {
    getDockedSidebarWidth: () => 0,
    destroy,
  };
}
