import { Alert } from '../models/Alert.js';

export async function syncExpiredAlerts() {
  const now = new Date();
  await Alert.updateMany(
    { status: 'active', expiresAt: { $lte: now } },
    { $set: { status: 'expired' } }
  );
  return now;
}

export function serializeAlert(alertDoc) {
  const obj = alertDoc.toObject ? alertDoc.toObject() : alertDoc;
  const now = Date.now();
  const expiresAtMs = new Date(obj.expiresAt).getTime();
  const issuedAtMs = new Date(obj.issuedAt).getTime();
  const staleHours = Number(process.env.STALE_DATA_THRESHOLD_HOURS || 24);
  const effectiveStatus = obj.status === 'expired' || expiresAtMs <= now ? 'expired' : 'active';
  const isStale = now - issuedAtMs > staleHours * 60 * 60 * 1000;

  return {
    id: String(obj._id),
    title: obj.title,
    message: obj.message,
    severity: obj.severity,
    area: obj.area,
    areaId: obj.areaId,
    sourceName: obj.sourceName,
    sourceUrl: obj.sourceUrl || '',
    issuedAt: obj.issuedAt,
    expiresAt: obj.expiresAt,
    status: effectiveStatus,
    isClosure: Boolean(obj.isClosure),
    closureZone: obj.closureZone || null,
    isDemoData: Boolean(obj.isDemoData),
    isStale,
    updatedAt: obj.updatedAt
  };
}

export async function listPublicAlerts(req, res, next) {
  try {
    await syncExpiredAlerts();

    const { areaId, includeExpired } = req.query;
    const filter = {};

    if (includeExpired !== 'true') {
      filter.status = 'active';
      filter.expiresAt = { $gt: new Date() };
    }

    if (areaId && areaId !== 'all') {
      filter.$or = [{ areaId: String(areaId) }, { areaId: 'all' }];
    }

    const alerts = await Alert.find(filter).sort({ issuedAt: -1 }).limit(100);
    return res.json({
      checkedAt: new Date().toISOString(),
      alerts: alerts.map(serializeAlert)
    });
  } catch (err) {
    return next(err);
  }
}
