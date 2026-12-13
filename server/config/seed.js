import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import { connectDatabase, disconnectDatabase } from './db.js';
import { User } from '../models/User.js';
import { Alert } from '../models/Alert.js';
import { HelpPoint } from '../models/HelpPoint.js';
import { Report } from '../models/Report.js';
import { AuditLog } from '../models/AuditLog.js';

export async function seedDemoData() {
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'coordinator@saferoute.local').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'SafeRouteDemo!2026';
  const adminName = process.env.SEED_ADMIN_NAME || 'Pilot Coordinator';

  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    admin = await User.create({
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: 'admin',
      verifiedAt: new Date()
    });
  }

  const now = Date.now();
  const hours = (h) => new Date(now + h * 60 * 60 * 1000);

  const existingAlerts = await Alert.countDocuments();
  if (existingAlerts === 0) {
    await Alert.insertMany([
      {
        title: 'Waterfront Esplanade Flood Closure (Demo Sample)',
        message:
          'Demo / not for real emergency use: Authoritative sample closure along Waterfront Esplanade and Hawthorne West Approach due to high river stage. Do not attempt to cross closed barriers.',
        severity: 'critical',
        area: 'Northbridge Waterfront & Basin',
        areaId: 'northbridge-basin',
        sourceName: 'Riverside Municipal Flood Control Bulletin (Demo Sample)',
        sourceUrl: 'https://example.org/demo-flood-bulletin',
        issuedAt: hours(-2),
        expiresAt: hours(48),
        status: 'active',
        isClosure: true,
        closureZone: {
          kind: 'polygon',
          coordinates: [
            [45.5174, -122.6758],
            [45.5174, -122.6712],
            [45.5122, -122.6712],
            [45.5122, -122.6758]
          ]
        },
        isDemoData: true,
        createdBy: admin._id
      },
      {
        title: 'Water Ave Rail Underpass Surface Water Warning (Demo Sample)',
        message:
          'Demo / not for real emergency use: Standing water reported near Water Ave Rail Underpass. Pedestrians and cyclists advised to follow posted detours.',
        severity: 'warning',
        area: 'Harbour East & Transit Yard',
        areaId: 'harbour-east',
        sourceName: 'Regional Weather & Hydrology Watch (Demo Sample)',
        sourceUrl: 'https://example.org/demo-hydrology-watch',
        issuedAt: hours(-3),
        expiresAt: hours(36),
        status: 'active',
        isClosure: true,
        closureZone: {
          kind: 'circle',
          center: { lat: 45.5112, lng: -122.6666 },
          radiusMeters: 160
        },
        isDemoData: true,
        createdBy: admin._id
      },
      {
        title: 'Campus Main Corridors Open — Caution Near Drains (Demo Sample)',
        message:
          'Demo / not for real emergency use: Campus walkways remain open with maintenance teams clearing storm drains along South Park Blocks.',
        severity: 'advisory',
        area: 'Riverside University Campus',
        areaId: 'riverside-campus',
        sourceName: 'Riverside Campus Facilities Office (Demo Sample)',
        sourceUrl: 'https://example.org/demo-campus-advisory',
        issuedAt: hours(-1),
        expiresAt: hours(24),
        status: 'active',
        isClosure: false,
        closureZone: null,
        isDemoData: true,
        createdBy: admin._id
      },
      {
        title: 'Earlier Drain Inspection Notice — Expired (Demo Sample)',
        message:
          'Demo / not for real emergency use: Scheduled culvert inspection has concluded and this notice has automatically expired.',
        severity: 'watch',
        area: 'Riverside University Campus',
        areaId: 'riverside-campus',
        sourceName: 'Riverside Campus Facilities Office (Demo Sample)',
        sourceUrl: '',
        issuedAt: hours(-18),
        expiresAt: hours(-4),
        status: 'expired',
        isClosure: false,
        closureZone: null,
        isDemoData: true,
        createdBy: admin._id
      }
    ]);
  }

  const existingHelpPoints = await HelpPoint.countDocuments();
  if (existingHelpPoints === 0) {
    await HelpPoint.insertMany([
      {
        name: 'Campus Student Union Help Desk (Demo Sample)',
        type: 'help_desk',
        location: { lat: 45.5119, lng: -122.6849 },
        areaId: 'riverside-campus',
        address: '1825 SW Broadway, Riverside Campus (Demo Address)',
        contact: 'Demo Ext 555-0112 (Sample Only)',
        source: 'University Emergency Coordination Office (Demo Sample)',
        sourceUrl: 'https://example.org/demo-campus-helpdesk',
        operatingStatus: 'confirmed_open',
        capacityNote: 'Demo Sample: Confirmed open for campus guidance and device charging.',
        lastVerifiedAt: hours(-1),
        status: 'verified',
        isDemoData: true
      },
      {
        name: 'Civic Plaza Shelter Hall (Demo Sample)',
        type: 'shelter',
        location: { lat: 45.5182, lng: -122.6789 },
        areaId: 'northbridge-basin',
        address: '1120 SW 5th Ave, Northbridge Sector (Demo Address)',
        contact: 'Demo Line +1-555-0174 (Sample Only)',
        source: 'City Civic Emergency Services (Demo Sample)',
        sourceUrl: 'https://example.org/demo-civic-shelter',
        operatingStatus: 'confirmed_open',
        capacityNote: 'Demo Sample: Confirmed open (estimated 120 spaces available).',
        lastVerifiedAt: hours(-2),
        status: 'verified',
        isDemoData: true
      },
      {
        name: 'Marquam Ridge Urgent Clinic (Demo Sample)',
        type: 'medical',
        location: { lat: 45.5048, lng: -122.6852 },
        areaId: 'riverside-campus',
        address: '620 SW Ridge Rd, Riverside Campus South (Demo Address)',
        contact: 'Demo Line +1-555-0148 (Sample Only)',
        source: 'Regional Health Network Directory (Demo Sample)',
        sourceUrl: 'https://example.org/demo-clinic',
        operatingStatus: 'limited',
        capacityNote: '',
        lastVerifiedAt: hours(-4),
        status: 'verified',
        isDemoData: true
      },
      {
        name: 'Eastbank Community Assembly Hall (Demo Sample)',
        type: 'assistance_point',
        location: { lat: 45.5092, lng: -122.6652 },
        areaId: 'harbour-east',
        address: '1945 SE Water Ave, Harbour East (Demo Address)',
        contact: 'Demo Line +1-555-0198 (Sample Only)',
        source: 'Harbour East Neighbourhood Liaison (Demo Sample)',
        sourceUrl: '',
        operatingStatus: 'unconfirmed',
        capacityNote: '',
        lastVerifiedAt: hours(-10),
        status: 'verified',
        isDemoData: true
      }
    ]);
  }

  const existingReports = await Report.countDocuments();
  if (existingReports === 0) {
    await Report.insertMany([
      {
        reportCode: 'SR-100101',
        category: 'blocked_road',
        description:
          'Fallen tree limb obstructing the east curb lane near South Park Blocks & Oak Crossing (Demo Sample).',
        approximateLocation: {
          lat: 45.5142,
          lng: -122.6833,
          areaId: 'riverside-campus',
          areaLabel: 'South Park Blocks & Oak Crossing'
        },
        observedAt: hours(-2),
        status: 'verified',
        moderatorNote: 'Confirmed by campus grounds crew; cones placed around curb lane (Demo Sample).',
        reviewedAt: hours(-1),
        reviewedBy: admin._id,
        evidenceUrl: null,
        evidenceApproved: false,
        isDemoData: true
      },
      {
        reportCode: 'SR-100102',
        category: 'flooding',
        description:
          'Standing stormwater pooling across crosswalk near SE Division Transit Hub (Demo Sample).',
        approximateLocation: {
          lat: 45.5051,
          lng: -122.6641,
          areaId: 'harbour-east',
          areaLabel: 'SE Division Transit Hub'
        },
        observedAt: hours(-0.5),
        status: 'pending',
        moderatorNote: '',
        reviewedAt: null,
        reviewedBy: null,
        evidenceUrl: null,
        evidenceApproved: false,
        isDemoData: true
      },
      {
        reportCode: 'SR-100103',
        category: 'damaged_infrastructure',
        description:
          'Loose pedestrian railing panel observed near bridge stairs (Demo Sample).',
        approximateLocation: {
          lat: 45.5131,
          lng: -122.6742,
          areaId: 'northbridge-basin',
          areaLabel: 'Hawthorne West Approach'
        },
        observedAt: hours(-5),
        status: 'clarification_requested',
        moderatorNote: 'Please confirm whether the loose panel is on the north or south pedestrian ramp.',
        reviewedAt: hours(-3),
        reviewedBy: admin._id,
        evidenceUrl: null,
        evidenceApproved: false,
        isDemoData: true
      }
    ]);
  }

  const existingLogs = await AuditLog.countDocuments();
  if (existingLogs === 0) {
    await AuditLog.create({
      actorId: admin._id,
      actorName: admin.name,
      actorEmail: admin.email,
      action: 'DEMO_SEED',
      targetType: 'auth',
      targetId: String(admin._id),
      note: 'Seeded clearly labelled demonstration pilot data (not for real emergency use).'
    });
  }

  return { adminEmail };
}

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirectRun) {
  connectDatabase()
    .then(() => seedDemoData())
    .then(({ adminEmail }) => {
      console.log(`Seeded SafeRoute demo data. Coordinator account: ${adminEmail}`);
      return disconnectDatabase();
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
