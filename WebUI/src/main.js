import '@abdsynths/midi-keyb/keyboard.css';
import '@abdsynths/shared/styles';
import './styles/emulator1-standalone.css';
import { createStandaloneSynthShell } from '@abdsynths/shared/components/UnitKit/unitStandaloneShell.js';
import { createThemeManager } from '@abdsynths/shared/components/Theme/ThemeManager.js';
import { ensureWorkspaceGate } from '@abdsynths/shared/components/BankManager/index.js';
import { createWorkspaceStorageDriver } from '@abdsynths/shared/utils/BanksStorage/index.js';
import { createEmulator1EnginePanel } from '@abdsynths/shared/components/SynthEngines/Emulator1/Emulator1EnginePanel.js';
import { createDisplayStateBus } from '@abdsynths/shared/components/LcdDisplay/displayStateBus.js';
import { createEmulator1Bridge } from './bridge/emulator1Bridge.js';
import { getLocale, initI18n, setLocale } from './i18n/index.js';
import { buildEmulator1NavMenus, createNavRightHud } from './ui/navBarSetup.js';
import { mountTopLcdBar } from './ui/topLcdBar.js';
import { createEmulator1ToolsModals } from './ui/toolsModals.js';
import { createEmulator1PatchHistory } from './ui/patchHistory.js';
import { createEmulator1SettingsController } from './ui/settingsWiring.js';
import { mountStandaloneKeyboard } from './ui/keyboardMount.js';

export function mountStandaloneEmulator1(rootEl, options = {}) {
  let tools = null;
  const bridge = options.bridge || createEmulator1Bridge({
    onLoadBankSequence: (seq) => tools?.loadSequenceInPianoRoll(seq),
  });
  let locale = initI18n(options.locale || getLocale());
  const themeMgr = createThemeManager({ defaultFamily: 'emulator1', familyStorageKey: 'abdemltri.themeFamily', schemeStorageKey: 'abdemltri.polarity' });
  let polarity = options.initialPolarity || 'dark';
  if (typeof localStorage !== 'undefined' && !localStorage.getItem('abdemltri.polarity')) themeMgr.setScheme(polarity);
  else polarity = themeMgr.getRenderedScheme();
  let activeFamily = themeMgr.getFamily();

  const displayBus = createDisplayStateBus();
  let panel = null; let shell = null; let kbd = null; let topLcd = null; let rafId = 0; let kbdVisible = true;
  tools = createEmulator1ToolsModals(bridge);
  const settings = createEmulator1SettingsController(bridge, {
    getLocale: () => locale,
    onLocaleChange: setLocaleAll,
    onSchemeChange: (sch) => applyTheme(activeFamily, sch),
    onThemeFamilyChange: (fam) => applyTheme(fam, polarity),
  });
  const history = createEmulator1PatchHistory(bridge, {
    onRestored: () => { panel?.syncFromBridge(); topLcd?.sync(); },
    onStatus: (st) => hud.setHistoryStatus(st),
  });
  const hud = createNavRightHud(polarity, locale, {
    onOpenPianoRoll: () => tools.openPianoRoll(),
    onUndo: () => history.undo(),
    onRedo: () => history.redo(),
    onOpenAudioMidi: () => void settings.open(),
    onToggleTheme: () => applyTheme(activeFamily, polarity === 'dark' ? 'light' : 'dark'),
    onToggleLocale: () => setLocaleAll(locale === 'es' ? 'en' : 'es'),
  });

  function applyTheme(fam, pol) {
    if (fam) themeMgr.setFamily(fam);
    if (pol === 'light' || pol === 'dark') themeMgr.setScheme(pol);
    activeFamily = themeMgr.getFamily(); polarity = themeMgr.getRenderedScheme();
    const id = polarity === 'light' ? (activeFamily.lightId || 'emulator1-light') : (activeFamily.darkId || 'emulator1-dark');
    if (shell) { shell.themeFamily = activeFamily.id || 'emulator1'; shell.applyTheme(id); }
    document.documentElement.setAttribute('data-theme', id);
    document.body.setAttribute('data-theme', id);
    hud.setPolarity(polarity);
  }

  function setLocaleAll(loc) {
    locale = setLocale(loc);
    hud.setLocale(locale);
    panel?.setLocale?.(locale);
    tools.setLocale(locale);
    settings.setLocale(locale);
    shell?.navBar?.setLocale?.(locale);
  }

  const bankInput = document.createElement('input');
  bankInput.type = 'file'; bankInput.accept = '.abdbank'; bankInput.hidden = true;
  bankInput.addEventListener('change', async () => {
    const f = bankInput.files?.[0]; bankInput.value = '';
    if (f) await bridge.importBankArchive(f.name, await f.arrayBuffer());
  });

  shell = createStandaloneSynthShell(rootEl, {
    unitId: 'abdemltri',
    themeFamily: activeFamily.id || 'emulator1',
    initialPolarity: polarity,
    viewMode: 'unified',
    className: 'e1-standalone-shell',
    navBar: {
      brand: { title: 'ABDEMLTR-I', subtitle: 'E-mu Emulator I (1981)' },
      brandPosition: 'tabs',
      menus: buildEmulator1NavMenus(),
      rightSlot: hud.el,
      locale,
      enableGlobalShortcuts: true,
      onAction: (act, val) => {
        if (act === 'initPatch') { bridge.initPatch(); panel?.syncFromBridge(); topLcd?.sync(); }
        else if (act === 'tabPresets') panel?.shell?.selectTab?.('presets', false);
        else if (act === 'tabSynth') panel?.shell?.selectTab?.('emulator1', false);
        else if (act === 'openAbdbank') bankInput.click();
        else if (act === 'openUnifiedBankManager') void import('./ui/bankSetup.js').then((m) => m.openEmulator1UnifiedBankModal({ bridge, locale }));
        else if (act === 'undo') history.undo();
        else if (act === 'redo') history.redo();
        else if (act === 'panic') bridge.allNotesOff();
        else if (act === 'pianoRoll') tools.openPianoRoll();
        else if (act === 'toggleKeyboard') {
          kbdVisible = !kbdVisible;
          if (shell.keyboardEl) shell.keyboardEl.hidden = !kbdVisible;
        }
        else if (act === 'diagnosticProbe') tools.openDiagnosticProbe();
        else if (act === 'openMidiMonitor') tools.openMidiMonitor();
        else if (act === 'audioMidiSettings') void settings.open();
        else if (act === 'togglePolarity') applyTheme(activeFamily, polarity === 'dark' ? 'light' : 'dark');
        else if (act === 'setThemeFamily') applyTheme(val, polarity);
        else if (act === 'switchLocale') setLocaleAll(val);
        else if (act === 'about') tools.openAbout();
      },
    },
  });

  rootEl.appendChild(bankInput);
  shell.topStripEl.hidden = true;
  shell.bodyEl.classList.add('e1-main-body');
  panel = createEmulator1EnginePanel(shell.bodyEl, bridge, { locale, showHeaderBar: true });
  panel?.shell?.selectTab?.('emulator1', false);
  kbd = mountStandaloneKeyboard(shell.keyboardEl, bridge);
  applyTheme(activeFamily, polarity);
  if (bridge.isNative) void ensureWorkspaceGate({ storageDriver: createWorkspaceStorageDriver({}), locale, synthName: 'ABDEMLTR-I' });

  const prevSnap = { ...bridge.getState() };
  bridge.subscribe((ev) => {
    if (ev?.type === 'paramChanged') { history.pushChange(ev.key, prevSnap[ev.key], ev.value); prevSnap[ev.key] = ev.value; }
    else if (ev?.type === 'presetLoaded') { Object.assign(prevSnap, bridge.getState()); topLcd?.sync(); }
  });

  const poll = () => {
    void Promise.resolve(bridge.getTelemetry?.()).then((tel) => {
      if (typeof tel === 'string') { try { hud.pushTelemetry(JSON.parse(tel)); } catch { /* ignore */ } }
      else if (tel) hud.pushTelemetry(tel);
    });
    rafId = requestAnimationFrame(poll);
  };
  rafId = requestAnimationFrame(poll);

  document.body?.classList.add('is-ready');
  return { destroy() { cancelAnimationFrame(rafId); panel?.destroy?.(); topLcd?.destroy?.(); kbd?.destroy?.(); tools.destroy(); settings.destroy(); hud.destroy(); shell?.destroy?.(); } };
}
if (typeof document !== 'undefined') { const appEl = document.getElementById('app'); if (appEl) mountStandaloneEmulator1(appEl); }
