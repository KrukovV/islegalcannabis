"use client";

import { useEffect, useRef, useState } from "react";
import { useGeoStatus } from "@/new-map/hooks/useGeoStatus";
import { useTruthMapAuditContext } from "@/truth-map/TruthMapRoot";
import styles from "./PublicMapGps.module.css";

export default function PublicMapGps({ restoreCamera }: { restoreCamera: boolean }) {
  const { applyGeoToMap, map } = useTruthMapAuditContext();
  const { currentGeo, geoStatus, ipStatus, retry } = useGeoStatus({ maximumAge: 0, reverseLookup: false });
  const recenterSavedLocation = useRef(restoreCamera);
  const [requestedLocation, setRequestedLocation] = useState(false);
  const gpsPoint = currentGeo?.source === "gps" && typeof currentGeo.lat === "number" && typeof currentGeo.lng === "number"
    ? { country: "Current location", lat: currentGeo.lat, lng: currentGeo.lng }
    : null;

  useEffect(() => {
    if (!currentGeo || typeof currentGeo.lat !== "number" || typeof currentGeo.lng !== "number") return;
    const { lat, lng, source } = currentGeo;
    if (source === "gps") {
      applyGeoToMap({ country: "Current location", lat, lng }, {
        recenter: requestedLocation || recenterSavedLocation.current
      });
    } else if (requestedLocation) {
      map?.jumpTo({ center: [lng, lat] });
    }
  }, [applyGeoToMap, currentGeo, map, requestedLocation]);

  const locating = geoStatus.status === "resolving";
  const unavailableMessage = currentGeo?.source === "gps" ? "Using saved GPS position" : ipStatus.message || "Location unavailable";

  return (
    <div className={styles.control} data-testid="public-map-gps" data-location-source={currentGeo?.source}>
      <button
        className={styles.button}
        type="button"
        title="Find my location"
        disabled={locating}
        onClick={() => {
          setRequestedLocation(true);
          if (gpsPoint) applyGeoToMap(gpsPoint, { recenter: true });
          void retry();
        }}
      >GPS</button>
      <span className={styles.status} role="status">
        {requestedLocation && geoStatus.status !== "resolved" ? (locating ? "Locating…" : unavailableMessage) : null}
      </span>
    </div>
  );
}
