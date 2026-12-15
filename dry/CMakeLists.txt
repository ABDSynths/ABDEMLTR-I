cmake_minimum_required(VERSION 3.22)

if(APPLE AND NOT DEFINED CMAKE_OSX_ARCHITECTURES)
    set(CMAKE_OSX_ARCHITECTURES "x86_64;arm64" CACHE STRING "Build Universal Binary for macOS" FORCE)
endif()

project(ABDEMLTR_I VERSION 0.1.0 LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

if(MSVC)
    set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
endif()

set(ABDSHARED_BUILD_HARDWAREDRIVERS OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_BANKMANAGER OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_PLUGINWRAPPER ON CACHE BOOL "" FORCE)

add_subdirectory("${CMAKE_CURRENT_LIST_DIR}/../../ABDShared/Code" "${CMAKE_BINARY_DIR}/ABDShared_build")

set(E1_ROOT "${CMAKE_CURRENT_LIST_DIR}/..")
include("${E1_ROOT}/DspSources.cmake")

add_library(abdemltri_engine STATIC ${ABDEMLTRI_ADAPTER_SOURCES})
target_include_directories(abdemltri_engine PUBLIC
    "${CMAKE_CURRENT_LIST_DIR}/../../ABDShared/Code"
    "${CMAKE_CURRENT_LIST_DIR}/../../ABDShared/SDKs/choc"
)
if(MSVC)
    target_compile_options(abdemltri_engine PRIVATE /W4 /wd4324 /permissive- /Zc:__cplusplus /Zc:inline)
else()
    target_compile_options(abdemltri_engine PRIVATE -Wall -Wextra -Wpedantic)
endif()
target_link_libraries(abdemltri_engine PUBLIC
    ABDShared::Emulator1Synth
    ABDShared::StructuredRompler
    ABDShared::SynthEngines
    ABDShared::SynthCore
    ABDShared::DiagnosticProbe
    ABDShared::PluginWrapper
)

abd_add_synth_plugin(
    TARGET ABDEMLTR_I
    OUTPUT_NAME "ABDEMLTR-I"
    ENGINE_LIB abdemltri_engine
    WEBUI_DIST_DIR "${E1_ROOT}/WebUI/dist"
    WEBUI_SOURCE_DIR "${E1_ROOT}/WebUI"
    BUNDLE_IDENTIFIER "com.abdsynths.abdemltri"
    BUNDLE_VERSION "0.1.0"
    VST3_TUID "ABDE100000000001"
    AU_MANUFACTURER_NAME "ABD Synths"
    AU_MANUFACTURER_CODE "ABDS"
    AU_SUBTYPE_CODE "E181"
)

if(WIN32 AND TARGET ABDEMLTR_I_Standalone AND EXISTS "${E1_ROOT}/Assets/icons/abdemltri.rc")
    target_sources(ABDEMLTR_I_Standalone PRIVATE "${E1_ROOT}/Assets/icons/abdemltri.rc")
endif()

enable_testing()
add_executable(Emulator1PluginAdapterTests "${E1_ROOT}/Tests/Emulator1PluginAdapterTests.cpp")
target_link_libraries(Emulator1PluginAdapterTests PRIVATE abdemltri_engine)
target_compile_features(Emulator1PluginAdapterTests PRIVATE cxx_std_20)
add_test(NAME Emulator1PluginAdapterTests COMMAND Emulator1PluginAdapterTests)
