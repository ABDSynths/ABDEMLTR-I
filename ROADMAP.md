# ABDEMLTR-I — Roadmap

## Phase 0: Infrastructure & Theme [DONE]
- `pnpm-workspace.yaml`, `package.json`, `vite.config.js`, icons, `emulator1` Dark/Light themes.

## Phase 1: C++20 PluginWrapper & Native Build [IN PROGRESS]
- `Emulator1PluginAdapter` (29 params, `.abdbank` v1/v2 loader, `choc::json` state, `DiagnosticSignalProbe`).
- `dry/CMakeLists.txt` (`CLAP`, `VST3`, `VST2`, `Standalone`) + `ctest` + `pluginval --strictness-level 10`.

## Phase 2: Standalone WebUI & Tools [IN PROGRESS]
- `SynthNavBar` with `Tools -> Piano Roll`, `Top LCD Bar`, `createEmulator1EnginePanel`, `@abdsynths/midi-keyb`.
