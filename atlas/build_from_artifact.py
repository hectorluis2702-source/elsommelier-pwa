#!/usr/bin/env python3
"""Rebuild atlas/app.js and atlas/map.css from a saved Claude artifact HTML."""

from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent
SRC = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/atlas-build/original.html")

PATCHES = [
    (
        '$1?n1.jsx(aS,{r:$1,onSelect:a1,onClose:()=>a1(void 0)}):a==="explorar"?',
        '$1&&a==="explorar"?n1.jsx(aS,{r:$1,onSelect:a1,onClose:()=>a1(void 0)}):a==="explorar"?',
    ),
    (
        'onClick:()=>{l(E1),i1(!0)}',
        'onClick:()=>{l(E1),i1(!0),E1!=="explorar"&&a1(void 0)}',
    ),
    (
        'F1.isSourceLoaded("polys")||f1(!0)},6e3)',
        "V.current||f1(!0)},15e3)",
    ),
    (
        'glyphs:"https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf"',
        'glyphs:"https://fonts.openmaptiles.org/{fontstack}/{range}.pbf"',
    ),
    (
        'window.addEventListener("unhandledrejection",()=>{V.current||f1(!0)});',
        'window.addEventListener("unhandledrejection",h1=>{const m=String(h1.reason&&h1.reason.message||h1.reason||"");/webgl|worker|maplibre/i.test(m)&&f1(!0)});',
    ),
    (
        'const a1=h1=>{(!V.current||/script error|worker|webgl/i.test(h1.message||""))&&f1(!0)};',
        'const a1=h1=>{/script error|worker|webgl|maplibre/i.test(h1.message||"")&&f1(!0)};',
    ),
    (
        "Villages / comunas",
        "Comunas / villages",
    ),
    (
        'geometry:g0[w.id]??{type:"Polygon",coordinates:[Ym(w)]}',
        'geometry:g0[w.id]??(window.ATLAS_LIMITES&&window.ATLAS_LIMITES[w.id])??{type:"Polygon",coordinates:[Ym(w)]}',
    ),
    (
        'off:g0[w.id]?1:0',
        'off:g0[w.id]||window.ATLAS_LIMITES&&window.ATLAS_LIMITES[w.id]?1:0',
    ),
    (
        'function CT(a){return g0[a]&&_p[a]?_p[a]:{kind:"esquema",src:[]}}',
        'function CT(a){return g0[a]&&_p[a]?_p[a]:window.ATLAS_META&&window.ATLAS_META[a]?window.ATLAS_META[a]:{kind:"esquema",src:[]}}',
    ),
    (
        'u.current=F1;',
        'u.current=F1;window.__atlasMap=F1;window.__atlasMaplibre=Dr;',
    ),
    (
        '"raster-brightness-max":.86,"raster-saturation":-.15,"raster-contrast":.05',
        '"raster-brightness-max":1,"raster-saturation":.08,"raster-contrast":.18',
    ),
    (
        'const UT="https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png";',
        'const UT="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}";',
    ),
    (
        'QT=ag.VITE_BASEMAP_TILES||"https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png"',
        'QT=ag.VITE_BASEMAP_TILES||"https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"',
    ),
    (
        'Ja=Tr("b-satlabels",["https://basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}.png"],"© OpenStreetMap · © CARTO"),Zl={atlas:Tr("b-atlas",[QT],"© OpenStreetMap · © CARTO"),papel:Tr("b-papel",["https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png"],"© OpenStreetMap · © CARTO")',
        'Ja=Tr("b-satlabels",["https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}"],"Etiquetas © Esri"),Zl={atlas:Tr("b-atlas",[QT],"© Esri, HERE, Garmin, FAO, NOAA, USGS"),papel:Tr("b-papel",["https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"],"© Esri, HERE, Garmin, USGS")',
    ),
]


def main() -> None:
    text = SRC.read_text(encoding="utf-8", errors="replace")
    mod_start = text.find('<script type="module"')
    if mod_start < 0:
        raise SystemExit("No se encontró el bundle del atlas")
    js_start = text.find(">", mod_start) + 1
    js_end = text.find("</script>", js_start)
    js = text[js_start:js_end]

    style_start = text.find("<style")
    css_start = text.find(">", style_start) + 1
    css_end = text.find("</style>", css_start)
    css = text[css_start:css_end]

    for old, new in PATCHES:
        count = js.count(old)
        if count != 1:
            raise SystemExit(f"Parche no único ({count}): {old[:80]}")
        js = js.replace(old, new, 1)

    (ROOT / "app.js").write_text(js, encoding="utf-8")
    (ROOT / "map.css").write_text(css, encoding="utf-8")
    print(f"wrote app.js ({len(js)} chars) and map.css ({len(css)} chars)")


if __name__ == "__main__":
    main()
