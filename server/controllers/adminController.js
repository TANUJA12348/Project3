import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { Report } from '../models/Report.js';
import { Alert } from '../models/Alert.js';
import { HelpPoint } from '../models/HelpPoint.js';
import { AuditLog } from '../models/AuditLog.js';
import { getJwtSecret } from '../middleware/auth.js';
import { deleteEvidenceFile } from '../middleware/upload.js';
import { serializeAlert, syncExpiredAlerts } from './alertController.js';
import { serializeHelpPoint } from './helpPointController.js';
import {
  ALLOWED_HELP_TYPES,
  ALLOWED_OPERATING_STATUSES,
  ALLOWED_REPORT_STATUSES,
  ALLOWED_SEVERITIES,
  isValidHttpUrl,
  isValidObjectIdString,
  sanitizeText
} from '../utils/validators.js';
import { isValidCoordinates } from '../utils/geo.js';

async function recordAudit(adminUser, { action, targetType, targetId, note = '', details = null }) {
  await AuditLog.create({
    actorId: adminUser?._id || null,
    actorName: adminUser?.name || 'System',
    actorEmail: adminUser?.email || '',
    action,
    targetType,
    targetId: String(targetId),
    note: sanitizeText(note, 500),
    details
  });
}

function serializeAdminReport(doc) {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    id: String(obj._id),
    reportCode: obj.reportCode,
    category: obj.category,
    description: obj.description,
    approximateLocation: obj.approximateLocation,
    observedAt: obj.observedAt,
    status: obj.status,
    moderatorNote: obj.moderatorNote || '',
    reviewedAt: obj.reviewedAt,
    reviewedBy: obj.reviewedBy
      ? {
          id: String(obj.reviewedBy._id || obj.reviewedBy),
          name: obj.reviewedBy.name || undefined
        }
      : null,
    evidenceUrl: obj.evidenceUrl || null,
    evidenceApproved: Boolean(obj.evidenceApproved),
    isDemoData: Boolean(obj.isDemoData),
    createdAt: obj.createdAt,
    expiresAt: obj.expiresAt
  };
}

function validateClosureZone(rawZone) {
  if (!rawZone) return null;
  if (rawZone.kind === 'circle') {
    const lat = Number(rawZone.center?.lat);
    const lng = Number(rawZone.center?.lng);
    const radiusMeters = Number(rawZone.radiusMeters);
    if (!isValidCoordinates(lat, lng) || !Number.isFinite(radiusMeters) || radiusMeters < 10 || radiusMeters > 50000) {
      return undefined;
    }
    return {
      kind: 'circle',
      center: { lat, lng },
      radiusMeters
    };
  }
  if (rawZone.kind === 'polygon' && Array.isArray(rawZone.coordinates) && rawZone.coordinates.length >= 3) {
    const coords = rawZone.coordinates.map((pt) => [Number(pt[0]), Number(pt[1])]);
    if (coords.some(([lat, lng]) => !isValidCoordinates(lat, lng))) {
      return undefined;
    }
    return {
      kind: 'polygon',
      coordinates: coords
    };
  }
  return undefined;
}

export async function login(req, res, next) {
  try {
    const email = sanitizeText(req.body.email || '', 160).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !['admin', 'moderator'].includes(user.role)) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const expiresIn = process.env.JWT_EXPIRES_IN || '8h';
    const token = jwt.sign(
      { sub: String(user._id), role: user.role },
      getJwtSecret(),
      { expiresIn }
    );

    res.cookie('saferoute_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 8 * 60 * 60 * 1000
    });

    await recordAudit(user, {
      action: 'ADMIN_LOGIN',
      targetType: 'auth',
      targetId: String(user._id),
      note: 'Administrator signed in.'
    });

    return res.json({
      token,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (err) {
    return next(err);
  }
}

export async function logout(_req, res) {
  res.clearCookie('saferoute_token');
  return res.json({ message: 'Signed out.' });
}

export async function me(req, res) {
  return res.json({
    user: {
      id: String(req.adminUser._id),
      name: req.adminUser.name,
      email: req.adminUser.email,
      role: req.adminUser.role
    }
  });
}

export async function listAllReports(req, res, next) {
  try {
    const filter = {};
    if (req.query.status && req.query.status !== 'all') {
      const status = String(req.query.status);
      if (!ALLOWED_REPORT_STATUSES.includes(status)) {
        return res.status(400).json({ error: 'Invalid status filter.' });
      }
      filter.status = status;
    }

    const reports = await Report.find(filter)
      .populate('reviewedBy', 'name')
      .sort({ createdAt: -1 })
      .limit(200);

    return res.json({
      reports: reports.map(serializeAdminReport)
    });
  } catch (err) {
    return next(err);
  }
}

export async function moderateReport(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectIdString(id)) {
      return res.status(400).json({ error: 'Invalid report ID.' });
    }

    const status = sanitizeText(req.body.status, 40);
    const moderatorNote = sanitizeText(req.body.moderatorNote || '', 500);
    const evidenceApproved = req.body.evidenceApproved === true;

    if (!['verified', 'rejected', 'clarification_requested', 'outdated'].includes(status)) {
      return res.status(400).json({ error: 'Invalid moderation status decision.' });
    }

    const report = await Report.findById(id);
    if (!report) {
      return res.status(404).json({ error: 'Report not found.' });
    }

    const previousStatus = report.status;
    report.status = status;
    report.moderatorNote = moderatorNote;
    report.reviewedAt = new Date();
    report.reviewedBy = req.adminUser._id;
    report.evidenceApproved = status === 'verified' ? evidenceApproved : false;
    await report.save();

    const actionMap = {
      verified: 'REPORT_VERIFY',
      rejected: 'REPORT_REJECT',
      clarification_requested: 'REPORT_CLARIFY',
      outdated: 'REPORT_OUTDATED'
    };

    await recordAudit(req.adminUser, {
      action: actionMap[status],
      targetType: 'report',
      targetId: report.reportCode,
      note: moderatorNote || `Status changed from ${previousStatus} to ${status}.`,
      details: { previousStatus, newStatus: status, evidenceApproved: report.evidenceApproved }
    });

    await report.populate('reviewedBy', 'name');
    return res.json({ report: serializeAdminReport(report) });
  } catch (err) {
    return next(err);
  }
}

export async function deleteReport(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectIdString(id)) {
      return res.status(400).json({ error: 'Invalid report ID.' });
    }

    const report = await Report.findById(id);
    if (!report) {
      return res.status(404).json({ error: 'Report not found.' });
    }

    const code = report.reportCode;
    const evidenceUrl = report.evidenceUrl;
    await report.deleteOne();
    await deleteEvidenceFile(evidenceUrl);

    await recordAudit(req.adminUser, {
      action: 'REPORT_DELETE',
      targetType: 'report',
      targetId: code,
      note: sanitizeText(req.body?.note || 'Report removed under moderation policy.', 500)
    });

    return res.json({ message: 'Report removed.' });
  } catch (err) {
    return next(err);
  }
}

export async function listAllAlerts(_req, res, next) {
  try {
    await syncExpiredAlerts();
    const alerts = await Alert.find().sort({ issuedAt: -1 }).limit(150);
    return res.json({ alerts: alerts.map(serializeAlert) });
  } catch (err) {
    return next(err);
  }
}

export async function createAlert(req, res, next) {
  try {
    const title = sanitizeText(req.body.title, 140);
    const message = sanitizeText(req.body.message, 1000);
    const severity = sanitizeText(req.body.severity, 40);
    const area = sanitizeText(req.body.area, 120);
    const areaId = sanitizeText(req.body.areaId || 'all', 80);
    const sourceName = sanitizeText(req.body.sourceName, 140);
    const sourceUrl = sanitizeText(req.body.sourceUrl || '', 500);
    const isClosure = req.body.isClosure === true;

    if (!title || title.length < 3) {
      return res.status(400).json({ error: 'Alert title must be at least 3 characters.' });
    }
    if (!message || message.length < 10) {
      return res.status(400).json({ error: 'Alert message must be at least 10 characters.' });
    }
    if (!ALLOWED_SEVERITIES.includes(severity)) {
      return res.status(400).json({ error: 'Invalid alert severity.' });
    }
    if (!area || !sourceName) {
      return res.status(400).json({ error: 'Area and official source name are required.' });
    }
    if (sourceUrl && !isValidHttpUrl(sourceUrl)) {
      return res.status(400).json({ error: 'Source URL must be a valid HTTP or HTTPS link.' });
    }

    const issuedAt = req.body.issuedAt ? new Date(req.body.issuedAt) : new Date();
    const expiresAt = new Date(req.body.expiresAt);
    if (Number.isNaN(issuedAt.getTime()) || Number.isNaN(expiresAt.getTime())) {
      return res.status(400).json({ error: 'Valid issue and expiry timestamps are required.' });
    }
    if (expiresAt <= issuedAt) {
      return res.status(400).json({ error: 'Expiry time must be later than issue time.' });
    }

    let closureZone = null;
    if (req.body.closureZone) {
      closureZone = validateClosureZone(req.body.closureZone);
      if (closureZone === undefined) {
        return res.status(400).json({ error: 'Invalid closure zone coordinates or radius.' });
      }
    }

    const alert = await Alert.create({
      title,
      message,
      severity,
      area,
      areaId,
      sourceName,
      sourceUrl,
      issuedAt,
      expiresAt,
      status: expiresAt <= new Date() ? 'expired' : 'active',
      isClosure: Boolean(isClosure && closureZone),
      closureZone,
      createdBy: req.adminUser._id
    });

    await recordAudit(req.adminUser, {
      action: 'ALERT_CREATE',
      targetType: 'alert',
      targetId: String(alert._id),
      note: `Published alert "${alert.title}" (${alert.severity}).`
    });

    return res.status(201).json({ alert: serializeAlert(alert) });
  } catch (err) {
    return next(err);
  }
}

export async function updateAlert(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectIdString(id)) {
      return res.status(400).json({ error: 'Invalid alert ID.' });
    }

    const alert = await Alert.findById(id);
    if (!alert) {
      return res.status(404).json({ error: 'Alert not found.' });
    }

    if (req.body.title !== undefined) {
      const title = sanitizeText(req.body.title, 140);
      if (title.length < 3) return res.status(400).json({ error: 'Invalid title length.' });
      alert.title = title;
    }
    if (req.body.message !== undefined) {
      const message = sanitizeText(req.body.message, 1000);
      if (message.length < 10) return res.status(400).json({ error: 'Invalid message length.' });
      alert.message = message;
    }
    if (req.body.severity !== undefined) {
      if (!ALLOWED_SEVERITIES.includes(req.body.severity)) {
        return res.status(400).json({ error: 'Invalid alert severity.' });
      }
      alert.severity = req.body.severity;
    }
    if (req.body.sourceName !== undefined) {
      alert.sourceName = sanitizeText(req.body.sourceName, 140);
    }
    if (req.body.sourceUrl !== undefined) {
      const sourceUrl = sanitizeText(req.body.sourceUrl, 500);
      if (sourceUrl && !isValidHttpUrl(sourceUrl)) {
        return res.status(400).json({ error: 'Invalid source URL.' });
      }
      alert.sourceUrl = sourceUrl;
    }
    if (req.body.expiresAt !== undefined) {
      const expiresAt = new Date(req.body.expiresAt);
      if (Number.isNaN(expiresAt.getTime())) {
        return res.status(400).json({ error: 'Invalid expiry date.' });
      }
      alert.expiresAt = expiresAt;
      alert.status = expiresAt <= new Date() ? 'expired' : 'active';
    }
    if (req.body.status === 'expired') {
      alert.status = 'expired';
      if (alert.expiresAt > new Date()) {
        alert.expiresAt = new Date();
      }
    }

    await alert.save();

    await recordAudit(req.adminUser, {
      action: alert.status === 'expired' ? 'ALERT_EXPIRE' : 'ALERT_UPDATE',
      targetType: 'alert',
      targetId: String(alert._id),
      note: `Updated alert "${alert.title}" (status: ${alert.status}).`
    });

    return res.json({ alert: serializeAlert(alert) });
  } catch (err) {
    return next(err);
  }
}

export async function listAllHelpPoints(_req, res, next) {
  try {
    const helpPoints = await HelpPoint.find().sort({ name: 1 }).limit(200);
    return res.json({ helpPoints: helpPoints.map(serializeHelpPoint) });
  } catch (err) {
    return next(err);
  }
}

export async function createHelpPoint(req, res, next) {
  try {
    const name = sanitizeText(req.body.name, 140);
    const type = sanitizeText(req.body.type, 40);
    const address = sanitizeText(req.body.address, 220);
    const contact = sanitizeText(req.body.contact, 160);
    const source = sanitizeText(req.body.source, 140);
    const sourceUrl = sanitizeText(req.body.sourceUrl || '', 500);
    const areaId = sanitizeText(req.body.areaId || 'riverside-campus', 80);
    const operatingStatus = sanitizeText(req.body.operatingStatus || 'unconfirmed', 40);
    const capacityNote = sanitizeText(req.body.capacityNote || '', 200);
    const lat = Number(req.body.location?.lat ?? req.body.lat);
    const lng = Number(req.body.location?.lng ?? req.body.lng);

    if (!name || !address || !contact || !source) {
      return res.status(400).json({ error: 'Name, address, contact, and trusted source are required.' });
    }
    if (!ALLOWED_HELP_TYPES.includes(type)) {
      return res.status(400).json({ error: 'Invalid help point type.' });
    }
    if (!ALLOWED_OPERATING_STATUSES.includes(operatingStatus)) {
      return res.status(400).json({ error: 'Invalid operating status.' });
    }
    if (!isValidCoordinates(lat, lng)) {
      return res.status(400).json({ error: 'Valid coordinates are required.' });
    }
    if (sourceUrl && !isValidHttpUrl(sourceUrl)) {
      return res.status(400).json({ error: 'Invalid source URL.' });
    }

    const helpPoint = await HelpPoint.create({
      name,
      type,
      location: { lat, lng },
      areaId,
      address,
      contact,
      source,
      sourceUrl,
      operatingStatus,
      capacityNote: operatingStatus === 'confirmed_open' ? capacityNote : '',
      lastVerifiedAt: new Date(),
      status: 'verified'
    });

    await recordAudit(req.adminUser, {
      action: 'HELP_POINT_CREATE',
      targetType: 'helpPoint',
      targetId: String(helpPoint._id),
      note: `Created help point "${helpPoint.name}" (${helpPoint.operatingStatus}).`
    });

    return res.status(201).json({ helpPoint: serializeHelpPoint(helpPoint) });
  } catch (err) {
    return next(err);
  }
}

export async function updateHelpPoint(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectIdString(id)) {
      return res.status(400).json({ error: 'Invalid help point ID.' });
    }

    const helpPoint = await HelpPoint.findById(id);
    if (!helpPoint) {
      return res.status(404).json({ error: 'Help point not found.' });
    }

    if (req.body.operatingStatus !== undefined) {
      if (!ALLOWED_OPERATING_STATUSES.includes(req.body.operatingStatus)) {
        return res.status(400).json({ error: 'Invalid operating status.' });
      }
      helpPoint.operatingStatus = req.body.operatingStatus;
    }
    if (req.body.capacityNote !== undefined) {
      helpPoint.capacityNote =
        helpPoint.operatingStatus === 'confirmed_open'
          ? sanitizeText(req.body.capacityNote, 200)
          : '';
    }
    if (req.body.contact !== undefined) {
      helpPoint.contact = sanitizeText(req.body.contact, 160);
    }
    if (req.body.source !== undefined) {
      helpPoint.source = sanitizeText(req.body.source, 140);
    }
    if (req.body.status !== undefined && ['verified', 'archived'].includes(req.body.status)) {
      helpPoint.status = req.body.status;
    }

    helpPoint.lastVerifiedAt = new Date();
    await helpPoint.save();

    await recordAudit(req.adminUser, {
      action: 'HELP_POINT_UPDATE',
      targetType: 'helpPoint',
      targetId: String(helpPoint._id),
      note: `Updated "${helpPoint.name}" -> ${helpPoint.operatingStatus} (${helpPoint.status}).`
    });

    return res.json({ helpPoint: serializeHelpPoint(helpPoint) });
  } catch (err) {
    return next(err);
  }
}

export async function listAuditLogs(_req, res, next) {
  try {
    const logs = await AuditLog.find().sort({ timestamp: -1 }).limit(200);
    return res.json({
      auditLogs: logs.map((log) => ({
        id: String(log._id),
        actorName: log.actorName,
        actorEmail: log.actorEmail,
        action: log.action,
        targetType: log.targetType,
        targetId: log.targetId,
        timestamp: log.timestamp,
        note: log.note,
        details: log.details
      }))
    });
  } catch (err) {
    return next(err);
  }
}
