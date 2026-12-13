import { Alert } from '../models/Alert.js';
import { Report } from '../models/Report.js';
import { syncExpiredAlerts } from './alertController.js';
import {
  isValidCoordinates,
  minDistanceToPolylineMeters,
  routeIntersectsClosure
} from '../utils/geo.js';

const SAFETY_DISCLAIMER =
  'SafeRoute provides informational support only. It does not guarantee route safety and is not a substitute for official emergency alerts, evacuation orders or emergency services. Follow instructions from local authorities.';

function formatStepInstruction(step) {
  if (!step || !step.maneuver) return 'Continue along route';
  const type = step.maneuver.type || 'proceed';
  const modifier = step.maneuver.modifier ? ` ${step.maneuver.modifier}` : '';
  const road = step.name ? ` onto ${step.name}` : '';
  return `${type.charAt(0).toUpperCase() + type.slice(1)}${modifier}${road}`;
}

export function evaluatePolylineAgainstClosures(polyline, activeClosureAlerts) {
  const blockingClosures = [];
  for (const alert of activeClosureAlerts) {
    if (alert.closureZone && routeIntersectsClosure(polyline, alert.closureZone)) {
      blockingClosures.push({
        id: String(alert._id),
        title: alert.title,
        area: alert.area,
        severity: alert.severity,
        sourceName: alert.sourceName,
        issuedAt: alert.issuedAt,
        expiresAt: alert.expiresAt
      });
    }
  }
  return blockingClosures;
}

export async function suggestRoute(req, res, next) {
  try {
    const origin = req.body.origin;
    const destination = req.body.destination;
    const simulatedUnavailable = req.body.simulateUnavailable === true;

    if (
      !origin ||
      !destination ||
      !isValidCoordinates(Number(origin.lat), Number(origin.lng)) ||
      !isValidCoordinates(Number(destination.lat), Number(destination.lng))
    ) {
      return res.status(400).json({
        error: 'Valid origin and destination coordinates are required for route suggestions.'
      });
    }

    const originPt = { lat: Number(origin.lat), lng: Number(origin.lng) };
    const destPt = { lat: Number(destination.lat), lng: Number(destination.lng) };

    await syncExpiredAlerts();
    const now = new Date();
    const activeClosures = await Alert.find({
      status: 'active',
      expiresAt: { $gt: now },
      isClosure: true,
      closureZone: { $ne: null }
    }).sort({ issuedAt: -1 });

    const staleHours = Number(process.env.STALE_DATA_THRESHOLD_HOURS || 24);
    const newestClosureAt = activeClosures[0]?.updatedAt || activeClosures[0]?.issuedAt || null;
    const isStale = newestClosureAt
      ? Date.now() - new Date(newestClosureAt).getTime() > staleHours * 60 * 60 * 1000
      : false;

    const routingBaseUrl =
      process.env.ROUTING_API_URL || 'https://router.project-osrm.org/route/v1/driving';

    if (simulatedUnavailable || routingBaseUrl === 'disabled') {
      return res.status(503).json({
        status: 'unavailable',
        error:
          'Routing service is unavailable. Please rely on the verified help list and follow official instructions and local signage.',
        disclaimer: SAFETY_DISCLAIMER,
        freshness: {
          checkedAt: now.toISOString(),
          activeClosureCount: activeClosures.length,
          isStale
        }
      });
    }

    let osrmData;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const url = `${routingBaseUrl}/${originPt.lng},${originPt.lat};${destPt.lng},${destPt.lat}?overview=full&geometries=geojson&steps=true`;
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) {
        throw new Error(`Routing status ${response.status}`);
      }
      osrmData = await response.json();
    } catch {
      return res.status(503).json({
        status: 'unavailable',
        error:
          'Could not reach the map routing provider right now. View the verified help list and follow local authority guidance.',
        disclaimer: SAFETY_DISCLAIMER,
        freshness: {
          checkedAt: now.toISOString(),
          activeClosureCount: activeClosures.length,
          isStale
        }
      });
    } finally {
      clearTimeout(timeout);
    }

    const route = osrmData?.routes?.[0];
    const rawCoords = route?.geometry?.coordinates;
    if (!route || !Array.isArray(rawCoords) || rawCoords.length < 2) {
      return res.status(503).json({
        status: 'unavailable',
        error:
          'The routing provider did not return a valid street path between the chosen points.',
        disclaimer: SAFETY_DISCLAIMER
      });
    }

    const polyline = rawCoords.map(([lng, lat]) => ({ lat, lng }));
    const blockingClosures = evaluatePolylineAgainstClosures(polyline, activeClosures);

    if (blockingClosures.length > 0) {
      return res.json({
        status: 'blocked_by_closure',
        routeSuppressed: true,
        label: 'Route Suppressed — Intersects Official Closure Zone',
        warning:
          'The standard street route between these points intersects an active official closure or evacuation zone. SafeRoute has suppressed this suggestion. Follow official local instructions and signage.',
        blockingClosures,
        polyline: null,
        steps: [],
        disclaimer: SAFETY_DISCLAIMER,
        freshness: {
          checkedAt: now.toISOString(),
          activeClosureCount: activeClosures.length,
          newestClosureAt,
          isStale
        }
      });
    }

    // Check proximity to verified hazards and pending (unverified) reports as non-authoritative context
    const [verifiedHazards, pendingReports] = await Promise.all([
      Report.find({ status: 'verified' }).limit(100),
      Report.find({ status: 'pending' }).limit(100)
    ]);

    const nearbyVerifiedHazards = verifiedHazards
      .filter((r) => minDistanceToPolylineMeters(r.approximateLocation, polyline) <= 150)
      .map((r) => ({
        reportCode: r.reportCode,
        category: r.category,
        description: r.description,
        reviewedAt: r.reviewedAt
      }));

    const nearbyPendingCount = pendingReports.filter(
      (r) => minDistanceToPolylineMeters(r.approximateLocation, polyline) <= 150
    ).length;

    const steps = (route.legs || []).flatMap((leg) =>
      (leg.steps || []).map((step) => ({
        instruction: formatStepInstruction(step),
        distanceMeters: Math.round(step.distance || 0),
        durationSeconds: Math.round(step.duration || 0)
      }))
    );

    return res.json({
      status: 'suggested',
      routeSuppressed: false,
      label: 'Ordinary Route Suggestion (Informational Only — Not a Guaranteed Safe Route)',
      distanceMeters: Math.round(route.distance || 0),
      durationSeconds: Math.round(route.duration || 0),
      polyline,
      steps,
      nearbyVerifiedHazards,
      nearbyPendingCount,
      disclaimer: SAFETY_DISCLAIMER,
      freshness: {
        checkedAt: now.toISOString(),
        activeClosureCount: activeClosures.length,
        newestClosureAt,
        isStale
      }
    });
  } catch (err) {
    return next(err);
  }
}
