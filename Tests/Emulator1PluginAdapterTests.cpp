#include "../Source/Plugin/Emulator1PluginAdapter.h"

#include <array>
#include <cmath>
#include <cstdio>

namespace
{
int gPass = 0, gFail = 0;
void check(bool cond, const char* msg)
{
    if (cond) { ++gPass; std::printf("  [PASS] %s\n", msg); }
    else { ++gFail; std::printf("  [FAIL] %s\n", msg); }
}
} // namespace

int main()
{
    std::printf("=== ABDEMLTR-I PluginAdapter Tests ===\n");
    using abd::emulator1::plugin::Emulator1PluginEngine;
    Emulator1PluginEngine eng;
    eng.prepare(48000.0, 256);

    check(eng.getParamCount() == 29, "1. Exposes 29 hardware-authentic parameters");
    eng.setParamByIndex(0, -6.0f);
    check(std::abs(eng.getParamByIndex(0) + 6.0f) < 0.01f,
          "2. O(1) FlatParamStore setParamByIndex / getParamByIndex works");

    check(eng.loadFactoryPreset(1), "3. Factory preset 1 loads");
    const std::string json = eng.serializeStateJson();
    Emulator1PluginEngine eng2;
    eng2.prepare(48000.0, 256);
    check(eng2.deserializeStateJson(json), "4. DAW state JSON round-trip succeeds");

    eng2.noteOn(48, 0.9f);
    std::array<float, 256> l{}, r{};
    check(eng2.renderBlock(l.data(), r.data(), 256), "5. renderBlock produces audio on noteOn");
    float pk = 0.0f;
    for (float s : l) pk = std::max(pk, std::fabs(s));
    check(pk > 0.002f && std::isfinite(pk), "6. Output audio is finite and non-silent");

    const std::string grp = eng2.handleCustomBridgeCall("getParamGroups", "{}");
    check(grp.find("\"groupCount\":8") != std::string::npos, "7. ParamGroupTree has 8 valid groups");

    std::printf("Summary: %d passed, %d failed\n", gPass, gFail);
    return gFail == 0 ? 0 : 1;
}
