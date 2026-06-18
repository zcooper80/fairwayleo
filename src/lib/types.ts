// types.ts — the shapes that cross module boundaries.
// OmmRecord matches CelesTrak GP-JSON (OMM) field names exactly so we never
// reshape source data on ingest (ADR-001: OMM-native, never fixed-field TLE).

export interface OmmRecord {
  OBJECT_NAME: string;
  OBJECT_ID: string;            // international designator, e.g. "1998-067A"
  EPOCH: string;               // ISO, the epoch of these elements
  MEAN_MOTION: number;         // rev/day
  ECCENTRICITY: number;
  INCLINATION: number;         // deg
  RA_OF_ASC_NODE: number;      // deg
  ARG_OF_PERICENTER: number;   // deg
  MEAN_ANOMALY: number;        // deg
  EPHEMERIS_TYPE: number;
  CLASSIFICATION_TYPE: string;
  NORAD_CAT_ID: number;        // a JSON number, so 6-digit IDs (100000+) are fine
  ELEMENT_SET_NO: number;
  REV_AT_EPOCH: number;
  BSTAR: number;
  MEAN_MOTION_DOT: number;
  MEAN_MOTION_DDOT: number;
  /** present only on the labelled offline fallback set, never on real data */
  _synthetic?: true;
}

/** Where a dataset came from. Travels with every value (DATA.md provenance contract). */
export interface Provenance {
  source: string;              // human label, e.g. "CelesTrak GP (active)"
  url: string | null;          // the exact request, or null for the bundled set
  fetchedAt: string;           // ISO time the data was retrieved
  count: number;               // how many objects
  synthetic: boolean;          // true => labelled DEMO data, not a real fetch
}

export interface Catalog {
  records: OmmRecord[];
  provenance: Provenance;
}

/** A coarse role used for the resting (non-risk) color of a point. */
export type ObjectRole = 'payload' | 'rocket-body' | 'debris' | 'unknown';

export type RiskState = 'nominal' | 'advisory' | 'warning' | 'critical';

/** One screened close approach for a tracked primary. */
export interface Approach {
  primaryIndex: number;
  secondaryIndex: number;
  secondaryName: string;
  secondaryNorad: number;
  missKm: number;              // minimum separation over the forward window
  tcaSeconds: number;          // seconds from now to that minimum
  state: RiskState;
}

/** A screened conjunction event: one fleet primary against one catalog object. */
export interface ConjunctionEvent {
  primaryIndex: number;
  secondaryIndex: number;
  primaryName: string;
  secondaryName: string;
  primaryNorad: number;
  secondaryNorad: number;
  missKm: number;                 // minimum separation over the window
  tcaSeconds: number;             // seconds from "now" to closest approach
  tcaISO: string;                 // absolute UTC time of closest approach
  relVelKmS: number;              // relative speed at closest approach
  state: RiskState;
  primaryEpochAgeDays: number;    // staleness of the primary's elements
  secondaryEpochAgeDays: number;  // staleness of the secondary's elements
}

/** Separation-vs-time profile for one selected pair (the approach curve). */
export interface ApproachDetail {
  primaryIndex: number;
  secondaryIndex: number;
  series: { tSec: number; sepKm: number }[];
  missKm: number;
  tcaSeconds: number;
  tcaISO: string;
  relVelKmS: number;
}
