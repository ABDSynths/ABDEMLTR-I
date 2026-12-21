import {
  AboutDialog,
  MidiMonitorModal,
  PianoRollModal,
  createModalDialog,
  encodeNotesToMidiBytes,
  openMidiTrackPicker,
  parseMidiFileToTracks,
} from '@abdsynths/shared/components';
import { getLocale, t } from '../i18n/index.js';

export function createEmulator1ToolsModals(bridge) {
  let probeDialog = null;
  let pianoRoll = null;
  let playTimer = null;
  let bpm = 120;
  let aboutDialog = null;
  let midiMon = null;

  function stopPlayback() {
    if (playTimer) { clearInterval(playTimer); playTimer = null; }
    bridge.allNotesOff?.();
  }

  function startPlayback(seq) {
    stopPlayback();
    const notes = Array.isArray(seq?.notes) ? seq.notes : [];
    if (!notes.length) return;
    const ppq = seq.ppq || 96;
    const totalTicks = Math.max(ppq * 4, (seq.bars || 1) * ppq * 4);
    const msPerTick = 60000 / (bpm * ppq);
    let tick = 0;
    const activeOff = new Map();
    playTimer = setInterval(() => {
      const next = tick + 4;
      for (const [n, offTick] of activeOff.entries()) {
        if (tick >= offTick) { bridge.noteOff?.(n); activeOff.delete(n); }
      }
      for (const n of notes) {
        if (n.startTick >= tick && n.startTick < next) {
          bridge.noteOn?.(n.midiNote, (n.velocity || 100) / 127);
          activeOff.set(n.midiNote, n.startTick + n.durationTicks);
        }
      }
      tick = next >= totalTicks ? 0 : next;
    }, Math.max(8, Math.round(msPerTick * 4)));
  }

  function ensurePianoRoll() {
    if (pianoRoll) return pianoRoll;
    pianoRoll = new PianoRollModal({
      partIndex: 0,
      locale: getLocale(),
      mode: 'chromatic',
      onNotePreview: (n, on) => (on ? bridge.noteOn?.(n, 0.85) : bridge.noteOff?.(n)),
      onExportMidi: (seq) => {
        const bytes = encodeNotesToMidiBytes(seq?.notes || [], 'Emulator1_Seq', bpm, seq?.ppq || 96);
        bridge.saveBankSequenceMidi?.({ name: 'Emulator1_Seq', bpm, ppq: seq?.ppq || 96, notes: seq?.notes || [], midiBytes: bytes });
      },
      onClose: () => stopPlayback(),
    });
    const host = pianoRoll.el?.querySelector?.('.abd-pianoroll-mode-bar') ?? pianoRoll.el;
    const bar = document.createElement('div');
    bar.className = 'abd-seq-lib-bar';
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.mid,.midi,.abdseq'; inp.hidden = true;
    const impBtn = document.createElement('button');
    impBtn.type = 'button'; impBtn.className = 'abd-pr-btn'; impBtn.textContent = t('modals.importMidi');
    impBtn.addEventListener('click', () => inp.click());
    const playBtn = document.createElement('button');
    playBtn.type = 'button'; playBtn.className = 'abd-pr-btn'; playBtn.textContent = t('modals.play');
    playBtn.addEventListener('click', () => startPlayback(pianoRoll.getSequence?.()));
    const stopBtn = document.createElement('button');
    stopBtn.type = 'button'; stopBtn.className = 'abd-pr-btn'; stopBtn.textContent = t('modals.stop');
    stopBtn.addEventListener('click', () => stopPlayback());
    inp.addEventListener('change', async () => {
      const f = inp.files?.[0]; inp.value = '';
      if (!f) return;
      if (f.name.toLowerCase().endsWith('.abdseq')) {
        try {
          const p = JSON.parse(await f.text());
          if (p?.bpm) bpm = p.bpm;
          pianoRoll.loadSequence({ bars: p.bars || 1, ppq: p.ppq || 96, mode: 'chromatic', notes: p.notes || [] });
        } catch { /* ignore */ }
      } else {
        const parsed = parseMidiFileToTracks(new Uint8Array(await f.arrayBuffer()));
        if (parsed.bpm) bpm = parsed.bpm;
        openMidiTrackPicker(host, parsed, getLocale(), (tr) => {
          pianoRoll.loadSequence({ bars: tr.bars, ppq: 96, mode: 'chromatic', notes: tr.notes });
        });
      }
    });
    bar.append(impBtn, inp, playBtn, stopBtn);
    host?.appendChild(bar);
    return pianoRoll;
  }

  function loadSequenceInPianoRoll(seq) {
    const pr = ensurePianoRoll();
    pr.open(0);
    if (seq?.bpm) bpm = seq.bpm;
    if (seq?.midiBytes instanceof Uint8Array && seq.midiBytes.length > 0) {
      const parsed = parseMidiFileToTracks(seq.midiBytes);
      if (parsed.bpm) bpm = parsed.bpm;
      const host = pr.el?.querySelector?.('.abd-pianoroll-mode-bar') ?? pr.el;
      openMidiTrackPicker(host, parsed, getLocale(), (tr) => {
        pr.loadSequence({ bars: tr.bars, ppq: 96, mode: 'chromatic', notes: tr.notes });
      });
    } else if (Array.isArray(seq?.notes)) {
      pr.loadSequence({ bars: seq.bars || 1, ppq: seq.ppq || 96, mode: 'chromatic', notes: seq.notes });
    }
  }

  function openDiagnosticProbe() {
    if (!probeDialog) {
      probeDialog = createModalDialog({ id: 'e1-probe-dialog', badge: 'PROBE', title: t('modals.probeTitle'), closeLabel: t('modals.close') });
      const body = document.createElement('div'); body.className = 'e1-modal-grid';
      let enabled = false; let freqHz = 440; let level = 0.25; let waveform = 0;
      const toggle = document.createElement('button'); toggle.type = 'button'; toggle.className = 'abd-engine-btn';
      const wfGroup = document.createElement('div'); wfGroup.className = 'e1-route-group';
      const wfBtns = ['Sine', 'Saw', 'WhiteNoise', 'Impulse 1Hz'].map((name, idx) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'abd-engine-btn'; b.textContent = name;
        b.addEventListener('click', () => { waveform = idx; sync(); }); wfGroup.appendChild(b); return b;
      });
      const freqIn = document.createElement('input'); freqIn.type = 'number'; freqIn.min = '20'; freqIn.max = '20000'; freqIn.value = '440';
      freqIn.addEventListener('change', () => { freqHz = Math.max(20, Math.min(20000, Number(freqIn.value) || 440)); sync(); });
      const lvlWrap = document.createElement('label'); lvlWrap.className = 'e1-perf-row';
      const lvlVal = document.createElement('span');
      const lvlSl = document.createElement('input'); lvlSl.type = 'range'; lvlSl.min = '0'; lvlSl.max = '1'; lvlSl.step = '0.01'; lvlSl.value = '0.25';
      lvlSl.addEventListener('input', () => { level = Number(lvlSl.value) || 0; sync(); });
      lvlWrap.append(document.createTextNode('Level'), lvlSl, lvlVal);
      const sync = () => {
        toggle.textContent = `${t('modals.probeEnable')}: ${enabled ? 'ON' : 'OFF'}`;
        wfBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === waveform)));
        lvlVal.textContent = `${Math.round(level * 100)}%`;
        void bridge.setDiagnosticProbe?.({ enabled, freqHz, level, waveform });
      };
      toggle.addEventListener('click', () => { enabled = !enabled; sync(); });
      body.append(toggle, wfGroup, freqIn, lvlWrap); probeDialog.body.appendChild(body); sync();
    }
    probeDialog.open();
  }

  function openAbout() {
    if (!aboutDialog) {
      aboutDialog = new AboutDialog({
        productName: 'ABDEMLTR-I', version: '0.1.0', subtitle: t('about.subtitle'),
        description: t('about.desc'), locale: getLocale(),
      });
    }
    aboutDialog.open();
  }

  function openMidiMonitor() {
    if (!midiMon) {
      midiMon = new MidiMonitorModal({ id: 'e1-midi-monitor', title: 'ABDEMLTR-I — MIDI Monitor', locale: getLocale() });
      midiMon.wrapBridge(bridge, { dir: 'int', source: 'ABDEMLTR-I' });
    }
    midiMon.toggle();
  }

  return {
    openPianoRoll: () => ensurePianoRoll().open(0),
    loadSequenceInPianoRoll,
    openDiagnosticProbe,
    openMidiMonitor,
    openAbout,
    setLocale: (loc) => { pianoRoll?.setLocale?.(loc); midiMon?.setLocale?.(loc); },
    destroy: () => { stopPlayback(); pianoRoll?.destroy?.(); probeDialog?.destroy?.(); midiMon?.destroy?.(); aboutDialog?.destroy?.(); },
  };
}
