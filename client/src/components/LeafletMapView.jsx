import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

function makeBadgeIcon(className, symbol, label) {
  return L.divIcon({
    className: 'sr-div-icon-wrapper',
    html: `<div class="sr-marker-pin ${className}" title="${label}">${symbol}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15]
  });
}

export function LeafletMapView({
  center = { lat: 45.5122, lng: -122.6785 },
  zoom = 14,
  helpPoints = [],
  alerts = [],
  verifiedReports = [],
  pendingReports = [],
  routePolyline = null,
  selectedPin = null,
  onSelectItem,
  onMapClick,
  onTileUnavailable,
  simulateTileFailure = false,
  height = '520px'
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layersRef = useRef(null);
  const tileErrorsRef = useRef(0);
  const onMapClickRef = useRef(onMapClick);
  const onSelectItemRef = useRef(onSelectItem);
  const onTileUnavailableRef = useRef(onTileUnavailable);

  onMapClickRef.current = onMapClick;
  onSelectItemRef.current = onSelectItem;
  onTileUnavailableRef.current = onTileUnavailable;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom,
      zoomControl: true
    });

    const tileUrl = simulateTileFailure
      ? 'https://127.0.0.1:1/unavailable-tiles/{z}/{x}/{y}.png'
      : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

    const tileLayer = L.tileLayer(tileUrl, {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    });

    tileErrorsRef.current = 0;
    tileLayer.on('tileerror', () => {
      tileErrorsRef.current += 1;
      if (tileErrorsRef.current >= 3) {
        onTileUnavailableRef.current?.();
      }
    });

    tileLayer.addTo(map);
    const layerGroup = L.layerGroup().addTo(map);
    map.on('click', (event) => {
      onMapClickRef.current?.({
        lat: Number(event.latlng.lat.toFixed(5)),
        lng: Number(event.latlng.lng.toFixed(5))
      });
    });

    mapRef.current = map;
    layersRef.current = layerGroup;

    if (simulateTileFailure) {
      onTileUnavailableRef.current?.();
    }

    return () => {
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
  }, [simulateTileFailure]);

  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setView([center.lat, center.lng], zoom, { animate: true });
  }, [center.lat, center.lng, zoom]);

  useEffect(() => {
    const group = layersRef.current;
    if (!group) return;
    group.clearLayers();

    // 1. Official alerts & authoritative closure zones
    alerts.forEach((alert) => {
      if (alert.closureZone?.kind === 'polygon' && Array.isArray(alert.closureZone.coordinates)) {
        const poly = L.polygon(alert.closureZone.coordinates, {
          color: '#b91c1c',
          weight: 2,
          fillColor: '#ef4444',
          fillOpacity: 0.22
        });
        poly.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectItemRef.current?.({ kind: 'alert', data: alert });
        });
        poly.addTo(group);

        const boundsCenter = poly.getBounds().getCenter();
        const marker = L.marker(boundsCenter, {
          icon: makeBadgeIcon('sr-marker-alert', '!', alert.title)
        });
        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectItemRef.current?.({ kind: 'alert', data: alert });
        });
        marker.addTo(group);
      } else if (alert.closureZone?.kind === 'circle' && alert.closureZone.center) {
        const circle = L.circle([alert.closureZone.center.lat, alert.closureZone.center.lng], {
          radius: alert.closureZone.radiusMeters || 150,
          color: '#b91c1c',
          weight: 2,
          fillColor: '#f97316',
          fillOpacity: 0.22
        });
        circle.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectItemRef.current?.({ kind: 'alert', data: alert });
        });
        circle.addTo(group);

        const marker = L.marker([alert.closureZone.center.lat, alert.closureZone.center.lng], {
          icon: makeBadgeIcon('sr-marker-alert', '!', alert.title)
        });
        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectItemRef.current?.({ kind: 'alert', data: alert });
        });
        marker.addTo(group);
      }
    });

    // 2. Verified Help Points
    helpPoints.forEach((hp) => {
      if (!hp.location) return;
      const symbol = hp.type === 'medical' ? '+' : hp.type === 'shelter' ? 'S' : 'H';
      const marker = L.marker([hp.location.lat, hp.location.lng], {
        icon: makeBadgeIcon('sr-marker-help', symbol, hp.name)
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectItemRef.current?.({ kind: 'helpPoint', data: hp });
      });
      marker.addTo(group);
    });

    // 3. Verified community hazard reports
    verifiedReports.forEach((rep) => {
      if (!rep.approximateLocation) return;
      const marker = L.marker([rep.approximateLocation.lat, rep.approximateLocation.lng], {
        icon: makeBadgeIcon('sr-marker-verified', 'V', `Verified hazard ${rep.reportCode}`)
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectItemRef.current?.({ kind: 'report', data: rep });
      });
      marker.addTo(group);
    });

    // 4. Pending / Unverified community reports (visually distinct)
    pendingReports.forEach((rep) => {
      if (!rep.approximateLocation) return;
      const marker = L.marker([rep.approximateLocation.lat, rep.approximateLocation.lng], {
        icon: makeBadgeIcon(
          'sr-marker-pending',
          '?',
          `Pending review (Unverified): ${rep.reportCode}`
        )
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectItemRef.current?.({ kind: 'report', data: rep });
      });
      marker.addTo(group);
    });

    // 5. Ordinary Route Suggestion Polyline
    if (Array.isArray(routePolyline) && routePolyline.length >= 2) {
      const latlngs = routePolyline.map((pt) => [pt.lat, pt.lng]);
      L.polyline(latlngs, {
        color: '#1d4ed8',
        weight: 5,
        opacity: 0.85,
        dashArray: '8 6'
      }).addTo(group);
    }

    // 6. Selected location pin (report form or manual waypoint)
    if (selectedPin && typeof selectedPin.lat === 'number' && typeof selectedPin.lng === 'number') {
      L.marker([selectedPin.lat, selectedPin.lng], {
        icon: makeBadgeIcon('sr-marker-pick', 'P', 'Selected point')
      }).addTo(group);
    }
  }, [alerts, helpPoints, verifiedReports, pendingReports, routePolyline, selectedPin]);

  return (
    <div
      ref={containerRef}
      className="leaflet-shell"
      style={{ height }}
      aria-label="Interactive SafeRoute emergency information map"
    />
  );
}
