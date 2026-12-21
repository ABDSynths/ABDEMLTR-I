import { mountUniversalLcd } from '@abdsynths/shared/components';

export function mountTopLcdBar(hostEl, bridge, displayBus, cb = {}) {
  if (!hostEl) return { sync() {}, destroy() {} };
  hostEl.classList.add('e1-top-lcd-bar');
  const lcdHost = document.createElement('div');
  lcdHost.className = 'e1-top-lcd-host';
  const actions = document.createElement('div');
  actions.className = 'e1-lcd-actions';

  const openBankBtn = document.createElement('button');
  openBankBtn.type = 'button'; openBankBtn.className = 'abd-engine-btn';
  openBankBtn.textContent = '.abdbank';
  openBankBtn.addEventListener('click', () => cb.onOpenAbdbank?.());

  const panicBtn = document.createElement('button');
  panicBtn.type = 'button'; panicBtn.className = 'abd-engine-btn';
  panicBtn.textContent = 'Panic';
  panicBtn.addEventListener('click', () => bridge.allNotesOff?.());

  actions.append(openBankBtn, panicBtn);
  hostEl.append(lcdHost, actions);

  const lcd = mountUniversalLcd(lcdHost, { bus: displayBus, variant: 'character', lines: 2, columns: 40 });
  const sync = () => {
    const pName = bridge.getPresetName?.() || 'E1 Warm Organ (Init)';
    const st = bridge.getState?.() || {};
    const alloc = (st.dynamicAllocation ?? 0) >= 0.5 ? '8/8 DYN' : '5/3 FIX';
    const route = (st.outputRouting ?? 0) >= 0.5 ? 'SPLIT L/R' : 'MIX MONO';
    displayBus.showIdle?.(`EMU1: ${pName}`, `${alloc} // ${route} // DAC-76 ZOH`);
  };
  sync();
  return {
    sync,
    destroy: () => { lcd.destroy?.(); },
  };
}
