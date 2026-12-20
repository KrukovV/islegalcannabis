import fs from "node:fs";
import path from "node:path";
import { findRepoRoot } from "@/lib/ssotDiff/ssotSnapshotStore";
import {
  getStoreVisibilityLevel,
  STORE_TYPES,
} from "./storeTruthPolicy";
import type { StoreType } from "./storeTruthPolicy";
import { storeMapExclusionReason } from "./storeMapPolicy.mjs";

export {
  getStoreVisibilityLevel,
  STORE_TYPES,
  STORE_VISIBILITY_LEVELS,
  STORE_ZOOM_POLICY,
} from "./storeTruthPolicy";
export type { StoreType, StoreVisibilityLevel } from "./storeTruthPolicy";

export type StoreSource = {
  source_id: string;
  geo_id: string;
  authority: string;
  source_url: string;
  source_type: string;
  store_types: StoreType[];
  source_classification:
    | "OFFICIAL_PRIMARY"
    | "OFFICIAL_REGULATOR"
    | "OFFICIAL_OPEN_DATA"
    | "OFFICIAL_DELEGATED"
    | "SECONDARY_RELIABLE"
    | "COMMERCIAL"
    | "UNVERIFIED";
  official: boolean;
  jurisdiction_validation: "VALID" | "AMBIGUOUS" | "INVALID" | "PENDING";
  status: "ACTIVE" | "NEEDS_REVIEW" | "BLOCKED" | "RETIRED";
  discovered_at: string;
  checked_at: string;
  parser: string;
  refresh_policy: string;
  provenance_evidence: string;
  independent_validation: "PROVEN" | "STRONG" | "PARTIAL" | "UNKNOWN";
  inspection: {
    evaluated_at: string;
    authority_match: "PROVEN" | "STRONG" | "PARTIAL" | "UNKNOWN";
    jurisdiction_match: "PROVEN" | "STRONG" | "PARTIAL" | "UNKNOWN";
    cannabis_specificity: "PROVEN" | "STRONG" | "PARTIAL" | "UNKNOWN";
    store_semantics_match: "PROVEN" | "STRONG" | "PARTIAL" | "UNKNOWN";
    license_semantics_match: "PROVEN" | "STRONG" | "PARTIAL" | "UNKNOWN";
    data_extractability: "PROVEN" | "STRONG" | "PARTIAL" | "UNKNOWN";
    freshness: "PROVEN" | "STRONG" | "PARTIAL" | "UNKNOWN";
    coverage: "PROVEN" | "STRONG" | "PARTIAL" | "UNKNOWN";
    source_stability: "PROVEN" | "STRONG" | "PARTIAL" | "UNKNOWN";
  };
  confidence: "PROVEN" | "STRONG" | "PARTIAL" | "UNKNOWN";
};

export type CanonicalStoreRecord = {
  canonical_store_id: string;
  geo_id: string;
  legal_name: string;
  trade_name?: string;
  license_number?: string;
  license_type?: string;
  store_type: StoreType;
  address?: string;
  city?: string;
  region?: string;
  postal_code?: string;
  country?: string;
  latitude: number;
  longitude: number;
  official_website?: string;
  regulator_url: string;
  source_id: string;
  license_status: "ACTIVE" | "REVOKED" | "EXPIRED" | "SUSPENDED" | "UNKNOWN_STATUS";
  operational_status: "ACTIVE" | "CLOSED" | "UNKNOWN_STATUS";
  medical: boolean;
  adult_use: boolean;
  source_authority: string;
  source_url: string;
  source_checked_at: string;
  source_record_ids: string[];
  identity_confidence: "PROVEN" | "STRONG" | "PARTIAL" | "UNKNOWN";
  merge_reason: string;
  source_presence_status: "PRESENT" | "MISSING_FROM_SOURCE" | "UNKNOWN";
  last_confirmed_at: string;
  status_changed_at: string;
  confidence: "PROVEN" | "STRONG" | "PARTIAL" | "UNKNOWN";
  coordinates_source: "OFFICIAL_COORDINATES" | "OFFICIAL_ADDRESS_GEOCODED" | "OFFICIAL_RECORD_NO_COORDINATE_FIELD" | "OFFICIAL_CURRENT_REGULATOR_MAP_CSV" | "OFFICIAL_PDOK_BAG_EXACT_ADDRESS_POINT" | "OFFICIAL_PDOK_BAG_COORDINATE_AMBIGUOUS" | "UNKNOWN";
  coordinates_confidence: "PROVEN" | "STRONG" | "PARTIAL" | "UNKNOWN";
  location_evidence: "STRONG" | "PARTIAL" | "UNKNOWN";
  public_source_fields?: Record<string, string>;
  first_seen_at: string;
  last_seen_at: string;
  legal_gate: {
    canonical_truth_ref: string;
    canonical_truth_fingerprint: string;
    geo_access_legal: boolean;
    store_type_legal: boolean;
    store_type_eligibility_ref: string;
    store_type_eligibility_fingerprint: string;
    evidence_basis: string;
  };
};

export type CanonicalLegalTruth = {
  geo_id: string;
  color: "GREEN" | "YELLOW" | "RED" | "UNKNOWN";
  rule: string;
  fingerprint: string;
};

export type StoreTypeEligibility = {
  state: "PROVEN_LEGAL" | "NOT_LEGAL" | "UNPROVEN" | "UNKNOWN";
  reason: string;
  evidence_ids: string[];
  fingerprint: string;
};

export type StoreEligibilityModelRow = {
  geo_id: string;
  canonical_truth_color: CanonicalLegalTruth["color"];
  canonical_truth_rule: string;
  canonical_truth_fingerprint: string;
  by_store_type: Partial<Record<StoreType, StoreTypeEligibility>>;
};

export type StoreVisibilityDecision = {
  visible: boolean;
  reasons: string[];
};

export type CurrentStoreLegalGate = {
  canonical_truth_ref: string;
  canonical_truth_fingerprint: string;
  geo_access_legal: boolean;
  store_type_legal: boolean;
  store_type_eligibility_ref: string;
  store_type_eligibility_fingerprint: string;
  evidence_basis: string;
};

export type StoreBounds = {
  west: number;
  south: number;
  east: number;
  north: number;
};

export type StoreQuery = StoreBounds & {
  zoom: number;
  types?: StoreType[];
};

export type StoreGeoSummary = {
  geo_id: string;
  count: number;
  anchor_lng: number;
  anchor_lat: number;
};

export type StoreSummaryLevels = {
  geoRows: StoreGeoSummary[];
  countryRows: StoreGeoSummary[];
};

type StoreDataEnvelope<T> = { sources?: T[]; records?: T[] };
type StoreEligibilityModelEnvelope = { rows?: StoreEligibilityModelRow[] };
export type CanonicalLegalTruthSourceRow = {
  geo?: string;
  truthColor?: string;
  truthRuleId?: string;
};
type FinalReconciliationEnvelope = {
  rows?: CanonicalLegalTruthSourceRow[];
};
export type StoreSpatialIndex = Map<string, CanonicalStoreRecord[]>;

type StoreDatasetCache = {
  signature: string;
  sourceById: Map<string, StoreSource>;
  spatialIndex: StoreSpatialIndex;
  eligibilityByGeo: Map<string, StoreEligibilityModelRow>;
  canonicalTruthByGeo: Map<string, CanonicalLegalTruth>;
};

const SPATIAL_CELL_DEGREES = 2;
let storeDatasetCache: StoreDatasetCache | null = null;

function readJson<T>(file: string): T | null {
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch {
    return null;
  }
}

function fileSignature(file: string) {
  try {
    const stat = fs.statSync(file);
    return `${stat.mtimeMs}:${stat.size}`;
  } catch {
    return "MISSING";
  }
}

function storeDataPath(...segments: string[]) {
  return path.join(findRepoRoot(process.cwd()), "data", "store_truth", ...segments);
}

function reviewDataPath(...segments: string[]) {
  return path.join(findRepoRoot(process.cwd()), "data", "reviews", ...segments);
}

function readText(value: unknown) {
  return String(value || "").trim();
}

function normalizeGeo(value: unknown) {
  return readText(value).toUpperCase();
}

export function canonicalLegalTruthFingerprint(geoId: string, color: string, rule: string) {
  return [normalizeGeo(geoId), readText(color).toUpperCase(), readText(rule)].join(":");
}

/**
 * The final reconciliation is intentionally local/audit-only and therefore is
 * not traced into public serverless functions. Store eligibility is a
 * committed, independently generated projection of that reconciliation. It
 * can supply a production-safe canonical-truth gate only when its persisted
 * fingerprint still exactly matches the values it declares.
 */
export function canonicalLegalTruthFromStoreEligibility(
  rows: Iterable<StoreEligibilityModelRow>,
): Map<string, CanonicalLegalTruth> {
  const result = new Map<string, CanonicalLegalTruth>();
  for (const row of rows) {
    const geoId = normalizeGeo(row.geo_id);
    const color = readText(row.canonical_truth_color).toUpperCase();
    const rule = readText(row.canonical_truth_rule);
    const fingerprint = readText(row.canonical_truth_fingerprint);
    if (!geoId || !["GREEN", "YELLOW", "RED", "UNKNOWN"].includes(color) || !rule) continue;
    if (fingerprint !== canonicalLegalTruthFingerprint(geoId, color, rule)) continue;
    result.set(geoId, {
      geo_id: geoId,
      color: color as CanonicalLegalTruth["color"],
      rule,
      fingerprint,
    });
  }
  return result;
}

export function resolveCanonicalLegalTruthByGeo(
  reconciliationRows: Iterable<CanonicalLegalTruthSourceRow>,
  eligibilityRows: Iterable<StoreEligibilityModelRow>,
): Map<string, CanonicalLegalTruth> {
  const result = new Map<string, CanonicalLegalTruth>();
  for (const row of reconciliationRows) {
    const geoId = normalizeGeo(row.geo);
    const color = readText(row.truthColor).toUpperCase();
    const rule = readText(row.truthRuleId);
    if (!geoId || !["GREEN", "YELLOW", "RED", "UNKNOWN"].includes(color) || !rule) continue;
    result.set(geoId, {
      geo_id: geoId,
      color: color as CanonicalLegalTruth["color"],
      rule,
      fingerprint: canonicalLegalTruthFingerprint(geoId, color, rule),
    });
  }
  // Public deployments do not receive the ignored audit reconciliation. Do
  // not loosen the Store gate: fall back only to self-consistent, committed
  // eligibility rows that carry the same canonical truth fingerprint.
  return result.size > 0
    ? result
    : canonicalLegalTruthFromStoreEligibility(eligibilityRows);
}

export function loadCanonicalLegalTruthByGeo(): Map<string, CanonicalLegalTruth> {
  const payload = readJson<FinalReconciliationEnvelope>(
    reviewDataPath("wiki-truth-307-final-reconciliation.json"),
  );
  return resolveCanonicalLegalTruthByGeo(
    payload?.rows || [],
    loadStoreEligibilityByGeo().values(),
  );
}

export function loadStoreEligibilityByGeo(): Map<string, StoreEligibilityModelRow> {
  const payload = readJson<StoreEligibilityModelEnvelope>(storeDataPath("store_eligibility_model.json"));
  const eligibility = new Map<string, StoreEligibilityModelRow>();
  for (const row of payload?.rows || []) {
    const geoId = normalizeGeo(row.geo_id);
    if (!geoId || !row.by_store_type || !readText(row.canonical_truth_fingerprint)) continue;
    eligibility.set(geoId, { ...row, geo_id: geoId });
  }
  return eligibility;
}

function isFiniteCoordinate(value: unknown, min: number, max: number) {
  if (value === null || value === undefined || (typeof value === "string" && value.trim() === "")) return false;
  const numberValue = Number(value);
  return Number.isFinite(numberValue) && numberValue >= min && numberValue <= max;
}

function hasValidStoreCoordinatePair(latitude: unknown, longitude: unknown) {
  return isFiniteCoordinate(latitude, -90, 90)
    && isFiniteCoordinate(longitude, -180, 180)
    && !(Number(latitude) === 0 && Number(longitude) === 0);
}

const OFFICIAL_SOURCE_CLASSES = new Set([
  "OFFICIAL_PRIMARY",
  "OFFICIAL_REGULATOR",
  "OFFICIAL_OPEN_DATA",
  "OFFICIAL_DELEGATED",
]);
const SOURCE_INSPECTION_FIELDS = [
  "authority_match",
  "jurisdiction_match",
  "cannabis_specificity",
  "store_semantics_match",
  "license_semantics_match",
  "data_extractability",
  "freshness",
  "coverage",
  "source_stability",
] as const;

function validTimestamp(value: unknown) {
  return !Number.isNaN(Date.parse(readText(value)));
}

export function validateStoreSource(source: StoreSource | undefined) {
  const reasons: string[] = [];
  if (!source) return ["STORE_SOURCE_MISSING"];
  if (!readText(source.source_id) || !normalizeGeo(source.geo_id)) reasons.push("STORE_SOURCE_ID_OR_GEO_MISSING");
  if (!readText(source.authority) || !/^https:\/\//i.test(readText(source.source_url))) reasons.push("STORE_SOURCE_AUTHORITY_OR_URL_INVALID");
  if (!Array.isArray(source.store_types) || source.store_types.length === 0 || source.store_types.some((type) => !STORE_TYPES.includes(type))) reasons.push("STORE_SOURCE_STORE_TYPES_INVALID");
  if (!readText(source.source_type) || !readText(source.parser) || !readText(source.refresh_policy)) reasons.push("STORE_SOURCE_PARSER_OR_REFRESH_POLICY_MISSING");
  if (!validTimestamp(source.discovered_at) || !validTimestamp(source.checked_at)) reasons.push("STORE_SOURCE_DISCOVERY_OR_CHECK_TIMESTAMP_INVALID");
  if (!readText(source.provenance_evidence)) reasons.push("STORE_SOURCE_PROVENANCE_EVIDENCE_MISSING");
  if (!validTimestamp(source.inspection?.evaluated_at)) reasons.push("STORE_SOURCE_INSPECTION_TIMESTAMP_INVALID");
  for (const field of SOURCE_INSPECTION_FIELDS) {
    if (!["PROVEN", "STRONG"].includes(source.inspection?.[field])) reasons.push(`STORE_SOURCE_${field.toUpperCase()}_NOT_PROVEN`);
  }
  if (source.jurisdiction_validation !== "VALID" || source.status !== "ACTIVE") reasons.push("STORE_SOURCE_STATUS_OR_JURISDICTION_NOT_VALID");
  const validOfficial = source.official && OFFICIAL_SOURCE_CLASSES.has(source.source_classification) && ["PROVEN", "STRONG"].includes(source.confidence);
  const validSecondary = !source.official && source.source_classification === "SECONDARY_RELIABLE" && source.confidence === "PROVEN" && source.independent_validation === "PROVEN";
  if (!validOfficial && !validSecondary) reasons.push("STORE_SOURCE_NOT_INDEPENDENTLY_VALIDATED");
  return reasons;
}

export function isIndependentlyValidatedStoreSource(source: StoreSource | undefined) {
  return validateStoreSource(source).length === 0;
}

function hasCircularLegalDependency(record: CanonicalStoreRecord) {
  return /(?:^|[^A-Z0-9])(?:CANONICAL_STORE_(?:ID|RECORD)|STORE_SOURCE_(?:RECORD|REGISTRY)|DATA\/STORE_TRUTH)(?:$|[^A-Z0-9])/i.test(
    readText(record.legal_gate?.evidence_basis),
  );
}

/**
 * Runtime projection always derives legal eligibility from the current
 * canonical reconciliation and the independent store-type model. A historical
 * source snapshot may retain its original legal-gate fields as provenance, but
 * it cannot become a stale legal decision for a public marker.
 */
export function resolveCurrentStoreLegalGate(
  record: CanonicalStoreRecord,
  canonicalTruth: CanonicalLegalTruth | undefined,
  storeEligibility: StoreEligibilityModelRow | undefined,
): CurrentStoreLegalGate {
  const geoId = normalizeGeo(record.geo_id);
  const storeType = readText(record.store_type).toUpperCase() as StoreType;
  const typeEligibility = storeEligibility?.by_store_type?.[storeType];
  const canonicalTruthMatchesEligibility = Boolean(
    canonicalTruth &&
      storeEligibility &&
      storeEligibility.canonical_truth_fingerprint === canonicalTruth.fingerprint,
  );
  return {
    canonical_truth_ref: geoId
      ? `data/reviews/wiki-truth-307-final-reconciliation.json#${geoId}`
      : "",
    canonical_truth_fingerprint: readText(canonicalTruth?.fingerprint),
    geo_access_legal: canonicalTruth ? ["GREEN", "YELLOW"].includes(canonicalTruth.color) : false,
    store_type_legal: canonicalTruthMatchesEligibility && typeEligibility?.state === "PROVEN_LEGAL",
    store_type_eligibility_ref: geoId && storeType
      ? `data/store_truth/store_eligibility_model.json#${geoId}:${storeType}`
      : "",
    store_type_eligibility_fingerprint: readText(typeEligibility?.fingerprint),
    // The source-bound basis is retained exclusively for circular-dependency
    // detection. Its historical fingerprint is never a legal-truth input.
    evidence_basis: readText(record.legal_gate?.evidence_basis),
  };
}

export function validateStoreVisibility(
  record: CanonicalStoreRecord,
  source: StoreSource | undefined,
  canonicalTruth: CanonicalLegalTruth | undefined = loadCanonicalLegalTruthByGeo().get(normalizeGeo(record.geo_id)),
  storeEligibility: StoreEligibilityModelRow | undefined = loadStoreEligibilityByGeo().get(normalizeGeo(record.geo_id)),
): StoreVisibilityDecision {
  const reasons: string[] = [];
  const legalGate = resolveCurrentStoreLegalGate(record, canonicalTruth, storeEligibility);
  if (!record.canonical_store_id || !normalizeGeo(record.geo_id)) reasons.push("STORE_ID_OR_GEO_MISSING");
  if (!STORE_TYPES.includes(record.store_type)) reasons.push("STORE_TYPE_INVALID");
  const mapExclusion = storeMapExclusionReason(record);
  if (mapExclusion) reasons.push(mapExclusion);
  reasons.push(...validateStoreSource(source));
  if (normalizeGeo(source?.geo_id) !== normalizeGeo(record.geo_id)) reasons.push("STORE_JURISDICTION_AMBIGUOUS");
  if (record.license_status === "REVOKED" || record.license_status === "EXPIRED" || record.license_status === "SUSPENDED") {
    reasons.push(`LICENSE_${record.license_status}`);
  }
  // A current independently validated official licensed-location list may not
  // publish an individual ACTIVE field. UNKNOWN_STATUS stays explicitly
  // unknown in the public payload; known negative license states fail closed.
  if (record.operational_status === "CLOSED") reasons.push("STORE_CLOSED");
  if (record.source_presence_status !== "PRESENT") reasons.push("MISSING_FROM_SOURCE_REQUIRES_CONFIRMATION");
  if (!Array.isArray(record.source_record_ids) || record.source_record_ids.length === 0) reasons.push("SOURCE_RECORD_PROVENANCE_MISSING");
  if (!readText(record.merge_reason)) reasons.push("STORE_MERGE_REASON_MISSING");
  if (!/^https:\/\//i.test(readText(record.source_url))) reasons.push("STORE_SOURCE_URL_MISSING");
  if (!["PROVEN", "STRONG"].includes(record.coordinates_confidence)) reasons.push("COORDINATES_NOT_STRONG");
  if (record.location_evidence !== "STRONG") reasons.push("LOCATION_EVIDENCE_NOT_STRONG");
  if (!hasValidStoreCoordinatePair(record.latitude, record.longitude)) {
    reasons.push("COORDINATES_INVALID");
  }
  if (legalGate.geo_access_legal !== true) reasons.push("GEO_ACCESS_LEGAL_NOT_PROVEN");
  if (legalGate.store_type_legal !== true) reasons.push("STORE_TYPE_LEGAL_NOT_PROVEN");
  const typeEligibility = storeEligibility?.by_store_type?.[record.store_type];
  if (!typeEligibility) reasons.push("STORE_TYPE_ELIGIBILITY_UNAVAILABLE");
  if (typeEligibility?.state !== "PROVEN_LEGAL") reasons.push("STORE_TYPE_LEGALITY_NOT_PROVEN");
  const expectedEligibilityRef = `data/store_truth/store_eligibility_model.json#${normalizeGeo(record.geo_id)}:${record.store_type}`;
  if (legalGate.store_type_eligibility_ref !== expectedEligibilityRef) reasons.push("STORE_TYPE_ELIGIBILITY_REFERENCE_MISSING");
  if (typeEligibility && legalGate.store_type_eligibility_fingerprint !== typeEligibility.fingerprint) reasons.push("STORE_TYPE_ELIGIBILITY_REVALIDATION_FAILED");
  if (storeEligibility && canonicalTruth && storeEligibility.canonical_truth_fingerprint !== canonicalTruth.fingerprint) reasons.push("STORE_TYPE_ELIGIBILITY_CANONICAL_TRUTH_DRIFT");
  if (!legalGate.canonical_truth_ref) reasons.push("CANONICAL_LEGAL_TRUTH_REFERENCE_MISSING");
  if (!canonicalTruth) reasons.push("CANONICAL_LEGAL_TRUTH_UNAVAILABLE");
  if (canonicalTruth?.color === "UNKNOWN") reasons.push("LEGALITY_REVALIDATION_FAILED_UNKNOWN");
  if (canonicalTruth?.color === "RED") reasons.push("LEGALITY_REVALIDATION_FAILED_RED");
  if (canonicalTruth && legalGate.canonical_truth_fingerprint !== canonicalTruth.fingerprint) {
    reasons.push("LEGALITY_REVALIDATION_FAILED");
  }
  if (!readText(record.last_confirmed_at)) reasons.push("LAST_CONFIRMED_AT_MISSING");
  if (!readText(record.status_changed_at)) reasons.push("STATUS_CHANGED_AT_MISSING");
  if (!legalGate.evidence_basis) reasons.push("LEGAL_GATE_EVIDENCE_BASIS_MISSING");
  if (hasCircularLegalDependency(record)) reasons.push("CIRCULAR_TRUTH_DEPENDENCY");
  return { visible: reasons.length === 0, reasons };
}

export function loadStoreSources(): StoreSource[] {
  const payload = readJson<StoreDataEnvelope<StoreSource>>(storeDataPath("store_source_registry.json"));
  return Array.isArray(payload?.sources) ? payload.sources : [];
}

export function loadCanonicalStoreRecords(): CanonicalStoreRecord[] {
  const payload = readJson<StoreDataEnvelope<CanonicalStoreRecord>>(storeDataPath("canonical_store_records.json"));
  return Array.isArray(payload?.records) ? payload.records : [];
}

function matchesBounds(record: CanonicalStoreRecord, bounds: StoreBounds) {
  const longitude = Number(record.longitude);
  const latitude = Number(record.latitude);
  const crossesAntimeridian = bounds.west > bounds.east;
  const longitudeMatches = crossesAntimeridian
    ? longitude >= bounds.west || longitude <= bounds.east
    : longitude >= bounds.west && longitude <= bounds.east;
  return longitudeMatches && latitude >= bounds.south && latitude <= bounds.north;
}

function spatialCell(latitude: number, longitude: number) {
  const latCell = Math.max(0, Math.min(Math.floor((latitude + 90) / SPATIAL_CELL_DEGREES), Math.floor(180 / SPATIAL_CELL_DEGREES)));
  const lngCell = Math.max(0, Math.min(Math.floor((longitude + 180) / SPATIAL_CELL_DEGREES), Math.floor(360 / SPATIAL_CELL_DEGREES)));
  return `${latCell}:${lngCell}`;
}

export function buildStoreSpatialIndex(records: CanonicalStoreRecord[]): StoreSpatialIndex {
  const index: StoreSpatialIndex = new Map();
  for (const record of records) {
    if (!hasValidStoreCoordinatePair(record.latitude, record.longitude)) continue;
    const key = spatialCell(Number(record.latitude), Number(record.longitude));
    const current = index.get(key) || [];
    current.push(record);
    index.set(key, current);
  }
  return index;
}

function cellRange(minimum: number, maximum: number, offset: number, span: number) {
  const lower = Math.max(0, Math.floor((minimum + offset) / SPATIAL_CELL_DEGREES));
  const upper = Math.min(Math.floor(span / SPATIAL_CELL_DEGREES), Math.floor((maximum + offset) / SPATIAL_CELL_DEGREES));
  return Array.from({ length: Math.max(0, upper - lower + 1) }, (_, index) => lower + index);
}

export function selectStoreSpatialCandidates(index: StoreSpatialIndex, bounds: StoreBounds) {
  const latitudeCells = cellRange(bounds.south, bounds.north, 90, 180);
  const longitudeRanges = bounds.west > bounds.east
    ? [[bounds.west, 180], [-180, bounds.east]] as const
    : [[bounds.west, bounds.east]] as const;
  const selected = new Map<string, CanonicalStoreRecord>();
  for (const [west, east] of longitudeRanges) {
    const longitudeCells = cellRange(west, east, 180, 360);
    for (const latitudeCell of latitudeCells) {
      for (const longitudeCell of longitudeCells) {
        for (const record of index.get(`${latitudeCell}:${longitudeCell}`) || []) {
          if (matchesBounds(record, bounds)) selected.set(record.canonical_store_id, record);
        }
      }
    }
  }
  return [...selected.values()];
}

function loadStoreDataset() {
  const sourcesPath = storeDataPath("store_source_registry.json");
  const recordsPath = storeDataPath("canonical_store_records.json");
  const eligibilityPath = storeDataPath("store_eligibility_model.json");
  const reconciliationPath = reviewDataPath("wiki-truth-307-final-reconciliation.json");
  const signature = [
    fileSignature(sourcesPath),
    fileSignature(recordsPath),
    fileSignature(eligibilityPath),
    fileSignature(reconciliationPath),
  ].join("|");
  if (storeDatasetCache?.signature === signature) return storeDatasetCache;
  const sources = readJson<StoreDataEnvelope<StoreSource>>(sourcesPath)?.sources || [];
  const records = readJson<StoreDataEnvelope<CanonicalStoreRecord>>(recordsPath)?.records || [];
  const eligibilityRows = readJson<StoreEligibilityModelEnvelope>(eligibilityPath)?.rows || [];
  const reconciliationRows = readJson<FinalReconciliationEnvelope>(reconciliationPath)?.rows || [];
  storeDatasetCache = {
    signature,
    sourceById: new Map(sources.map((source) => [source.source_id, source])),
    spatialIndex: buildStoreSpatialIndex(records),
    eligibilityByGeo: new Map(eligibilityRows.map((row) => [normalizeGeo(row.geo_id), row])),
    // The Store gate is unchanged: this is the same canonical projection that
    // was previously re-read for every viewport request. Keeping it with the
    // file-signature-bound Store dataset removes repeated disk JSON parsing
    // during ZoomIn/ZoomOut without retaining stale legal truth.
    canonicalTruthByGeo: resolveCanonicalLegalTruthByGeo(reconciliationRows, eligibilityRows),
  };
  return storeDatasetCache;
}

function toStoreFeature(record: CanonicalStoreRecord) {
  return {
    type: "Feature" as const,
    geometry: { type: "Point" as const, coordinates: [record.longitude, record.latitude] },
    properties: {
      kind: "store",
      store_id: record.canonical_store_id,
      geo_id: record.geo_id,
      legal_name: record.legal_name,
      trade_name: record.trade_name || "",
      store_type: record.store_type,
      address: record.address || "",
      city: record.city || "",
      region: record.region || "",
      license_number: record.license_number || "",
      license_status: record.license_status,
      operational_status: record.operational_status,
      medical: record.medical,
      adult_use: record.adult_use,
      regulator_url: record.regulator_url,
      official_website: record.official_website || "",
      source_authority: record.source_authority,
      source_url: record.source_url,
      source_checked_at: record.source_checked_at,
      record_kind: record.public_source_fields?.record_kind || "",
      source_semantics: record.public_source_fields?.source_semantics || "",
    },
  };
}

function clusterKey(record: CanonicalStoreRecord, zoom: number) {
  const precision = zoom >= 8 ? 0.18 : 0.65;
  const latitudeBucket = Math.floor(record.latitude / precision);
  const longitudeBucket = Math.floor(record.longitude / precision);
  return `${latitudeBucket}:${longitudeBucket}`;
}

export function toClusterFeatures(records: CanonicalStoreRecord[], zoom: number) {
  const clusters = new Map<string, CanonicalStoreRecord[]>();
  for (const record of records) {
    const key = clusterKey(record, zoom);
    const current = clusters.get(key) || [];
    current.push(record);
    clusters.set(key, current);
  }
  // The degree grid preserves exact membership, but adjacent grid cells can
  // place two storefront/count pairs only a few screen pixels apart. Those
  // labels then read as one false number (for example 1 + 7 appears as 17).
  // Merge only presentation groups that would collide at the current zoom;
  // no Store Truth record is dropped or duplicated.
  let groups = [...clusters.values()];
  const worldSize = 512 * 2 ** zoom;
  const iconSize = zoom <= 8 ? 0.78 + (zoom - 5.8) * (0.12 / 2.2) : 0.9 + (zoom - 8) * (0.12 / 2.19);
  const textSize = zoom <= 8 ? 13 + (zoom - 5.8) / 2.2 : 14 + (zoom - 8) / 2.19;
  const meanLongitude = (items: CanonicalStoreRecord[]) => {
    if (items.length === 1) return items[0].longitude;
    const first = items[0].longitude;
    const mean = items.reduce((sum, item) => {
      const difference = ((item.longitude - first + 540) % 360) - 180;
      return sum + first + difference;
    }, 0) / items.length;
    return ((mean + 180 + 360) % 360) - 180;
  };
  const screenPoint = (items: CanonicalStoreRecord[]) => {
    const latitude = items.reduce((sum, item) => sum + item.latitude, 0) / items.length;
    const longitude = meanLongitude(items);
    const sinLat = Math.sin(Math.max(-85, Math.min(85, latitude)) * Math.PI / 180);
    return {
      x: (longitude + 180) / 360 * worldSize,
      y: (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * worldSize
    };
  };
  const bounds = (x: number, y: number, count: number) => {
    // The image is 48px at pixelRatio 2. Match the shared MapLibre layout:
    // right-anchored icon, left-anchored text, 0.45em text offset and halos.
    // Width must grow with the digit count; a fixed centre radius misses
    // 3–5-digit collisions in dense regions.
    const iconWidth = 24 * iconSize;
    const textWidth = String(count).length * textSize * 0.72;
    // A readable gap is part of the presentation contract: labels separated
    // by only a few pixels still look like one number during animation.
    const padding = 12;
    const halfHeight = Math.max(iconWidth, textSize + 4) / 2 + padding;
    return {
      left: x - iconWidth - padding - 2,
      right: x + textSize * 0.45 + textWidth + padding + 2,
      top: y - halfHeight,
      bottom: y + halfHeight,
    };
  };
  const overlaps = (left: ReturnType<typeof bounds>, right: ReturnType<typeof bounds>) =>
    left.left < right.right && right.left < left.right &&
    left.top < right.bottom && right.top < left.bottom;
  const cellSize = 128;
  while (groups.length > 1) {
    const parent = groups.map((_, index) => index);
    const find = (index: number): number => parent[index] === index ? index : (parent[index] = find(parent[index]));
    const buckets = new Map<string, number[]>();
    const points = groups.map(screenPoint);
    const rectangles = points.map((point, index) => bounds(point.x, point.y, groups[index].length));
    let merged = false;
    points.forEach((point, index) => {
      for (const wrappedX of [point.x - worldSize, point.x, point.x + worldSize]) {
        const cellX = Math.floor(wrappedX / cellSize);
        const cellY = Math.floor(point.y / cellSize);
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            for (const other of buckets.get(`${cellX + dx}:${cellY + dy}`) || []) {
              const shifted = bounds(wrappedX, point.y, groups[index].length);
              if (!overlaps(shifted, rectangles[other])) continue;
              const root = find(index);
              const otherRoot = find(other);
              if (root !== otherRoot) {
                parent[root] = otherRoot;
                merged = true;
              }
            }
          }
        }
        const key = `${cellX}:${cellY}`;
        buckets.set(key, [...(buckets.get(key) || []), index]);
      }
    });
    if (!merged) break;
    const next = new Map<number, CanonicalStoreRecord[]>();
    groups.forEach((items, index) => {
      const root = find(index);
      next.set(root, [...(next.get(root) || []), ...items]);
    });
    groups = [...next.values()];
  }
  return groups.map((items) => {
    // A cluster represents its constituent verified locations.  In particular,
    // a one-record cluster must stay at that record's exact coordinate so the
    // medium-to-local transition cannot make a storefront jump across the map.
    const latitude = items.reduce((sum, item) => sum + item.latitude, 0) / items.length;
    const longitude = meanLongitude(items);
    return {
      type: "Feature" as const,
      geometry: { type: "Point" as const, coordinates: [longitude, latitude] },
      properties: {
        kind: "cluster",
        count: items.length,
        store_types: [...new Set(items.map((item) => item.store_type))].sort(),
      },
    };
  });
}

function selectValidatedStoreRecords(
  records: CanonicalStoreRecord[],
  dataset: ReturnType<typeof loadStoreDataset>,
  selectedTypes: Set<StoreType>,
) {
  let blockedStores = 0;
  let circularTruthDependencies = 0;
  const visible = records.filter((record) => {
    if (selectedTypes.size > 0 && !selectedTypes.has(record.store_type)) return false;
    const decision = validateStoreVisibility(
      record,
      dataset.sourceById.get(record.source_id),
      dataset.canonicalTruthByGeo.get(normalizeGeo(record.geo_id)),
      dataset.eligibilityByGeo.get(normalizeGeo(record.geo_id)),
    );
    if (!decision.visible) {
      blockedStores += 1;
      if (decision.reasons.includes("CIRCULAR_TRUTH_DEPENDENCY")) circularTruthDependencies += 1;
    }
    return decision.visible;
  });
  return { visible, blockedStores, circularTruthDependencies };
}

function rootCountryGeo(geoId: string) {
  return normalizeGeo(geoId).split("-", 1)[0] || "";
}

function summarizeStoreRecords(
  records: CanonicalStoreRecord[],
  resolveGeoId: (_record: CanonicalStoreRecord) => string,
): StoreGeoSummary[] {
  const byGeo = new Map<string, CanonicalStoreRecord[]>();
  for (const record of records) {
    const geoId = resolveGeoId(record);
    if (!geoId) continue;
    const groupedRecords = byGeo.get(geoId) || [];
    groupedRecords.push(record);
    byGeo.set(geoId, groupedRecords);
  }
  return [...byGeo.entries()]
    .map(([geo_id, groupedRecords]) => {
      const longitudeSin = groupedRecords.reduce((total, record) => total + Math.sin(Number(record.longitude) * Math.PI / 180), 0);
      const longitudeCos = groupedRecords.reduce((total, record) => total + Math.cos(Number(record.longitude) * Math.PI / 180), 0);
      const averageLongitude = longitudeSin === 0 && longitudeCos === 0
        ? 0
        : Math.atan2(longitudeSin, longitudeCos) * 180 / Math.PI;
      const averageLatitude = groupedRecords.reduce((total, record) => total + Number(record.latitude), 0) / groupedRecords.length;
      return {
        geo_id,
        count: groupedRecords.length,
        anchor_lng: Math.round(averageLongitude * 2) / 2,
        anchor_lat: Math.round(averageLatitude * 2) / 2,
      };
    })
    .sort((left, right) => left.geo_id.localeCompare(right.geo_id));
}

/**
 * Route-local low-zoom store presentation. Both levels contain only counts
 * for locations that already pass the same Store Truth visibility gate as
 * individual leaf markers. Every anchor is a half-degree-rounded aggregate,
 * never an individual premises coordinate.
 */
export function queryStoreSummaryLevels(): StoreSummaryLevels {
  const dataset = loadStoreDataset();
  const { visible } = selectValidatedStoreRecords(
    [...dataset.spatialIndex.values()].flat(),
    dataset,
    new Set<StoreType>(),
  );
  return {
    geoRows: summarizeStoreRecords(visible, (record) => normalizeGeo(record.geo_id)),
    countryRows: summarizeStoreRecords(visible, (record) => rootCountryGeo(record.geo_id)),
  };
}

export function queryStoreGeoSummaries(): StoreGeoSummary[] {
  return queryStoreSummaryLevels().geoRows;
}

export function queryStoreCountrySummaries(): StoreGeoSummary[] {
  return queryStoreSummaryLevels().countryRows;
}

export function queryVisibleStores(query: StoreQuery) {
  const level = getStoreVisibilityLevel(Number(query.zoom));
  if (level === "LOW") {
    return { level, features: [], visibleStores: 0, blockedStores: 0, circularTruthDependencies: 0 };
  }
  const startedAt = performance.now();
  const dataset = loadStoreDataset();
  const selectedTypes = new Set((query.types || []).filter((type) => STORE_TYPES.includes(type)));
  const spatialCandidates = selectStoreSpatialCandidates(dataset.spatialIndex, query);
  const { visible: validated, blockedStores, circularTruthDependencies } = selectValidatedStoreRecords(
    spatialCandidates,
    dataset,
    selectedTypes,
  );
  // A country aggregate is the exact count of records that pass the Store
  // Truth gate.  A viewport response must therefore retain every matching
  // record before clustering: a response cap could make (for example) a
  // Canadian aggregate of 1,825 impossible to account for after zooming in.
  // At medium zoom the records are compacted to clusters, while at local zoom
  // the viewport is naturally bounded by the map camera.
  const visible = validated;
  return {
    level,
    features: level === "MEDIUM" ? toClusterFeatures(visible, Number(query.zoom)) : visible.map(toStoreFeature),
    visibleStores: visible.length,
    blockedStores,
    circularTruthDependencies,
    spatialCandidateStores: spatialCandidates.length,
    queryDurationMs: Math.round((performance.now() - startedAt) * 100) / 100,
  };
}
