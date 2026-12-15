import { createGlobalSettingsModal } from '@abdsynths/shared/components';

export function createEmulator1SettingsController(bridge, cb = {}) {
  let modal = null;
  const ensure = () => {
    if (!modal) {
      modal = createGlobalSettingsModal({
        locale: cb.getLocale?.() || 'es',
        getAudioSettings: () => bridge.getAudioMidiDevices?.(),
        getMidiDevices: () => bridge.getAudioMidiDevices?.(),
        onApplyAudio: (cfg) => bridge.setAudioMidiSettings?.(cfg),
        onToggleMidiInput: (cfg) => bridge.setAudioMidiSettings?.(cfg),
        onLocaleChange: (loc) => cb.onLocaleChange?.(loc),
        onSchemeChange: (sch) => cb.onSchemeChange?.(sch),
        onThemeFamilyChange: (fam) => cb.onThemeFamilyChange?.(fam),
      });
    }
    return modal;
  };
  return {
    open: () => ensure().open?.(),
    setLocale: (loc) => modal?.setLocale?.(loc),
    destroy: () => modal?.destroy?.(),
  };
}
