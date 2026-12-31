import { PROFILE_IDS } from "./profiles/index.js";

/**
 * Ecosystems accepted by MigrateMate. Derived from the profile registry so the
 * set, order, and literal union type stay identical to the frozen contract.
 */
export const ECOSYSTEMS = PROFILE_IDS;

export type Ecosystem = (typeof ECOSYSTEMS)[number];
