import { createHistoryManager } from '@abdsynths/shared/components';

export function createEmulator1PatchHistory(bridge, cb = {}) {
  const mgr = createHistoryManager({
    maxSteps: 40,
    coalesceMs: 350,
    onChange: (st) => cb.onStatus?.(st),
  });
  let restoring = false;

  const pushChange = (key, prevVal, nextVal) => {
    if (restoring || prevVal === nextVal) return;
    mgr.push({
      key,
      undo: () => { restoring = true; bridge.setParam(key, prevVal); restoring = false; cb.onRestored?.(); },
      redo: () => { restoring = true; bridge.setParam(key, nextVal); restoring = false; cb.onRestored?.(); },
    });
  };

  return {
    pushChange,
    undo: () => mgr.undo(),
    redo: () => mgr.redo(),
    clear: () => mgr.clear(),
  };
}
