import {
  CompactStereoVu,
  NAV_REDO_SVG,
  NAV_UNDO_SVG,
  buildStandardHelpMenu,
  buildStandardViewMenu,
  createKitStatusPill,
  createMidiActivityLed,
} from '@abdsynths/shared/components';
import { t } from '../i18n/index.js';

export function buildEmulator1NavMenus() {
  return [
    {
      name: 'File',
      nameEs: 'Archivo',
      items: [
        { label: 'Init Patch', labelEs: 'Inicializar Patch', action: 'initPatch', shortcut: 'Ctrl+N' },
        { label: 'Presets / Banks', labelEs: 'Presets / Bancos', action: 'tabPresets', shortcut: 'Ctrl+B' },
        { label: 'Unified Bank Manager...', labelEs: 'Gestor de Bancos (Workspace)...', action: 'openUnifiedBankManager' },
        { label: 'Open .abdbank...', labelEs: 'Abrir .abdbank...', action: 'openAbdbank', shortcut: 'Ctrl+O' },
      ],
    },
    {
      name: 'Edit',
      nameEs: 'Editar',
      items: [
        { label: 'Undo', labelEs: 'Deshacer', action: 'undo', shortcut: 'Ctrl+Z' },
        { label: 'Redo', labelEs: 'Rehacer', action: 'redo', shortcut: 'Ctrl+Y' },
        { separator: true },
        { label: 'Emulator I Panel', labelEs: 'Panel Emulator I', action: 'tabSynth', shortcut: 'Ctrl+1' },
        { separator: true },
        { label: 'Panic (All Notes Off)', labelEs: 'Panic (All Notes Off)', action: 'panic', shortcut: 'Ctrl+Q' },
      ],
    },
    {
      name: 'Tools',
      nameEs: 'Herramientas',
      items: [
        { label: 'Piano Roll...', labelEs: 'Piano Roll...', action: 'pianoRoll', shortcut: 'Ctrl+P' },
        { label: 'Show / Hide Keyboard', labelEs: 'Mostrar / Ocultar Teclado', action: 'toggleKeyboard' },
        { separator: true },
        { label: 'Diagnostic Probe', labelEs: 'Sonda de Diagnóstico', action: 'diagnosticProbe' },
        { label: 'MIDI Monitor...', labelEs: 'Monitor MIDI...', action: 'openMidiMonitor', shortcut: 'Ctrl+Shift+L' },
        { label: 'Audio & MIDI Settings', labelEs: 'Ajustes Audio y MIDI', action: 'audioMidiSettings', shortcut: 'Ctrl+,' },
      ],
    },
    buildStandardViewMenu({ toggleKeyboard: true }),
    buildStandardHelpMenu({ aboutLabel: 'About ABDEMLTR-I...', aboutLabelEs: 'Acerca de ABDEMLTR-I...' }),
  ];
}

export function createNavRightHud(polarity, locale, cb = {}) {
  const el = document.createElement('div');
  el.className = 'e1-nav-hud';

  const prBtn = document.createElement('button');
  prBtn.type = 'button'; prBtn.className = 'e1-nav-btn'; prBtn.textContent = 'Piano Roll';
  prBtn.dataset.navPriority = '1';
  prBtn.addEventListener('click', () => cb.onOpenPianoRoll?.());

  const undoBtn = document.createElement('button');
  undoBtn.type = 'button'; undoBtn.className = 'e1-nav-btn'; undoBtn.innerHTML = NAV_UNDO_SVG;
  undoBtn.title = t('nav.undo'); undoBtn.setAttribute('aria-label', t('nav.undo'));
  undoBtn.disabled = true; undoBtn.dataset.navPriority = '2';
  undoBtn.addEventListener('click', () => cb.onUndo?.());

  const redoBtn = document.createElement('button');
  redoBtn.type = 'button'; redoBtn.className = 'e1-nav-btn'; redoBtn.innerHTML = NAV_REDO_SVG;
  redoBtn.title = t('nav.redo'); redoBtn.setAttribute('aria-label', t('nav.redo'));
  redoBtn.disabled = true; redoBtn.dataset.navPriority = '2';
  redoBtn.addEventListener('click', () => cb.onRedo?.());

  const midiLed = createMidiActivityLed(el);
  const vuHost = document.createElement('div');
  const vu = new CompactStereoVu(vuHost, { width: 72, height: 18 });

  const audioBtn = createKitStatusPill(el, { label: 'AUDIO', value: 'Init', hasLed: true, lit: true });
  audioBtn.pillEl.dataset.navPriority = '4';
  audioBtn.pillEl.addEventListener('click', () => cb.onOpenAudioMidi?.());

  const themeBtn = document.createElement('button');
  themeBtn.type = 'button'; themeBtn.className = 'e1-nav-btn';
  themeBtn.dataset.navPriority = '3';
  themeBtn.textContent = polarity === 'dark' ? 'Dark' : 'Light';
  themeBtn.addEventListener('click', () => cb.onToggleTheme?.());

  const langBtn = document.createElement('button');
  langBtn.type = 'button'; langBtn.className = 'e1-nav-btn';
  langBtn.dataset.navPriority = '3';
  langBtn.textContent = locale === 'es' ? 'ES' : 'EN';
  langBtn.addEventListener('click', () => cb.onToggleLocale?.());

  el.append(prBtn, undoBtn, redoBtn, vuHost, themeBtn, langBtn);

  return {
    el,
    setPolarity: (p) => { themeBtn.textContent = p === 'dark' ? 'Dark' : 'Light'; },
    setLocale: (l) => { langBtn.textContent = l === 'es' ? 'ES' : 'EN'; },
    setHistoryStatus: (st) => { undoBtn.disabled = !st?.canUndo; redoBtn.disabled = !st?.canRedo; },
    pushTelemetry: (tel) => {
      if (!tel) return;
      vu.update(tel.peakL ?? 0, tel.peakR ?? 0);
      if ((tel.voices ?? 0) > 0) midiLed.pulse?.();
    },
    destroy: () => { vu.destroy?.(); },
  };
}
