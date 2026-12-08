const M_PER_DEG_LAT = 111_320;

export function metersToLngLat(center: [number, number], dx: number, dy: number): [number, number] {
  const [lon, lat] = center;
  return [lon + dx / (M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180)), lat + dy / M_PER_DEG_LAT];
}

export function lngLatToMeters(center: [number, number], lngLat: [number, number]): [number, number] {
  const [lon0, lat0] = center;
  return [(lngLat[0] - lon0) * M_PER_DEG_LAT * Math.cos((lat0 * Math.PI) / 180), (lngLat[1] - lat0) * M_PER_DEG_LAT];
}

/** Corner coordinates (TL, TR, BR, BL) for a square extent of half-size h metres. */
export function squareCorners(
  center: [number, number],
  h: number,
): [[number, number], [number, number], [number, number], [number, number]] {
  return [
    metersToLngLat(center, -h, h),
    metersToLngLat(center, h, h),
    metersToLngLat(center, h, -h),
    metersToLngLat(center, -h, -h),
  ];
}

export function ellipsePolygon(center: [number, number], rx: number, ry: number, rotDeg = 0, n = 48): GeoJSON.Polygon {
  const rot = (rotDeg * Math.PI) / 180;
  const ring: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 * Math.PI;
    const x = rx * Math.cos(a);
    const y = ry * Math.sin(a);
    ring.push(metersToLngLat(center, x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot)));
  }
  return { type: "Polygon", coordinates: [ring] };
}

export function formatCoord(lon: number, lat: number, format: "decimal" | "dms"): string {
  if (format === "decimal")
    return `${Math.abs(lat).toFixed(5)}° ${lat >= 0 ? "N" : "S"}  ${Math.abs(lon).toFixed(5)}° ${lon >= 0 ? "E" : "W"}`;
  const dms = (v: number) => {
    const a = Math.abs(v);
    const d = Math.floor(a);
    const m = Math.floor((a - d) * 60);
    const s = ((a - d) * 60 - m) * 60;
    return `${d}°${String(m).padStart(2, "0")}′${s.toFixed(1).padStart(4, "0")}″`;
  };
  return `${dms(lat)} ${lat >= 0 ? "N" : "S"}  ${dms(lon)} ${lon >= 0 ? "E" : "W"}`;
}
