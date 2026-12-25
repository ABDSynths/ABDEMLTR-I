cmake_minimum_required(VERSION 3.22)
project(ABDEMLTR_I VERSION 0.1.0 LANGUAGES C CXX)

if(MSVC)
    set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
endif()

if(DEFINED ENV{ABDSHARED_CODE_DIR} AND NOT DEFINED ABDSHARED_CODE_DIR)
    set(ABDSHARED_CODE_DIR "$ENV{ABDSHARED_CODE_DIR}")
endif()
if(NOT DEFINED ABDSHARED_CODE_DIR)
    set(ABDSHARED_CODE_DIR "${CMAKE_CURRENT_LIST_DIR}/../../ABDShared/Code")
endif()
set(ABDSHARED_CODE_DIR "${ABDSHARED_CODE_DIR}" CACHE PATH "Path to ABDShared Code directory")

include("${ABDSHARED_CODE_DIR}/PluginWrapper/PluginWrapper.cmake")
abd_init_dry_project()
add_subdirectory("${ABDSHARED_CODE_DIR}" "${CMAKE_BINARY_DIR}/ABDShared_build")
include("${ABDSHARED_CODE_DIR}/PluginWrapper/SynthFactory.cmake")

set(E1_ROOT "${CMAKE_CURRENT_LIST_DIR}/..")
include("${E1_ROOT}/DspSources.cmake")

abd_declare_synth_engine(
    TARGET abdemltri_engine
    ROOT_DIR "${E1_ROOT}"
    SOURCES ${ABDEMLTRI_ADAPTER_SOURCES}
    LINK_LIBS ABDShared::Emulator1Synth ABDShared::StructuredRompler ABDShared::SynthEngines ABDShared::SynthCore ABDShared::DiagnosticProbe ABDShared::PluginWrapper
)

abd_declare_synth_plugin_from_manifest(
    TARGET ABDEMLTR_I
    ROOT_DIR "${E1_ROOT}"
    ENGINE_LIB abdemltri_engine
    VERSION "0.1.0"
)

enable_testing()
abd_add_synth_headless_test(
    NAME Emulator1PluginAdapterTests
    ROOT_DIR "${E1_ROOT}"
    SOURCES "${E1_ROOT}/Tests/Emulator1PluginAdapterTests.cpp"
    LINK_LIBS abdemltri_engine
)
abd_add_synth_tier1_gate(
    TARGET ABDEMLTR_I_Tier1Gate
    PLUGIN_TARGET ABDEMLTR_I
    ENGINE_LIB abdemltri_engine
    GOLDEN_FILE "${E1_ROOT}/Tests/fixtures/golden_audio.json"
)
