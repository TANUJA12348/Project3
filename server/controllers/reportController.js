import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs/promises';
import { Report } from '../models/Report.js';
import {
  ALLOWED_CATEGORIES,
  isValidHttpUrl,
  isValidObjectIdString,
  sanitizeText
} from '../utils/validators.js';
import { approximateCoordinate, isValidCoordinates } from '../utils/geo.js';
import { processAndSaveEvidence, UPLOADS_DIR } from '../middleware/upload.js';

function generateReportCode() {
  const num = crypto.randomInt(100000, 999999);
  return `SR-${num}`;
}

export function serializePublicReport(doc, { includeUnmoderatedPending = false } = {}) {
  const obj = doc.toObject ? doc.toObject() : doc;
  const isVerified = obj.status === 'verified';

  return {
    id: String(obj._id),
    reportCode: obj.reportCode,
    category: obj.category,
    description: includeUnmoderatedPending
      ? 'Community report awaiting moderator review (unverified).'
      : obj.description,
    approximateLocation: obj.approximateLocation,
    observedAt: obj.observedAt,
    status: obj.status,
    isUnverified: obj.status !== 'verified',
    moderatorNote: obj.moderatorNote || '',
    reviewedAt: obj.reviewedAt,
    createdAt: obj.createdAt,
    evidenceUrl: isVerified && obj.evidenceApproved ? obj.evidenceUrl : null,
    isDemoData: Boolean(obj.isDemoData)
  };
}

export async function listPublicReports(req, res, next) {
  try {
    const requestedStatus = req.query.status ? String(req.query.status) : 'verified';
    const { areaId } = req.query;

    if (!['verified', 'pending'].includes(requestedStatus)) {
      return res.status(403).json({
        error: 'Public requests only expose verified reports or sanitized pending markers.'
      });
    }

    const filter = { status: requestedStatus };
    if (areaId && areaId !== 'all') {
      filter['approximateLocation.areaId'] = String(areaId);
    }

    const reports = await Report.find(filter).sort({ createdAt: -1 }).limit(150);
    const includeUnmoderatedPending = requestedStatus === 'pending';

    return res.json({
      checkedAt: new Date().toISOString(),
      statusFilter: requestedStatus,
      reports: reports.map((r) => serializePublicReport(r, { includeUnmoderatedPending }))
    });
  } catch (err) {
    return next(err);
  }
}

export async function getPublicReportByCode(req, res, next) {
  try {
    const codeOrId = sanitizeText(req.params.codeOrId, 64);
    if (!codeOrId) {
      return res.status(400).json({ error: 'Report identifier is required.' });
    }

    const query = isValidObjectIdString(codeOrId)
      ? { $or: [{ _id: codeOrId }, { reportCode: codeOrId.toUpperCase() }] }
      : { reportCode: codeOrId.toUpperCase() };

    const report = await Report.findOne(query);
    if (!report) {
      return res.status(404).json({ error: 'No report found matching that identifier.' });
    }

    // Do not expose reporter identity or unmoderated images.
    return res.json({
      report: serializePublicReport(report, { includeUnmoderatedPending: false })
    });
  } catch (err) {
    return next(err);
  }
}

export async function createReport(req, res, next) {
  try {
    const category = sanitizeText(req.body.category, 60);
    const description = sanitizeText(req.body.description, 500);
    const areaId = sanitizeText(req.body.areaId || 'riverside-campus', 80);
    const areaLabel = sanitizeText(req.body.areaLabel || '', 140);
    const consentAccepted =
      req.body.consentAccepted === true || req.body.consentAccepted === 'true';

    const latRaw = Number(req.body.lat ?? req.body.approximateLocation?.lat);
    const lngRaw = Number(req.body.lng ?? req.body.approximateLocation?.lng);

    if (!consentAccepted) {
      return res.status(400).json({
        error: 'You must acknowledge the privacy and consent notice before submitting a report.'
      });
    }

    if (!ALLOWED_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Please select a valid hazard category.' });
    }

    if (!description || description.length < 10) {
      return res.status(400).json({
        error: 'Description must be between 10 and 500 characters.'
      });
    }

    if (!isValidCoordinates(latRaw, lngRaw)) {
      return res.status(400).json({ error: 'Valid approximate latitude and longitude are required.' });
    }

    let observedAt = new Date();
    if (req.body.observedAt) {
      const parsedDate = new Date(req.body.observedAt);
      if (Number.isNaN(parsedDate.getTime())) {
        return res.status(400).json({ error: 'Invalid observation timestamp.' });
      }
      if (parsedDate.getTime() > Date.now() + 15 * 60 * 1000) {
        return res.status(400).json({ error: 'Observation time cannot be in the future.' });
      }
      observedAt = parsedDate;
    }

    let evidenceUrl = null;
    if (req.file) {
      evidenceUrl = await processAndSaveEvidence(req.file);
    } else if (req.body.evidenceUrl) {
      const candidateUrl = sanitizeText(req.body.evidenceUrl, 500);
      if (!isValidHttpUrl(candidateUrl)) {
        return res.status(400).json({ error: 'Provided evidence URL must be a valid HTTP or HTTPS address.' });
      }
      evidenceUrl = candidateUrl;
    }

    let reportCode = generateReportCode();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const exists = await Report.exists({ reportCode });
      if (!exists) break;
      reportCode = generateReportCode();
    }

    const report = await Report.create({
      reportCode,
      category,
      description,
      approximateLocation: {
        lat: approximateCoordinate(latRaw),
        lng: approximateCoordinate(lngRaw),
        areaId: areaId || 'riverside-campus',
        areaLabel
      },
      observedAt,
      status: 'pending',
      evidenceUrl,
      evidenceApproved: false
    });

    return res.status(201).json({
      message: 'Hazard report submitted and placed in the moderation queue as Pending review.',
      report: serializePublicReport(report)
    });
  } catch (err) {
    return next(err);
  }
}

export async function serveEvidence(req, res, next) {
  try {
    const filename = path.basename(String(req.params.filename || ''));
    if (!/^[0-9a-f-]+\.(jpg|png)$/i.test(filename)) {
      return res.status(400).json({ error: 'Invalid evidence file identifier.' });
    }

    const evidencePath = `/api/evidence/${filename}`;
    const report = await Report.findOne({ evidenceUrl: evidencePath });
    if (!report) {
      return res.status(404).json({ error: 'Evidence item not found.' });
    }

    const isPubliclyApproved = report.status === 'verified' && report.evidenceApproved === true;
    const isAdmin = Boolean(req.adminUser);

    if (!isPubliclyApproved && !isAdmin) {
      return res.status(403).json({
        error: 'Uploaded evidence is held for moderator review before public display.'
      });
    }

    const diskPath = path.join(UPLOADS_DIR, filename);
    try {
      await fs.access(diskPath);
    } catch {
      return res.status(404).json({ error: 'Evidence file is not available.' });
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', isPubliclyApproved ? 'public, max-age=300' : 'private, no-store');
    return res.sendFile(diskPath);
  } catch (err) {
    return next(err);
  }
}
