import { describe, expect, it, vi } from 'vitest';
import { buildEmulator1NavMenus } from '../WebUI/src/ui/navBarSetup.js';
import { createEmulator1Bridge } from '../WebUI/src/bridge/emulator1Bridge.js';
import { getThemeFamily } from '@abdsynths/shared/components';

describe('ABDEMLTR-I Standalone', () => {
  it('registers emulator1 theme family with dark and light variants', () => {
    const fam = getThemeFamily('emulator1');
    expect(fam).toBeTruthy();
    expect(fam?.darkId).toBe('emulator1-dark');
    expect(fam?.lightId).toBe('emulator1-light');
  });

  it('includes Tools -> Piano Roll and Keyboard toggle in nav menus', () => {
    const menus = buildEmulator1NavMenus();
    const tools = menus.find((m) => m.name === 'Tools');
    expect(tools).toBeTruthy();
    expect(tools?.items.some((i) => i.action === 'pianoRoll')).toBe(true);
    expect(tools?.items.some((i) => i.action === 'toggleKeyboard')).toBe(true);
  });

  it('bridge exposes 29 real parameters and loads factory presets', () => {
    const onLoadSeq = vi.fn();
    const bridge = createEmulator1Bridge({ onLoadBankSequence: onLoadSeq });
    const state = bridge.getState();
    expect(Object.keys(state).length).toBe(29);
    expect(bridge.loadFactoryPreset(1)).toBe(true);
    expect(bridge.getPresetName()).toBe('E1 Vibrato Split (Init)');
    bridge.loadBankSequence({ name: 'Test', notes: [] });
    expect(onLoadSeq).toHaveBeenCalledTimes(1);
  });
});
