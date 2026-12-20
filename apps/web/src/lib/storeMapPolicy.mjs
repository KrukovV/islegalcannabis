/**
 * Keep medical dispensing pharmacies out of the map projection. A pharmacy
 * with a recorded adult-use retail route still needs every ordinary Store gate.
 * @param {{store_type: string, adult_use: boolean}} record
 */
export function storeMapExclusionReason(record) {
  const pharmacy = record.store_type === "CANNABIS_PHARMACY" || record.store_type === "AUTHORIZED_PHARMACY";
  if (pharmacy && record.adult_use !== true) return "PRESCRIPTION_PHARMACY_EXCLUDED_FROM_MAP";
  return null;
}
