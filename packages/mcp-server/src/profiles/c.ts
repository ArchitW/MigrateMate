import type { ProfileDefinition } from "./types.js";

/**
 * C ecosystem profile (.c, .h) with static `#include` dependency extraction and
 * language-standard detection (`-std=c99`, `CMAKE_C_STANDARD`, `compile_commands.json`).
 *
 * Limitation: C++ sources may be labelled by file extension, but full C++
 * semantics (namespaces, templates, `using` declarations) are out of scope.
 * C seam heuristics are not implemented yet.
 */
export const cProfile = {
  id: "c",
  label: "C",
  manifests: ["Makefile", "CMakeLists.txt", "meson.build", "configure.ac", "compile_commands.json"],
  runtimeVersionSources: [
    "compile_commands.json -std",
    "Makefile -std",
    "CMakeLists.txt CMAKE_C_STANDARD",
    "meson.build c_std"
  ],
  testRunnerHints: ["CTest", "Unity", "CMocka", "Check"],
  buildHints: ["make", "cmake", "meson", "autotools"],
  analyzerRef: "analyzers/generic/analyzeGenericRepo",
  detectorRefs: ["analyzers/generic/genericDetectors", "analyzers/c/cIncludeExtractor"],
  dependencyExtractorRef: "analyzers/dependencyGraphAnalyzer",
  capabilities: {
    analyzer: "genericOnly",
    dependencyGraph: "supported",
    seamDetection: "none",
    recipeCoverage: "present"
  }
} as const satisfies ProfileDefinition<"c">;
