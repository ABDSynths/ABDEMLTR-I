import {
  CompactStereoVu,
  THEME_FAMILIES,
  createKitStatusPill,
  createMidiActivityLed,
} from '@abdsynths/shared/components';
import { t } from '../i18n/index.js';

const UNDO_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11"/></svg>';
const REDO_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 14l5-5-5-5"/><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5v0A5.5 5.5 0 0 0 9.5 20H13"/></svg>';

export function buildEmulator1NavMenus() {
  return [
    {
      name: 'File',
      nameEs: 'Archivo',
      items: [
        { label: 'Init Patch', labelEs: 'Inicializar Patch', action: 'initPatch', shortcut: 'Ctrl+N' },
        { label: 'Presets / Banks', labelEs: 'Presets / Bancos', action: 'tabPresets', shortcut: 'Ctrl+B' },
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
        { label: 'Audio & MIDI Settings', labelEs: 'Ajustes Audio y MIDI', action: 'audioMidiSettings', shortcut: 'Ctrl+,' },
      ],
    },
    {
      name: 'View',
      nameEs: 'Vista',
      items: [
        {
          label: 'Theme',
          labelEs: 'Tema',
          submenu: [
            { label: 'Toggle Dark / Light', labelEs: 'Alternar Claro / Oscuro', action: 'togglePolarity' },
            { separator: true },
            ...THEME_FAMILIES.map((f) => ({ label: f.label, labelEs: f.label, action: 'setThemeFamily', value: f.family })),
          ],
        },
        {
          label: 'Language',
          labelEs: 'Idioma',
          submenu: [
            { label: 'Español', labelEs: 'Español', action: 'switchLocale', value: 'es' },
            { label: 'English', labelEs: 'English', action: 'switchLocale', value: 'en' },
          ],
        },
      ],
    },
    {
      name: 'Help',
      nameEs: 'Ayuda',
      items: [{ label: 'About ABDEMLTR-I...', labelEs: 'Acerca de ABDEMLTR-I...', action: 'about' }],
    },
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
  undoBtn.type = 'button'; undoBtn.className = 'e1-nav-btn'; undoBtn.innerHTML = UNDO_SVG;
  undoBtn.title = t('nav.undo'); undoBtn.setAttribute('aria-label', t('nav.undo'));
  undoBtn.disabled = true; undoBtn.dataset.navPriority = '2';
  undoBtn.addEventListener('click', () => cb.onUndo?.());

  const redoBtn = document.createElement('button');
  redoBtn.type = 'button'; redoBtn.className = 'e1-nav-btn'; redoBtn.innerHTML = REDO_SVG;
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
