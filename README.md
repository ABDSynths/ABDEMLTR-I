# ABDEMLTR-I — E-mu Emulator I (1981) Clean-Room Sampler

Monotimbral Standalone, CLAP, VST3 & VST2 plugin built on `ABDShared::Emulator1Synth` and `ABDShared::PluginWrapper` (100 % JUCE-free).

## Features
- 8-voice companded sampler (Zero-Order Hold variable-rate 10-bit clock + analytic DAC-76 + 4-pole lowpass filter with 3-bit VCF control, `measured: false`).
- 29 hardware-authentic parameters (Lower/Upper Tune, Vibrato/Pitch Bend, per-half Sustain/Filter, A1-A3 Modes, B3 Backwards, Swap, Release Pedal, Doubling, Dynamic Allocation 5/3 vs 8/8, Channel Mask, Mix/Split).
- `.abdbank` v1/v2 bank loader + embedded Track 34 MIDI sequences (`Load Seq`, `Save .mid`, `DRAG .MID`) + Piano Roll (`Tools -> Piano Roll`, `Ctrl+P`) with multi-track `.mid` importer.
- Viewport-locked `100vh` UI with dedicated `emulator1` Dark/Light theme, `Ctrl+Z/Y` Undo/Redo, and 49-note keyboard (`@abdsynths/midi-keyb`).

## Build
```bat
pnpm install
pnpm --filter abdemltri run build
cmake -S dry -B build-dry
cmake --build build-dry --config Release
```
