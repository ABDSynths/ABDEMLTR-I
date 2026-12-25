#pragma once

#include "DiagnosticProbe/DiagnosticSignalProbe.h"
#include "PluginWrapper/IPluginEngine.h"
#include "PluginWrapper/ParamGrouping.h"
#include "PluginWrapper/PluginEngineBase.h"
#include "PluginWrapper/SpscQueue.h"
#include "SynthCore/FlatParamStore.h"
#include "SynthEngines/Emulator1/Emulator1BankLoader.h"
#include "SynthEngines/Emulator1/Emulator1SoundEngine.h"
#include "SynthEngines/StructuredRompler/RomplerBankIndex.h"
#include "SynthEngines/StructuredRompler/RomplerWavePool.h"

#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <string>
#include <string_view>

namespace abd::emulator1::plugin
{

struct ParamEntry
{
    const char* key;
    const char* name;
    const char* group;
    float minVal;
    float maxVal;
    float defVal;
    std::uint32_t flags;
};

struct UiCommand
{
    int type { 0 }; // 2=allNotesOff, 3=pitchBend, 4=modWheel, 5=sustainPedal, 6=tempoBpm
    float value { 0.0f };
    bool down { false };
};

class Emulator1PluginEngine final : public abd::plugin::PluginEngineBase
{
public:
    static constexpr std::size_t kParamCount = 29;
    static constexpr std::size_t kScopeSize = 128;

    Emulator1PluginEngine();
    ~Emulator1PluginEngine() override = default;

    void prepare(double sampleRate, int maxBlockSize) noexcept override;
    void reset() noexcept override;

    [[nodiscard]] const char* getEngineTypeId() const noexcept override;
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override;
    [[nodiscard]] bool supportsDrumMode() const noexcept override { return false; }

    [[nodiscard]] const abd::engines::EngineControlInputDescriptor* getControlInputDescriptors(
        std::size_t& outCount) const noexcept override;
    void setControlInputs(const float* valuesByDestId, std::size_t arraySize) noexcept override;
    void clearControlInputs() noexcept override;
    void setTransportContext(const abd::engines::EngineTransportContext& ctx) noexcept override;

    [[nodiscard]] int getFactoryPresetCount() const noexcept override;
    [[nodiscard]] const char* getFactoryPresetName(int index) const noexcept override;
    [[nodiscard]] int getFactoryPresetCategory(int index) const noexcept override;
    [[nodiscard]] bool loadFactoryPreset(int index) noexcept override;
    [[nodiscard]] const char* getCurrentPresetName() const noexcept override;

    [[nodiscard]] std::size_t getParamCount() const noexcept override { return kParamCount; }
    [[nodiscard]] const abd::plugin::ParamDescriptor* getParamDescriptors() const noexcept override { return descriptors_.data(); }
    [[nodiscard]] float getParamByIndex(std::uint32_t index) const noexcept override;
    void setParamByIndex(std::uint32_t index, float value) noexcept override;
    bool setParamByKey(std::string_view key, float value) noexcept override;
    [[nodiscard]] bool getParamByKey(std::string_view key, float& outValue) const noexcept override;

    [[nodiscard]] std::string serializeStateJson() const override;
    bool deserializeStateJson(std::string_view jsonText) override;

    void noteOn(int midiNote, float velocity01, float accent01 = 0.0f) noexcept override;
    void noteOff(int midiNote) noexcept override;
    void allNotesOff() noexcept override;
    void setSustainPedal(bool down) noexcept override;
    void handleRawMidi(const std::uint8_t* data, std::size_t size) noexcept override;
    [[nodiscard]] std::uint32_t getTailSamples() const noexcept override;
    bool renderBlock(float* outL, float* outR, int numSamples) noexcept override;

    [[nodiscard]] std::string getTelemetryJson() const override;
    std::string handleCustomBridgeCall(std::string_view method, std::string_view argsJson) override;

    bool mountBankFromMemory(const std::uint8_t* data, std::size_t size, std::string* outError = nullptr);

private:
    void syncStoreFromEngine() noexcept;

    abd::emulator1::Emulator1SoundEngine engine_ {};
    abd::rompler::RomplerWavePool wavePool_ {};
    abd::rompler::RomplerBankIndex bankIndex_ {};
    abd::synth::DiagnosticSignalProbe probe_ {};
    abd::synth::FlatParamStore<kParamCount> paramStore_ {};
    std::array<abd::plugin::ParamDescriptor, kParamCount> descriptors_ {};
    abd::plugin::ParamGroupRegistry groups_ {};
    abd::plugin::SpscQueue<UiCommand, 64> uiCmdQueue_ {};
    std::array<std::atomic<float>, kScopeSize> scopeRing_ {};
    std::atomic<std::uint32_t> scopeWritePos_ { 0 };
    std::atomic<float> peakL_ { 0.0f };
    std::atomic<float> peakR_ { 0.0f };
    double sampleRate_ { 48000.0 };
    std::string loadedBankPath_ {};
};

} // namespace abd::emulator1::plugin
