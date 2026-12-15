import { EMULATOR1_FACTORY_PRESETS, EMULATOR1_PARAM_SPECS } from '@abdsynths/shared/components/synth-engines';
import { encodeNotesToMidiBytes } from '@abdsynths/shared/components';

const DEFAULTS = Object.fromEntries(EMULATOR1_PARAM_SPECS.map((p) => [p.key, p.defaultValue]));

function arrayBufferToBase64(buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < u8.length; i += 0x4000) bin += String.fromCharCode(...u8.subarray(i, Math.min(i + 0x4000, u8.length)));
  return btoa(bin);
}

function parseAbdbankSequences(buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const dec = new TextDecoder();
  const midis = new Map();
  let manifest = null;
  let off = 0;
  while (off + 30 <= u8.length && dv.getUint32(off, true) === 0x04034b50) {
    const m = dv.getUint16(off + 8, true);
    const sz = dv.getUint32(off + 18, true);
    const nl = dv.getUint16(off + 26, true);
    const xl = dv.getUint16(off + 28, true);
    const dOff = off + 30 + nl + xl;
    if (off + 30 + nl > u8.length || dOff + sz > u8.length) break;
    const name = dec.decode(u8.subarray(off + 30, off + 30 + nl)).replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase();
    if (m === 0 && (name === 'manifest.json' || name.endsWith('/manifest.json'))) {
      try { manifest = JSON.parse(dec.decode(u8.subarray(dOff, dOff + sz))); } catch { /* ignore */ }
    } else if (m === 0 && name.endsWith('.mid') && sz > 0) {
      midis.set(name, u8.slice(dOff, dOff + sz));
    }
    off = dOff + sz;
  }
  const seqs = Array.isArray(manifest?.sequences)
    ? manifest.sequences.map((s, idx) => {
        const mp = String(s?.midiPath || '').replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase();
        return {
          id: String(s?.id || `seq_${idx + 1}`), name: String(s?.name || `Seq ${idx + 1}`),
          bpm: Number(s?.bpm || 120), ppq: Number(s?.ppq || 96), bars: Number(s?.bars || 1),
          partKind: s?.partKind === 'drum' ? 'drum' : 'chromatic',
          notes: Array.isArray(s?.notes) ? s.notes : [],
          ...(mp && midis.has(mp) ? { midiBytes: midis.get(mp) } : {}),
        };
      })
    : [];
  return { name: String(manifest?.bankName || ''), seqs };
}

export function createEmulator1Bridge(callbacks = {}) {
  const listeners = new Set();
  const state = { ...DEFAULTS };
  let presetName = EMULATOR1_FACTORY_PRESETS[0]?.name || 'E1 Warm Organ (Init)';
  let bankSequences = [];
  let bankIndexList = null;

  const nativeBridge = () => (typeof window !== 'undefined' ? window.__ABD_BRIDGE__ : null);
  const rpc = async (method, args = {}) => {
    const nb = nativeBridge();
    if (nb && typeof nb.call === 'function') return nb.call(method, args);
    return null;
  };
  const emit = (ev) => listeners.forEach((fn) => fn(ev));

  const api = {
    getDescriptor: () => ({
      typeId: 'emulator1_synth', displayName: 'E-mu Emulator I (1981)',
      supportsDrumMode: false, supportsBankArchives: true, libraryMode: 'sampler',
    }),
    getState: () => ({ ...state }),
    getParam: (k) => (Object.prototype.hasOwnProperty.call(state, k) ? state[k] : 0),
    setParam(key, value) {
      if (!Number.isFinite(value)) return;
      state[key] = value;
      nativeBridge()?.setParameterByKey?.(key, value) ?? void rpc('setParamByKey', { key, value });
      emit({ type: 'paramChanged', key, value });
    },
    getPresetName: () => presetName,
    listFactoryPresets: () => EMULATOR1_FACTORY_PRESETS.map((p) => p.name),
    loadFactoryPreset(idx) {
      const p = EMULATOR1_FACTORY_PRESETS[idx] || EMULATOR1_FACTORY_PRESETS[0];
      if (!p) return false;
      Object.assign(state, DEFAULTS, p);
      delete state.name;
      presetName = p.name;
      void rpc('loadFactoryPreset', { index: idx });
      emit({ type: 'presetLoaded' });
      return true;
    },
    initPatch() { return api.loadFactoryPreset(0); },
    noteOn: (n, v = 0.8) => nativeBridge()?.noteOn?.(n, v),
    noteOff: (n) => nativeBridge()?.noteOff?.(n),
    allNotesOff: () => { nativeBridge()?.allNotesOff?.(); void rpc('allNotesOff'); },
    setPitchBend: (v) => void rpc('setPitchBend', { value: v }),
    setModWheel: (v) => void rpc('setModWheel', { value: v }),
    setSustainPedal: (d) => void rpc('setSustainPedal', { down: Boolean(d) }),
    setDiagnosticProbe: (opts) => rpc('setDiagnosticProbe', opts),
    getBankSequences: () => bankSequences,
    loadBankSequence: (seq) => callbacks.onLoadBankSequence?.(seq),
    saveBankSequenceMidi(seq) {
      const bytes = seq?.midiBytes instanceof Uint8Array ? seq.midiBytes : encodeNotesToMidiBytes(seq?.notes || [], seq?.name || 'Seq', seq?.bpm || 120, seq?.ppq || 96);
      const blob = new Blob([bytes], { type: 'audio/midi' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `${String(seq?.name || 'emulator1_seq').replace(/[^a-zA-Z0-9_-]+/g, '_')}.mid`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    async listBrowserSources() {
      const sources = [{ id: 'factory', label: 'Factory Presets', kind: 'factory', count: EMULATOR1_FACTORY_PRESETS.length, isLoaded: true }];
      if (!bankIndexList && typeof fetch === 'function') {
        try {
          const r = await fetch('/banks/index.json');
          if (r.ok) bankIndexList = await r.json();
        } catch { bankIndexList = []; }
      }
      for (const b of bankIndexList || []) {
        if (Array.isArray(b.compatibleEngines) && !b.compatibleEngines.includes('emulator1_synth')) continue;
        sources.push({ id: `abdbank:${b.filename}`, label: b.name || b.filename, kind: 'sampler', filename: b.filename, isLoaded: false });
      }
      return sources;
    },
    async listBrowserItems(sourceId = 'factory') {
      if (sourceId === 'factory' || sourceId === 'all') {
        return EMULATOR1_FACTORY_PRESETS.map((p, idx) => ({ id: `factory:${idx}`, sourceId: 'factory', name: p.name, categoryId: 0, playMode: 'chromatic', factoryIndex: idx }));
      }
      return [];
    },
    selectBrowserItem(item) {
      if (typeof item?.factoryIndex === 'number') return api.loadFactoryPreset(item.factoryIndex);
      return false;
    },
    async importBankArchive(fileName, buf) {
      const parsed = parseAbdbankSequences(buf);
      bankSequences = parsed.seqs;
      if (parsed.name) presetName = parsed.name;
      else presetName = fileName.replace(/\.abdbank$/i, '');
      const res = await rpc('loadAbdbankBase64', { base64: arrayBufferToBase64(buf) });
      if (typeof res === 'string') {
        try { Object.assign(state, JSON.parse(res)); } catch { /* ignore */ }
      }
      emit({ type: 'presetLoaded' });
      return true;
    },
    getAudioMidiDevices: () => rpc('getAudioMidiDevices'),
    setAudioMidiSettings: (cfg) => rpc('setAudioMidiSettings', cfg),
    getTelemetry: () => rpc('getTelemetry'),
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    onStateChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
  return api;
}
