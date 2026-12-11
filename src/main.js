import { beginLoading, failLoading } from './ui/loadingScreen.js';

/**
 * Open link -> loading screen -> 3D models.
 * Three.js and the showcase are loaded lazily so the loading screen paints instantly.
 */
async function start() {
  beginLoading('Preparing studio', 4);

  try {
    const { bootstrapShowcase } = await import('./showcaseApp.js');
    await bootstrapShowcase();
  } catch (err) {
    console.error('[Miniature Showcase] Failed to load 3D showcase:', err);
    failLoading(
      'Unable to load the models',
      'Please check your connection and try again.'
    );
  }
}

start();
