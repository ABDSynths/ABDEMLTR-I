#include "Emulator1PluginAdapter.h"

#include <algorithm>
#include <cmath>
#include <cstring>

namespace abd::emulator1::plugin
{
namespace
{
using abd::plugin::kParamAutomatable;
using abd::plugin::kParamBoolean;
using abd::plugin::kParamStepped;

constexpr std::array<ParamEntry, Emulator1PluginEngine::kParamCount> kParams {{
    { "mixLevelDb",          "Mix Level",            "Output",               -60.0f, 0.0f,   0.0f,  kParamAutomatable },
    { "outputRouting",       "Output Routing",       "Output",               0.0f,   1.0f,   0.0f,  kParamAutomatable | kParamStepped },
    { "dynamicAllocation",   "Dynamic Allocation",   "Voice/System",         0.0f,   1.0f,   0.0f,  kParamAutomatable | kParamBoolean },
    { "tuneLowerCents",      "Lower Tune",           "Master Tune",          -100.f, 100.f,  0.0f,  kParamAutomatable },
    { "tuneUpperCents",      "Upper Tune",           "Master Tune",          -100.f, 100.f,  0.0f,  kParamAutomatable },
    { "pitchBendSemitones",  "Pitch Bend",           "Vibrato/Pitch",        -2.0f,  2.0f,   0.0f,  kParamAutomatable },
    { "vibratoRateHz",       "Vibrato Rate",         "Vibrato/Pitch",        0.5f,   12.0f,  5.0f,  kParamAutomatable },
    { "vibratoDepth",        "Vibrato Depth",        "Vibrato/Pitch",        0.0f,   1.0f,   0.0f,  kParamAutomatable },
    { "vibratoLowerEnable",  "Lower Vibrato",        "Vibrato/Pitch",        0.0f,   1.0f,   0.0f,  kParamAutomatable | kParamBoolean },
    { "vibratoUpperEnable",  "Upper Vibrato",        "Vibrato/Pitch",        0.0f,   1.0f,   0.0f,  kParamAutomatable | kParamBoolean },
    { "naturalReleaseLower", "Natural Release L",    "Release/Doubling",     0.0f,   1.0f,   0.0f,  kParamAutomatable | kParamBoolean },
    { "naturalReleaseUpper", "Natural Release U",    "Release/Doubling",     0.0f,   1.0f,   0.0f,  kParamAutomatable | kParamBoolean },
    { "releasePedalAssign",  "Release Pedal Assign", "Release/Doubling",     0.0f,   2.0f,   2.0f,  kParamAutomatable | kParamStepped },
    { "releasePedalDown",    "Release Pedal",        "Release/Doubling",     0.0f,   1.0f,   0.0f,  kParamAutomatable | kParamBoolean },
    { "doublingMode",        "Doubling Mode",        "Release/Doubling",     0.0f,   1.0f,   0.0f,  kParamAutomatable | kParamBoolean },
    { "channelMask",         "Channel Mask",         "Voice/System",         0.0f,   255.0f, 255.f, kParamAutomatable | kParamStepped },
    { "filterOffsetLower",   "Lower Filter Offset",  "Sustain/Filter Lower", 0.0f,   7.0f,   0.0f,  kParamAutomatable | kParamStepped },
    { "filterOffsetUpper",   "Upper Filter Offset",  "Sustain/Filter Upper", 0.0f,   7.0f,   0.0f,  kParamAutomatable | kParamStepped },
    { "startPointLower",     "Lower Start Point",    "Sustain/Filter Lower", 0.0f,   1.0f,   0.0f,  kParamAutomatable },
    { "loopLengthLower",     "Lower Loop Length",    "Sustain/Filter Lower", 0.0f,   1.0f,   1.0f,  kParamAutomatable },
    { "truncateLower",       "Lower Truncate",       "Sustain/Filter Lower", 0.0f,   1.0f,   1.0f,  kParamAutomatable },
    { "startPointUpper",     "Upper Start Point",    "Sustain/Filter Upper", 0.0f,   1.0f,   0.0f,  kParamAutomatable },
    { "loopLengthUpper",     "Upper Loop Length",    "Sustain/Filter Upper", 0.0f,   1.0f,   1.0f,  kParamAutomatable },
    { "truncateUpper",       "Upper Truncate",       "Sustain/Filter Upper", 0.0f,   1.0f,   1.0f,  kParamAutomatable },
    { "soundModeLower",      "Lower Mode",           "Modes (A/B)",          0.0f,   2.0f,   0.0f,  kParamAutomatable | kParamStepped },
    { "soundModeUpper",      "Upper Mode",           "Modes (A/B)",          0.0f,   2.0f,   0.0f,  kParamAutomatable | kParamStepped },
    { "backwardsLower",      "Lower Backwards",      "Modes (A/B)",          0.0f,   1.0f,   0.0f,  kParamAutomatable | kParamBoolean },
    { "backwardsUpper",      "Upper Backwards",      "Modes (A/B)",          0.0f,   1.0f,   0.0f,  kParamAutomatable | kParamBoolean },
    { "swapHalves",          "Swap Lower/Upper",     "Modes (A/B)",          0.0f,   1.0f,   0.0f,  kParamAutomatable | kParamBoolean },
}};

std::uint32_t groupIdFor(std::string_view g) noexcept
{
    if (g == "Master Tune") return 1u;
    if (g == "Vibrato/Pitch") return 2u;
    if (g == "Sustain/Filter Lower") return 3u;
    if (g == "Sustain/Filter Upper") return 4u;
    if (g == "Modes (A/B)") return 5u;
    if (g == "Release/Doubling") return 6u;
    if (g == "Voice/System") return 7u;
    return 8u;
}
} // namespace

Emulator1PluginEngine::Emulator1PluginEngine()
{
    groups_.addGroup({ 1u, "Master Tune", 0u });
    groups_.addGroup({ 2u, "Vibrato/Pitch", 0u });
    groups_.addGroup({ 3u, "Sustain/Filter Lower", 0u });
    groups_.addGroup({ 4u, "Sustain/Filter Upper", 0u });
    groups_.addGroup({ 5u, "Modes (A/B)", 0u });
    groups_.addGroup({ 6u, "Release/Doubling", 0u });
    groups_.addGroup({ 7u, "Voice/System", 0u });
    groups_.addGroup({ 8u, "Output", 0u });

    for (std::size_t i = 0; i < kParamCount; ++i)
    {
        const auto& p = kParams[i];
        const bool discrete = (p.flags & (kParamBoolean | kParamStepped)) != 0;
        descriptors_[i] = { static_cast<std::uint32_t>(i), p.key, p.name, p.group, p.minVal, p.maxVal, p.defVal, p.flags };
        paramStore_.registerSlot(abd::synth::FlatParamSlotMeta { p.key, p.minVal, p.maxVal, p.defVal, discrete });
        groups_.assignParam(static_cast<std::uint32_t>(i), groupIdFor(p.group));
    }
    engine_.attachWavePool(&wavePool_);
    engine_.prepare(48000.0, 512);
    probe_.prepare(48000.0);
    syncStoreFromEngine();
}

void Emulator1PluginEngine::prepare(double sampleRate, int maxBlockSize) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 48000.0;
    engine_.prepare(sampleRate_, maxBlockSize);
    probe_.setSampleRate(sampleRate_);
}

void Emulator1PluginEngine::reset() noexcept
{
    engine_.reset();
    probe_.reset();
    for (auto& s : scopeRing_) s.store(0.0f, std::memory_order_relaxed);
    scopeWritePos_.store(0u, std::memory_order_release);
    peakL_.store(0.0f, std::memory_order_relaxed);
    peakR_.store(0.0f, std::memory_order_relaxed);
}

const char* Emulator1PluginEngine::getEngineTypeId() const noexcept { return engine_.getEngineTypeId(); }
const char* Emulator1PluginEngine::getEngineDisplayName() const noexcept { return engine_.getEngineDisplayName(); }

const abd::engines::EngineControlInputDescriptor*
Emulator1PluginEngine::getControlInputDescriptors(std::size_t& outCount) const noexcept
{
    return engine_.getControlInputDescriptors(outCount);
}
void Emulator1PluginEngine::setControlInputs(const float* v, std::size_t n) noexcept { engine_.setControlInputs(v, n); }
void Emulator1PluginEngine::clearControlInputs() noexcept { engine_.clearControlInputs(); }
void Emulator1PluginEngine::setTransportContext(const abd::engines::EngineTransportContext& ctx) noexcept { engine_.setTransportContext(ctx); }

int Emulator1PluginEngine::getFactoryPresetCount() const noexcept { return engine_.getFactoryPresetCount(); }
const char* Emulator1PluginEngine::getFactoryPresetName(int i) const noexcept { return engine_.getFactoryPresetName(i); }
int Emulator1PluginEngine::getFactoryPresetCategory(int i) const noexcept { return engine_.getFactoryPresetCategory(i); }
bool Emulator1PluginEngine::loadFactoryPreset(int index) noexcept
{
    const bool ok = engine_.loadFactoryPreset(index);
    if (ok) syncStoreFromEngine();
    return ok;
}
const char* Emulator1PluginEngine::getCurrentPresetName() const noexcept { return engine_.getCurrentPresetName(); }

float Emulator1PluginEngine::getParamByIndex(std::uint32_t index) const noexcept { return paramStore_.getSlot(index); }

void Emulator1PluginEngine::setParamByIndex(std::uint32_t index, float value) noexcept
{
    if (index >= kParamCount || !std::isfinite(value)) return;
    const auto& d = descriptors_[index];
    const float clamped = std::clamp(value, d.minValue, d.maxValue);
    paramStore_.setSlot(index, clamped);
    (void)engine_.setParamByKey(d.key, clamped);
}

bool Emulator1PluginEngine::setParamByKey(std::string_view key, float value) noexcept
{
    if (!std::isfinite(value)) return false;
    const bool ok = engine_.setParamByKey(key, value);
    for (std::size_t i = 0; i < kParamCount; ++i)
    {
        if (key == descriptors_[i].key)
        {
            paramStore_.setSlot(i, std::clamp(value, descriptors_[i].minValue, descriptors_[i].maxValue));
            break;
        }
    }
    return ok;
}

bool Emulator1PluginEngine::getParamByKey(std::string_view key, float& outValue) const noexcept
{
    return engine_.getParamByKey(key, outValue);
}

void Emulator1PluginEngine::syncStoreFromEngine() noexcept
{
    for (std::size_t i = 0; i < kParamCount; ++i)
    {
        float v = descriptors_[i].defaultValue;
        if (engine_.getParamByKey(descriptors_[i].key, v))
            paramStore_.setSlot(i, std::clamp(v, descriptors_[i].minValue, descriptors_[i].maxValue));
    }
}

std::string Emulator1PluginEngine::serializeStateJson() const { return engine_.serializeStateJson(); }

bool Emulator1PluginEngine::deserializeStateJson(std::string_view jsonText)
{
    const bool ok = engine_.deserializeStateJson(jsonText);
    if (ok) syncStoreFromEngine();
    return ok;
}

void Emulator1PluginEngine::noteOn(int midiNote, float velocity01, float accent01) noexcept
{
    engine_.noteOn(std::clamp(midiNote, 0, 127), velocity01, accent01);
}

void Emulator1PluginEngine::noteOff(int midiNote) noexcept { engine_.noteOff(std::clamp(midiNote, 0, 127)); }
void Emulator1PluginEngine::allNotesOff() noexcept { engine_.allNotesOff(); }
void Emulator1PluginEngine::setSustainPedal(bool down) noexcept { engine_.setSustainPedal(down); }

void Emulator1PluginEngine::handleRawMidi(const std::uint8_t* data, std::size_t size) noexcept
{
    if (!data || size == 0) return;
    const std::uint8_t st = data[0] & 0xF0u;
    if (st == 0x90u && size >= 3)
    {
        if (data[2] > 0) noteOn(data[1] & 0x7Fu, static_cast<float>(data[2]) / 127.0f);
        else noteOff(data[1] & 0x7Fu);
    }
    else if (st == 0x80u && size >= 2) noteOff(data[1] & 0x7Fu);
    else if (st == 0xB0u && size >= 3)
    {
        const int cc = data[1] & 0x7Fu;
        const int val = data[2] & 0x7Fu;
        if (cc == 1) (void)setParamByKey("vibratoDepth", static_cast<float>(val) / 127.0f);
        else if (cc == 64) setSustainPedal(val >= 64);
        else if (cc == 120 || cc == 123) allNotesOff();
    }
    else if (st == 0xE0u && size >= 3)
    {
        const int v14 = (data[1] & 0x7Fu) | ((data[2] & 0x7Fu) << 7);
        const float norm = (static_cast<float>(v14) - 8192.0f) / 8192.0f;
        (void)setParamByKey("pitchBendSemitones", std::clamp(norm * 2.0f, -2.0f, 2.0f));
    }
}

std::uint32_t Emulator1PluginEngine::getTailSamples() const noexcept
{
    return static_cast<std::uint32_t>(std::max(1.0, sampleRate_) * 4.0);
}

bool Emulator1PluginEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
{
    if (!outL || numSamples <= 0) return false;
    float* right = outR ? outR : outL;
    std::fill(outL, outL + numSamples, 0.0f);
    if (right != outL) std::fill(right, right + numSamples, 0.0f);

    UiCommand cmd {};
    while (uiCmdQueue_.pop(cmd))
    {
        if (cmd.type == 2) engine_.allNotesOff();
        else if (cmd.type == 3) (void)setParamByKey("pitchBendSemitones", std::clamp(cmd.value * 2.0f, -2.0f, 2.0f));
        else if (cmd.type == 4) (void)setParamByKey("vibratoDepth", std::clamp(cmd.value, 0.0f, 1.0f));
        else if (cmd.type == 5) engine_.setSustainPedal(cmd.down);
        else if (cmd.type == 6 && cmd.value > 10.0f)
            engine_.setTransportContext({ static_cast<double>(cmd.value), 0.0f, 0.0f, 0.0f, 0.0f });
    }

    const bool active = engine_.renderBlock(outL, right, numSamples);
    const bool probeOn = probe_.isEnabled();
    if (probeOn)
    {
        for (int i = 0; i < numSamples; ++i)
        {
            const float s = probe_.nextSample();
            outL[i] += s;
            right[i] += s;
        }
    }

    float pkL = 0.0f, pkR = 0.0f;
    std::uint32_t wp = scopeWritePos_.load(std::memory_order_relaxed);
    for (int i = 0; i < numSamples; ++i)
    {
        pkL = std::max(pkL, std::fabs(outL[i]));
        pkR = std::max(pkR, std::fabs(right[i]));
        scopeRing_[wp % kScopeSize].store(0.5f * (outL[i] + right[i]), std::memory_order_relaxed);
        ++wp;
    }
    scopeWritePos_.store(wp, std::memory_order_release);
    peakL_.store(pkL, std::memory_order_relaxed);
    peakR_.store(pkR, std::memory_order_relaxed);
    return active || probeOn;
}

} // namespace abd::emulator1::plugin

namespace abd::plugin
{

const PluginDescriptor& getPluginDescriptor()
{
    static const PluginDescriptor kDesc {
        "com.abdsynths.abdemltri",
        "ABDEMLTR-I",
        "ABD Synths",
        "https://abdsynths.com",
        "0.1.0",
        "E-mu Emulator I (1981) Clean-Room Companded Sampler",
        'E181',
        1280,
        800,
        true,
        true,
        0u,
    };
    return kDesc;
}

std::unique_ptr<IPluginEngine> createPluginEngine()
{
    return std::make_unique<abd::emulator1::plugin::Emulator1PluginEngine>();
}

} // namespace abd::plugin
