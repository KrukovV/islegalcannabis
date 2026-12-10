export const PUBLIC_MAP_ORIGIN = "https://www.islegal.info";
export const PUBLIC_MAP_SURFACE = '[data-testid="public-map-canvas"]';

export function isCountriesPayload(url) {
  return url.includes("/static/countries/countries.") || /\/static\/truth-map\/countries\.[a-f0-9]{12}\.json\.br(?:$|\?)/.test(url);
}

export function isUsStatesPayload(url) {
  return url.includes("/api/new-map/us-states") || /\/static\/truth-map\/us-states\.[a-f0-9]{12}\.json\.br(?:$|\?)/.test(url);
}

export function observePublicMap(page) {
  return page.addInitScript((surface) => {
    // Match the existing public-map browser tests without adding a public QA hook.
    Object.defineProperty(Object.prototype, "cancelPendingTileRequestsWhileZooming", {
      configurable: true,
      set(value) {
        Object.defineProperty(this, "cancelPendingTileRequestsWhileZooming", { value, writable: true, configurable: true });
        if (typeof this.project === "function" && typeof this.getCanvas === "function") {
          window.__PROD_LIVE_PROBE_MAP__ = this;
        }
      }
    });

    const observer = new MutationObserver(() => {
      const map = window.__PROD_LIVE_PROBE_MAP__;
      if (document.querySelector(surface)?.getAttribute("data-map-ready") !== "1" ||
        !map?.getLayer("legal-fill") || !map.queryRenderedFeatures({ layers: ["legal-fill"] }).length) return;
      window.__PROD_LIVE_PROBE_FIRST_FILL_MS__ = performance.now();
      observer.disconnect();
    });
    observer.observe(document, { attributes: true, attributeFilter: ["data-map-ready"], childList: true, subtree: true });
  }, PUBLIC_MAP_SURFACE);
}
