const EARTH_RADIUS_METERS = 6371000;

export function isValidCoordinates(lat, lng) {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Quantize reported coordinates slightly (~11m-35m precision) so citizen reports
 * preserve approximate hazard location without recording exact residential pinpoints.
 */
export function approximateCoordinate(value) {
  return Math.round(Number(value) * 10000) / 10000;
}

export function haversineMeters(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_METERS * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function projectToLocalMeters(point, refLat) {
  const radLat = (refLat * Math.PI) / 180;
  const x = point.lng * 111320 * Math.cos(radLat);
  const y = point.lat * 110540;
  return { x, y };
}

function pointToSegmentDistanceMeters(p, a, b) {
  const refLat = (p.lat + a.lat + b.lat) / 3;
  const P = projectToLocalMeters(p, refLat);
  const A = projectToLocalMeters(a, refLat);
  const B = projectToLocalMeters(b, refLat);

  const abx = B.x - A.x;
  const aby = B.y - A.y;
  const apx = P.x - A.x;
  const apy = P.y - A.y;
  const lenSq = abx * abx + aby * aby;

  if (lenSq === 0) {
    return Math.hypot(P.x - A.x, P.y - A.y);
  }

  const t = Math.max(0, Math.min(1, (apx * abx + apy * aby) / lenSq));
  const closestX = A.x + t * abx;
  const closestY = A.y + t * aby;
  return Math.hypot(P.x - closestX, P.y - closestY);
}

export function pointInPolygon(point, polygonCoords) {
  if (!Array.isArray(polygonCoords) || polygonCoords.length < 3) {
    return false;
  }
  let inside = false;
  for (let i = 0, j = polygonCoords.length - 1; i < polygonCoords.length; j = i++) {
    const xi = polygonCoords[i][0];
    const yi = polygonCoords[i][1];
    const xj = polygonCoords[j][0];
    const yj = polygonCoords[j][1];

    const intersect =
      yi > point.lng !== yj > point.lng &&
      point.lat < ((xj - xi) * (point.lng - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function segmentsIntersect(a1, a2, b1, b2) {
  const cross = (o, a, b) => (a.lat - o.lat) * (b.lng - o.lng) - (a.lng - o.lng) * (b.lat - o.lat);
  const onSegment = (p, q, r) =>
    q.lat <= Math.max(p.lat, r.lat) + 1e-9 &&
    q.lat >= Math.min(p.lat, r.lat) - 1e-9 &&
    q.lng <= Math.max(p.lng, r.lng) + 1e-9 &&
    q.lng >= Math.min(p.lng, r.lng) - 1e-9;

  const d1 = cross(b1, b2, a1);
  const d2 = cross(b1, b2, a2);
  const d3 = cross(a1, a2, b1);
  const d4 = cross(a1, a2, b2);

  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return true;
  }
  if (Math.abs(d1) < 1e-9 && onSegment(b1, a1, b2)) return true;
  if (Math.abs(d2) < 1e-9 && onSegment(b1, a2, b2)) return true;
  if (Math.abs(d3) < 1e-9 && onSegment(a1, b1, a2)) return true;
  if (Math.abs(d4) < 1e-9 && onSegment(a1, b2, a2)) return true;
  return false;
}

/**
 * Checks whether a polyline (array of {lat, lng}) intersects an authoritative closure zone.
 */
export function routeIntersectsClosure(polyline, closureZone) {
  if (!Array.isArray(polyline) || polyline.length < 2 || !closureZone) {
    return false;
  }

  if (closureZone.kind === 'circle' && closureZone.center && closureZone.radiusMeters > 0) {
    for (let i = 0; i < polyline.length - 1; i++) {
      const dist = pointToSegmentDistanceMeters(closureZone.center, polyline[i], polyline[i + 1]);
      if (dist <= closureZone.radiusMeters) {
        return true;
      }
    }
    return false;
  }

  if (closureZone.kind === 'polygon' && Array.isArray(closureZone.coordinates) && closureZone.coordinates.length >= 3) {
    const coords = closureZone.coordinates;
    for (const pt of polyline) {
      if (pointInPolygon(pt, coords)) {
        return true;
      }
    }
    for (let i = 0; i < polyline.length - 1; i++) {
      const p1 = polyline[i];
      const p2 = polyline[i + 1];
      const mid = { lat: (p1.lat + p2.lat) / 2, lng: (p1.lng + p2.lng) / 2 };
      if (pointInPolygon(mid, coords)) {
        return true;
      }
      for (let j = 0; j < coords.length; j++) {
        const c1 = { lat: coords[j][0], lng: coords[j][1] };
        const nextIdx = (j + 1) % coords.length;
        const c2 = { lat: coords[nextIdx][0], lng: coords[nextIdx][1] };
        if (segmentsIntersect(p1, p2, c1, c2)) {
          return true;
        }
      }
    }
  }

  return false;
}

export function minDistanceToPolylineMeters(point, polyline) {
  if (!Array.isArray(polyline) || polyline.length === 0) return Infinity;
  if (polyline.length === 1) return haversineMeters(point, polyline[0]);
  let min = Infinity;
  for (let i = 0; i < polyline.length - 1; i++) {
    const d = pointToSegmentDistanceMeters(point, polyline[i], polyline[i + 1]);
    if (d < min) min = d;
  }
  return min;
}
