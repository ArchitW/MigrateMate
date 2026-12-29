declare module "semver" {
  export interface SemVer {
    version: string;
    major: number;
    minor: number;
    patch: number;
  }

  export function validRange(range: string): string | null;
  export function intersects(r1: string, r2: string): boolean;
  export function coerce(version: string): SemVer | null;
  export function satisfies(version: string, range: string): boolean;
  export function minVersion(range: string): SemVer | null;
  export function gte(v1: string | SemVer, v2: string | SemVer): boolean;
}
