(function () {
  const DEM_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";

  function whenMap(ready) {
    if (window.__atlasMap && window.__atlasMap.isStyleLoaded()) {
      ready(window.__atlasMap);
      return;
    }
    const started = Date.now();
    const timer = setInterval(() => {
      const map = window.__atlasMap;
      if (map && map.isStyleLoaded()) {
        clearInterval(timer);
        ready(map);
      } else if (Date.now() - started > 20000) {
        clearInterval(timer);
      }
    }, 200);
  }

  function sharpenSatellite(map) {
    if (!map.getLayer("b-satelite")) return;
    map.setPaintProperty("b-satelite", "raster-brightness-max", 1);
    map.setPaintProperty("b-satelite", "raster-saturation", 0.08);
    map.setPaintProperty("b-satelite", "raster-contrast", 0.18);
    map.setPaintProperty("b-satelite", "raster-fade-duration", 0);
  }

  function strengthenOutlines(map) {
    const layers = map.getStyle().layers || [];
    layers.forEach((layer) => {
      if (!layer.id) return;
      if (layer.id.startsWith("line-")) {
        map.setPaintProperty(layer.id, "line-color", "#F3D27A");
        map.setPaintProperty(layer.id, "line-opacity", 0.95);
        map.setPaintProperty(layer.id, "line-width", [
          "interpolate",
          ["linear"],
          ["zoom"],
          5, 1.2,
          9, 2.2,
          13, 3.2,
        ]);
      }
      if (layer.id.startsWith("dash-")) {
        map.setPaintProperty(layer.id, "line-color", "#F5EFE0");
        map.setPaintProperty(layer.id, "line-opacity", 0.7);
        map.setPaintProperty(layer.id, "line-width", 1.4);
      }
      if (layer.id.startsWith("fill-")) {
        map.setPaintProperty(layer.id, "fill-opacity", [
          "interpolate",
          ["linear"],
          ["zoom"],
          5, 0.18,
          9, 0.28,
          13, 0.22,
        ]);
      }
    });
    if (map.getLayer("hill")) {
      map.setPaintProperty("hill", "hillshade-exaggeration", 0.55);
    }
  }

  function addContours(map) {
    if (!window.mlcontour || map.getSource("atlas-contours")) return;
    const dem = new window.mlcontour.DemSource({
      url: DEM_URL,
      encoding: "terrarium",
      maxzoom: 12,
      worker: true,
      cacheSize: 80,
    });
    dem.setupMaplibre(window.__atlasMaplibre);
    map.addSource("atlas-contours", {
      type: "vector",
      tiles: [
        dem.contourProtocolUrl({
          thresholds: {
            8: [200, 1000],
            10: [100, 500],
            12: [50, 200],
            14: [20, 100],
          },
          elevationKey: "ele",
          levelKey: "level",
          contourLayer: "contours",
        }),
      ],
      maxzoom: 14,
    });
    const before = map.getLayer("hover-line") ? "hover-line" : undefined;
    map.addLayer(
      {
        id: "atlas-contour-lines",
        type: "line",
        source: "atlas-contours",
        "source-layer": "contours",
        minzoom: 8,
        paint: {
          "line-color": "rgba(245, 239, 224, 0.55)",
          "line-width": ["match", ["get", "level"], 1, 1.15, 0.45],
        },
      },
      before
    );
    map.addLayer({
      id: "atlas-contour-labels",
      type: "symbol",
      source: "atlas-contours",
      "source-layer": "contours",
      minzoom: 10,
      filter: [">", ["get", "level"], 0],
      layout: {
        "symbol-placement": "line",
        "text-size": 10,
        "text-font": ["Open Sans Regular"],
        "text-field": ["concat", ["to-string", ["get", "ele"]], " m"],
      },
      paint: {
        "text-color": "#F5EFE0",
        "text-halo-color": "#121212",
        "text-halo-width": 1.2,
      },
    });
  }

  function regionSelected() {
    return /^#\/r\/[a-z0-9-]+$/.test(location.hash);
  }

  function readGeography(map) {
    if (!regionSelected()) return;
    if (!map.getSource("dem")) return;
    try {
      map.setTerrain({ source: "dem", exaggeration: 1.35 });
      map.easeTo({ pitch: 48, duration: 900, essential: true });
    } catch (error) {
      console.warn("[atlas] relieve no disponible", error);
    }
  }

  whenMap((map) => {
    sharpenSatellite(map);
    strengthenOutlines(map);
    try {
      addContours(map);
    } catch (error) {
      console.warn("[atlas] curvas de nivel no disponibles", error);
    }
    readGeography(map);
    window.addEventListener("hashchange", () => {
      setTimeout(() => readGeography(map), 400);
    });
  });
})();
