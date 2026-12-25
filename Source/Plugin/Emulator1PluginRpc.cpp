#include "Emulator1PluginAdapter.h"

#include <choc/text/choc_JSON.h>

#include <algorithm>
#include <sstream>
#include <string>
#include <string_view>
#include <vector>

namespace abd::emulator1::plugin
{
namespace
{
std::vector<std::uint8_t> decodeBase64(std::string_view b64)
{
    static constexpr int kInv[256] = {
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,62,-1,-1,-1,63,52,53,54,55,56,57,58,59,60,61,-1,-1,-1,-1,-1,-1,
        -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,-1,-1,-1,-1,-1,
        -1,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1
    };
    std::vector<std::uint8_t> out;
    out.reserve((b64.size() * 3) / 4);
    int val = 0, valb = -8;
    for (unsigned char c : b64)
    {
        const int d = kInv[c];
        if (d == -1) continue;
        val = (val << 6) + d;
        valb += 6;
        if (valb >= 0) { out.push_back(static_cast<std::uint8_t>((val >> valb) & 0xFF)); valb -= 8; }
    }
    return out;
}
} // namespace

bool Emulator1PluginEngine::mountBankFromMemory(const std::uint8_t* data, std::size_t size, std::string* outError)
{
    if (!data || size == 0) { if (outError) *outError = "Empty bank buffer"; return false; }
    if (!bankIndex_.indexFromMemory(data, size)) { if (outError) *outError = "Invalid .abdbank archive"; return false; }
    engine_.releaseActiveWaves();
    Emulator1LoadReport rep {};
    const bool ok = Emulator1BankLoader::load(bankIndex_, wavePool_, engine_, &rep);
    if (ok) syncStoreFromEngine();
    else if (outError && rep.error) *outError = rep.error;
    return ok;
}

std::string Emulator1PluginEngine::getTelemetryJson() const
{
    const std::uint32_t wp = scopeWritePos_.load(std::memory_order_acquire);
    std::ostringstream os;
    os << "{\"peakL\":" << peakL_.load(std::memory_order_relaxed)
       << ",\"peakR\":" << peakR_.load(std::memory_order_relaxed)
       << ",\"voices\":" << engine_.getActiveVoiceCount()
       << ",\"cutoffHz\":" << engine_.getLastCutoffHz()
       << ",\"scope\":[";
    for (std::size_t i = 0; i < kScopeSize; ++i)
    {
        if (i > 0) os << ',';
        os << scopeRing_[(wp + i) % kScopeSize].load(std::memory_order_relaxed);
    }
    os << "]}";
    return os.str();
}

std::string Emulator1PluginEngine::handleCustomBridgeCall(std::string_view method, std::string_view argsJson)
{
    choc::value::Value args;
    bool parsed = false;
    try { if (!argsJson.empty()) { args = choc::json::parse(argsJson); parsed = true; } }
    catch (...) { parsed = false; }

    if (method == "getParamGroups" && groups_.validate())
        return std::string("{\"groupCount\":") + std::to_string(groups_.groups().size()) + "}";

    if (method == "loadFactoryPreset")
    {
        if (!parsed || !args.isObject()) return "{\"ok\":false}";
        const int idx = static_cast<int>(args["index"].getWithDefault<double>(0));
        return loadFactoryPreset(idx) ? serializeStateJson() : "{\"ok\":false}";
    }
    if (method == "setStateJson")
    {
        if (!parsed || !args.isObject()) return "{\"ok\":false}";
        return deserializeStateJson(args["stateJson"].getWithDefault<std::string>("")) ? "{\"ok\":true}" : "{\"ok\":false}";
    }
    if (method == "getStateJson" || method == "getSynthState") return serializeStateJson();

    if (method == "setParamByKey")
    {
        if (!parsed || !args.isObject()) return "{\"ok\":false}";
        const std::string key = args["key"].getWithDefault<std::string>("");
        const float val = static_cast<float>(args["value"].getWithDefault<double>(0.0));
        return setParamByKey(key, val) ? "{\"ok\":true}" : "{\"ok\":false}";
    }
    if (method == "getParamByKey")
    {
        if (!parsed || !args.isObject()) return "{\"ok\":false}";
        float val = 0.0f;
        if (!getParamByKey(args["key"].getWithDefault<std::string>(""), val)) return "{\"ok\":false}";
        std::ostringstream os;
        os << "{\"ok\":true,\"value\":" << val << "}";
        return os.str();
    }
    if (method == "allNotesOff") { uiCmdQueue_.push({ 2, 0.0f, false }); return "{\"ok\":true}"; }
    if (method == "setPitchBend")
    {
        if (!parsed || !args.isObject()) return "{\"ok\":false}";
        uiCmdQueue_.push({ 3, std::clamp(static_cast<float>(args["value"].getWithDefault<double>(0.0)), -1.0f, 1.0f), false });
        return "{\"ok\":true}";
    }
    if (method == "setModWheel")
    {
        if (!parsed || !args.isObject()) return "{\"ok\":false}";
        uiCmdQueue_.push({ 4, std::clamp(static_cast<float>(args["value"].getWithDefault<double>(0.0)), 0.0f, 1.0f), false });
        return "{\"ok\":true}";
    }
    if (method == "setSustainPedal")
    {
        if (!parsed || !args.isObject()) return "{\"ok\":false}";
        uiCmdQueue_.push({ 5, 0.0f, args["down"].getWithDefault<bool>(false) });
        return "{\"ok\":true}";
    }
    if (method == "setTransportBpm")
    {
        if (!parsed || !args.isObject()) return "{\"ok\":false}";
        uiCmdQueue_.push({ 6, static_cast<float>(args["bpm"].getWithDefault<double>(120.0)), false });
        return "{\"ok\":true}";
    }
    if (method == "setDiagnosticProbe")
    {
        if (!parsed || !args.isObject()) return "{\"ok\":false}";
        const bool en = args["enabled"].getWithDefault<bool>(false);
        const double fq = std::clamp(args["freqHz"].getWithDefault<double>(440.0), 20.0, 20000.0);
        const float lvl = std::clamp(static_cast<float>(args["level"].getWithDefault<double>(0.25)), 0.0f, 1.0f);
        const int wf = std::clamp(static_cast<int>(args["waveform"].getWithDefault<double>(0)), 0, 3);
        probe_.setInjectionPoint(en ? 1 : 0);
        probe_.setFrequencyHz(static_cast<float>(fq));
        probe_.setLevel(lvl);
        probe_.setWaveform(static_cast<abd::synth::ProbeWaveform>(wf));
        return "{\"ok\":true}";
    }
    if (method == "loadAbdbankBase64")
    {
        if (!parsed || !args.isObject()) return "{\"ok\":false}";
        const std::string b64 = args["base64"].getWithDefault<std::string>("");
        const auto bytes = decodeBase64(b64);
        std::string err;
        if (!mountBankFromMemory(bytes.data(), bytes.size(), &err))
            return std::string("{\"ok\":false,\"error\":\"") + err + "\"}";
        return serializeStateJson();
    }
    return "{\"ok\":false,\"error\":\"unknown_method\"}";
}

} // namespace abd::emulator1::plugin
