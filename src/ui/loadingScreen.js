/**
 * Minimal co-branded loading screen controller.
 *
 * Drives a pure GPU-composited progress bar (`--p` CSS variable from 0 to 1)
 * with continuous, hitch-free easing from real 3D showcase milestones and a
 * silky fade-out once the models are ready.
 */

const MIN_DURATION_MS = 1650;
const COMPLETE_HOLD_MS = 280;
const FADE_OUT_MS = 820;

const $ = (id) => /** @type {HTMLElement | null} */ (document.getElementById(id));

let startTime = 0;
let lastTickTime = 0;
let realPct = 0;
let shownPct = 0;
let finished = false;
let dismissed = false;
let rafId = 0;
let holdTimer = 0;
let hideTimer = 0;
let finishFallbackTimer = 0;
let lastPctText = '';
/** @type {(() => void) | null} */
let onDone = null;

function els() {
  return {
    overlay: $('splash'),
    percent: $('splash-percent'),
    error: $('splash-error'),
    retry: /** @type {HTMLButtonElement | null} */ ($('splash-retry')),
  };
}

function stopTimers() {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
  clearTimeout(holdTimer);
  clearTimeout(hideTimer);
  clearTimeout(finishFallbackTimer);
  holdTimer = 0;
  hideTimer = 0;
  finishFallbackTimer = 0;
}

function render() {
  const { overlay, percent } = els();
  const clamped = Math.max(0, Math.min(100, shownPct));

  if (overlay) {
    overlay.style.setProperty('--p', (clamped / 100).toFixed(4));
  }

  const pctText = `${Math.floor(clamped)}%`;
  if (percent && pctText !== lastPctText) {
    percent.textContent = pctText;
    lastPctText = pctText;
  }
}

function dismissOverlay() {
  if (dismissed) return;
  dismissed = true;
  stopTimers();
  shownPct = 100;
  render();

  const { overlay } = els();
  overlay?.classList.add('is-ready');
  overlay?.setAttribute('aria-busy', 'false');

  holdTimer = window.setTimeout(() => {
    document.body.classList.add('is-loaded');
    if (overlay) {
      overlay.classList.add('is-done');
      hideTimer = window.setTimeout(() => {
        overlay.hidden = true;
      }, FADE_OUT_MS);
    }
    const cb = onDone;
    onDone = null;
    cb?.();
  }, COMPLETE_HOLD_MS);
}

function tick(now) {
  const elapsed = Math.max(0, now - startTime);
  const dtSec = Math.min(0.08, Math.max(0.008, (now - lastTickTime) / 1000));
  lastTickTime = now;

  let target;
  if (finished) {
    // Smooth S-curve pacing through MIN_DURATION_MS so cached loads never feel abrupt
    const u = Math.min(1, elapsed / MIN_DURATION_MS);
    const eased = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    target = u >= 1 ? 100 : Math.max(realPct * 0.65, eased * 99);
  } else {
    // Gently creep ahead between real milestones (up to +14%, capped at 94%) so the bar never stalls flat
    const creepCap = Math.min(94, realPct + 14);
    const timeCreep = Math.min(creepCap, realPct + (1 - Math.exp(-elapsed / 2600)) * 14);
    target = Math.min(98, Math.max(realPct, timeCreep));
  }

  const diff = target - shownPct;
  if (finished && elapsed >= MIN_DURATION_MS && 100 - shownPct < 0.45) {
    shownPct = 100;
  } else if (diff > 0) {
    const rate = finished ? 6.5 : 4.2;
    const alpha = 1 - Math.exp(-dtSec * rate);
    shownPct = Math.min(100, shownPct + diff * alpha);
  }

  render();

  if (finished && shownPct >= 100) {
    dismissOverlay();
    return;
  }
  rafId = requestAnimationFrame(tick);
}

/** Show the loading screen and start the progress animation. */
export function beginLoading(_label = '', pct = 4) {
  stopTimers();
  const { overlay, error, retry } = els();

  startTime = performance.now();
  lastTickTime = startTime;
  realPct = pct;
  shownPct = 0;
  finished = false;
  dismissed = false;
  onDone = null;
  lastPctText = '';

  document.body.classList.remove('is-loaded');
  if (overlay) {
    overlay.hidden = false;
    overlay.style.setProperty('--p', '0');
    overlay.classList.remove('is-done', 'is-ready', 'is-error');
    overlay.setAttribute('aria-busy', 'true');
  }
  if (error) {
    error.hidden = true;
    error.textContent = '';
  }
  if (retry) retry.hidden = true;

  render();
  rafId = requestAnimationFrame(tick);
}

/** Report real loading progress (0-100). */
export function reportProgress(pct) {
  if (dismissed) return;
  realPct = Math.max(realPct, Math.min(98, pct));
}

/**
 * Mark loading as complete; the loading screen fades out automatically.
 * @returns {Promise<void>}
 */
export function completeLoading() {
  realPct = 100;
  finished = true;

  const promise = new Promise((resolve) => {
    onDone = resolve;
  });

  const remaining = Math.max(0, MIN_DURATION_MS - (performance.now() - startTime));
  clearTimeout(finishFallbackTimer);
  finishFallbackTimer = window.setTimeout(() => {
    if (finished && !dismissed) dismissOverlay();
  }, remaining + 700);

  if (!rafId && !dismissed) {
    lastTickTime = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  return promise;
}

/** Show a failure message with a retry button and stop the animation. */
export function failLoading(titleText, message) {
  stopTimers();
  onDone = null;
  const { overlay, error, retry } = els();
  overlay?.classList.add('is-error');
  overlay?.setAttribute('aria-busy', 'false');
  if (error) {
    error.textContent = message ? `${titleText}. ${message}` : titleText;
    error.hidden = false;
  }
  if (retry) {
    retry.hidden = false;
    retry.onclick = () => window.location.reload();
  }
}

/** Stop any running loading animation. */
export function cancelLoading() {
  stopTimers();
  onDone = null;
  finished = false;
  dismissed = false;
}
