import { createGlobalSettingsModal } from '@abdsynths/shared/components';
import { createWorkspaceStorageDriver } from '@abdsynths/shared/utils/BanksStorage/index.js';

export function createEmulator1SettingsController(bridge, cb = {}) {
  const storageDriver = createWorkspaceStorageDriver({});
  let modal = null;
  let cachedAudio = { isStandalone: true, audioDevices: [], currentAudioDevice: 0, sampleRates: [44100, 48000], currentSampleRate: 48000, bufferSizes: [128, 256, 512], currentBufferSize: 256 };
  let cachedMidi = { isStandalone: true, inputs: [], outputs: [] };

  const refreshDevices = async () => {
    const dev = await bridge.getAudioMidiDevices?.().catch(() => null);
    if (!dev) return;
    cachedAudio = { ...cachedAudio, ...dev };
    const ports = Array.isArray(dev.midiInputPorts) ? dev.midiInputPorts : [];
    cachedMidi = {
      isStandalone: dev.isStandalone !== false,
      inputs: ports.map((p) => ({ id: String(p.name || p.index), name: String(p.name || `MIDI In ${p.index}`), enabled: true })),
      outputs: [],
    };
  };

  const ensure = () => {
    if (!modal) {
      modal = createGlobalSettingsModal({
        initialState: { locale: cb.getLocale?.() || 'es', colorScheme: 'dark', themeFamily: 'emulator1' },
        isNative: () => Boolean(bridge.isNative),
        sections: { workingDir: false, banksRoot: true },
        getBanksRootDir: () => storageDriver.getConfig?.(),
        pickBanksRootDir: () => storageDriver.pickBanksRootDir?.(),
        getAudioConfig: () => ({ ...cachedAudio }),
        getMidiDevices: () => cachedMidi,
        onAudioConfigChange: (cfg) => bridge.setAudioMidiSettings?.(cfg),
        onSelectMidiInput: (portId) => bridge.setAudioMidiSettings?.({ portId }),
        onRefreshMidi: () => { void refreshDevices().then(() => modal?.render?.()); },
        onLocaleChange: (loc) => cb.onLocaleChange?.(loc),
        onSchemeChange: (sch) => cb.onSchemeChange?.(sch),
        onThemeFamilyChange: (fam) => cb.onThemeFamilyChange?.(fam),
      });
    }
    return modal;
  };

  return {
    open: async () => { await refreshDevices(); ensure().open?.(); },
    setLocale: (loc) => modal?.syncFromHost?.({ locale: loc }),
    destroy: () => modal?.destroy?.(),
  };
}
