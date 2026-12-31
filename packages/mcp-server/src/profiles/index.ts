import { cProfile } from "./c.js";
import { cppProfile } from "./cpp.js";
import { dartProfile } from "./dart.js";
import { databaseProfile } from "./database.js";
import { dotnetProfile } from "./dotnet.js";
import { generalProfile } from "./general.js";
import { goProfile } from "./go.js";
import { javaProfile } from "./java.js";
import { javascriptProfile } from "./javascript.js";
import { perlProfile } from "./perl.js";
import { phpProfile } from "./php.js";
import { pythonProfile } from "./python.js";
import { rubyProfile } from "./ruby.js";
import { rustProfile } from "./rust.js";
import { swiftProfile } from "./swift.js";
import type { ProfileDefinition, ProfileRegistry } from "./types.js";
import { typescriptProfile } from "./typescript.js";

/**
 * Creates an isolated profile registry from an ordered list of profiles.
 * Rejects duplicate IDs so contract violations fail fast.
 */
export function createProfileRegistry<const T extends readonly ProfileDefinition[]>(
  profiles: T
): ProfileRegistry<T[number]> {
  const byId = new Map<string, T[number]>();
  for (const profile of profiles) {
    if (byId.has(profile.id)) {
      throw new Error(`Duplicate ecosystem profile id: "${profile.id}"`);
    }
    byId.set(profile.id, profile);
  }
  const frozenProfiles = Object.freeze([...profiles]) as readonly T[number][];
  const frozenIds = Object.freeze(profiles.map((profile) => profile.id)) as readonly T[number]["id"][];
  return {
    profiles: frozenProfiles,
    ids: frozenIds,
    get(id: string): T[number] | undefined {
      return byId.get(id);
    },
    list(): readonly T[number][] {
      return frozenProfiles;
    },
    has(id: string): boolean {
      return byId.has(id);
    }
  };
}

/**
 * Ordered list of registered ecosystem profiles. Order matches the frozen
 * ECOSYSTEMS contract exactly.
 */
export const REGISTERED_PROFILES = [
  javascriptProfile,
  typescriptProfile,
  pythonProfile,
  javaProfile,
  phpProfile,
  dotnetProfile,
  rubyProfile,
  goProfile,
  rustProfile,
  cProfile,
  cppProfile,
  perlProfile,
  swiftProfile,
  dartProfile,
  databaseProfile,
  generalProfile
] as const;

/**
 * Literal tuple of ecosystem IDs derived from the profile registry.
 * Preserves exact pre-refactor order and literal union narrowing.
 */
export const PROFILE_IDS = [
  javascriptProfile.id,
  typescriptProfile.id,
  pythonProfile.id,
  javaProfile.id,
  phpProfile.id,
  dotnetProfile.id,
  rubyProfile.id,
  goProfile.id,
  rustProfile.id,
  cProfile.id,
  cppProfile.id,
  perlProfile.id,
  swiftProfile.id,
  dartProfile.id,
  databaseProfile.id,
  generalProfile.id
] as const;

export const profileRegistry = createProfileRegistry(REGISTERED_PROFILES);

export type RegisteredProfile = (typeof REGISTERED_PROFILES)[number];
export type ProfileId = (typeof PROFILE_IDS)[number];

export function getProfile(id: string): RegisteredProfile | undefined {
  return profileRegistry.get(id);
}

export function listProfiles(): readonly RegisteredProfile[] {
  return profileRegistry.list();
}

export type {
  AnalyzerMode,
  DependencyGraphSupport,
  ProfileCapabilities,
  ProfileDefinition,
  ProfileRegistry,
  RecipeCoverageStatus,
  SeamDetectionSupport
} from "./types.js";
