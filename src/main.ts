import { init } from './index';

const container = document.getElementById('app');
if (container) {
  init(container, {
    mode: 'time-trial',
    onCheckpoint: (e) => {
      // Example host integration hook
      console.info(`[KESTREL] Beacon #${e.checkpoints}: ${e.buildingName} (x${e.combo}) — ${e.score} pts`);
    },
    onResults: (r) => {
      console.info(`[KESTREL] Run complete — Rank ${r.rank}, Score ${r.score}`);
    },
  });
}
