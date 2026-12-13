import { HelpPoint } from '../models/HelpPoint.js';

export function serializeHelpPoint(doc) {
  const obj = doc.toObject ? doc.toObject() : doc;
  const staleHours = Number(process.env.STALE_DATA_THRESHOLD_HOURS || 24);
  const ageMs = Date.now() - new Date(obj.lastVerifiedAt).getTime();

  return {
    id: String(obj._id),
    name: obj.name,
    type: obj.type,
    location: obj.location,
    areaId: obj.areaId,
    address: obj.address,
    contact: obj.contact,
    source: obj.source,
    sourceUrl: obj.sourceUrl || '',
    operatingStatus: obj.operatingStatus,
    capacityNote: obj.operatingStatus === 'confirmed_open' ? obj.capacityNote || '' : '',
    lastVerifiedAt: obj.lastVerifiedAt,
    isStale: ageMs > staleHours * 60 * 60 * 1000,
    status: obj.status,
    isDemoData: Boolean(obj.isDemoData)
  };
}

export async function listPublicHelpPoints(req, res, next) {
  try {
    const { areaId, type } = req.query;
    const filter = { status: 'verified' };

    if (areaId && areaId !== 'all') {
      filter.areaId = String(areaId);
    }
    if (type && type !== 'all') {
      filter.type = String(type);
    }

    const helpPoints = await HelpPoint.find(filter).sort({ name: 1 }).limit(150);
    return res.json({
      checkedAt: new Date().toISOString(),
      helpPoints: helpPoints.map(serializeHelpPoint)
    });
  } catch (err) {
    return next(err);
  }
}
