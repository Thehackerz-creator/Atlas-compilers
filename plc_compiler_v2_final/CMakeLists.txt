cmake_minimum_required(VERSION 3.16)
project(plc_compiler VERSION 2.0 LANGUAGES C)

set(CMAKE_C_STANDARD 99)
set(CMAKE_C_STANDARD_REQUIRED ON)
set(CMAKE_C_EXTENSIONS OFF)

option(PLC_BUILD_TESTS "Build the formal test suite" ON)

set(PLC_COMMON_SOURCES
    src/cli/logger.c
    src/core/lexer.c
    src/core/parser.c
    src/core/symtable.c
    src/core/semantic.c
    src/core/compiler.c
    src/core/gc.c
    src/core/optimizer.c
    src/diagnostics/diagnostics.c
    src/security/security.c
    src/safety/safety.c
    src/targets/codegen.c
    src/targets/export_plcopen.c
    src/targets/st_gen.c
    src/targets/translator.c
)

function(plc_configure_target target)
    target_include_directories(${target} PRIVATE src/core src/cli src/safety src/targets src/diagnostics src/security)
    if(MSVC)
        target_compile_definitions(${target} PRIVATE _CRT_SECURE_NO_WARNINGS)
        target_compile_options(${target} PRIVATE /W4)
    else()
        target_compile_options(${target} PRIVATE -Wall -Wextra -Wpedantic)
        target_link_libraries(${target} PRIVATE m)
    endif()
endfunction()

add_library(plc_compiler_core STATIC ${PLC_COMMON_SOURCES})
target_include_directories(plc_compiler_core PUBLIC src/core src/cli src/safety src/targets src/diagnostics src/security)
if(MSVC)
    target_compile_definitions(plc_compiler_core PRIVATE _CRT_SECURE_NO_WARNINGS)
    target_compile_options(plc_compiler_core PRIVATE /W4)
else()
    target_compile_options(plc_compiler_core PRIVATE -Wall -Wextra -Wpedantic)
    target_link_libraries(plc_compiler_core PUBLIC m)
endif()

add_executable(plc_compiler src/cli/main.c)
target_link_libraries(plc_compiler PRIVATE plc_compiler_core)
plc_configure_target(plc_compiler)

add_executable(plc_compiler_debug src/cli/main.c)
target_link_libraries(plc_compiler_debug PRIVATE plc_compiler_core)
target_compile_definitions(plc_compiler_debug PRIVATE DEBUG)
if(MSVC)
    target_compile_options(plc_compiler_debug PRIVATE /Zi)
else()
    target_compile_options(plc_compiler_debug PRIVATE -g -O0)
endif()
plc_configure_target(plc_compiler_debug)

add_executable(stress_gen tools/stress_gen.c)
plc_configure_target(stress_gen)

if(PLC_BUILD_TESTS)
    enable_testing()

    add_executable(test_runner tests/test_suite.c)
    target_link_libraries(test_runner PRIVATE plc_compiler_core)
    target_compile_definitions(test_runner PRIVATE DEBUG)
    if(NOT MSVC)
        target_compile_options(test_runner PRIVATE -g -O0)
    endif()
    plc_configure_target(test_runner)

    add_test(NAME formal_test COMMAND test_runner)
endif()
