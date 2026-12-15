# Handoff Document — ABDEMLTR-I

## What Was Done
- Created `ABDEMLTR-I` in `pnpm-workspace.yaml` with zero-copy `@abdsynths/shared`, `@abdsynths/midi-keyb`, and `@abdsynths/bank-manager-workspace`.
- Added `emulator1` Dark/Light theme family to `ABDShared/Assets/styles/themes/` and `themeCatalog.js`.
- Implemented `Emulator1PluginAdapter` (`IPluginEngine` + `PluginWrapper`), `dry/CMakeLists.txt`, `Tests/Emulator1PluginAdapterTests.cpp`, and WebUI shell.

## Architecture Decisions
- Monotimbral standalone/plugin architecture using `ABDShared::PluginWrapper` (`ADR-010`, JUCE-free).
- Reuses `ABDShared::Emulator1Synth` directly as single source of truth.
