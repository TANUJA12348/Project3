import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import request from 'supertest';

import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { seedDemoData } from '../config/seed.js';
import { Alert } from '../models/Alert.js';
import { AuditLog } from '../models/AuditLog.js';
import { Report } from '../models/Report.js';
import { evaluatePolylineAgainstClosures } from '../controllers/routeController.js';
import { UPLOADS_DIR } from '../middleware/upload.js';
import { isValidCoordinates, routeIntersectsClosure } from '../utils/geo.js';
import { stripImageMetadata } from '../utils/imageStripper.js';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-for-saferoute-suite';

let mongodProc = null;
let tempDbDir = null;
let app = null;

function findFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

async function startTempMongod() {
  const candidates = [
    process.env.MONGOD_PATH,
    'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
    'mongod'
  ].filter(Boolean);

  const mongodBin = candidates.find((p) => p === 'mongod' || fs.existsSync(p));
  if (!mongodBin) {
    throw new Error('Could not locate mongod binary for test execution.');
  }

  tempDbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saferoute-test-db-'));
  const port = await findFreePort();

  mongodProc = spawn(
    mongodBin,
    ['--port', String(port), '--dbpath', tempDbDir, '--bind_ip', '127.0.0.1'],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Timed out waiting for mongod startup.')), 15000);
    const onData = (chunk) => {
      const text = chunk.toString();
      if (text.includes('Waiting for connections') || text.includes('"msg":"Waiting for connections"')) {
        clearTimeout(timeout);
        resolve();
      }
    };
    mongodProc.stdout.on('data', onData);
    mongodProc.stderr.on('data', onData);
    mongodProc.on('exit', (code) => {
      clearTimeout(timeout);
      reject(new Error(`mongod exited early with code ${code}`));
    });
  });

  return `mongodb://127.0.0.1:${port}/saferoute_test`;
}

function buildTestJpegWithExif() {
  const soi = Buffer.from([0xff, 0xd8]);
  // APP0 JFIF
  const app0 = Buffer.from([0xff, 0xe0, 0x00, 0x07, 0x4a, 0x46, 0x49, 0x46, 0x00]);
  // APP1 EXIF containing sensitive text marker
  const exifPayload = Buffer.from('Exif\0\0GPS_PRIVATE_CAMERA_TAG', 'ascii');
  const app1Len = Buffer.alloc(2);
  app1Len.writeUInt16BE(exifPayload.length + 2, 0);
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), app1Len, exifPayload]);
  // COM segment
  const comPayload = Buffer.from('PrivatePhoneComment', 'ascii');
  const comLen = Buffer.alloc(2);
  comLen.writeUInt16BE(comPayload.length + 2, 0);
  const com = Buffer.concat([Buffer.from([0xff, 0xfe]), comLen, comPayload]);
  // SOS + dummy image data + EOI
  const sos = Buffer.from([0xff, 0xda, 0x00, 0x04, 0x11, 0x22, 0xff, 0xd9]);
  return Buffer.concat([soi, app0, app1, com, sos]);
}

function makePngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function buildTestPngWithText() {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = makePngChunk('IHDR', Buffer.alloc(13));
  const text = makePngChunk('tEXt', Buffer.from('Author\0SecretName', 'ascii'));
  const exif = makePngChunk('eXIf', Buffer.from('GPS_LAT_LON', 'ascii'));
  const idat = makePngChunk('IDAT', Buffer.from([1, 2, 3, 4]));
  const iend = makePngChunk('IEND', Buffer.alloc(0));
  return Buffer.concat([sig, ihdr, text, exif, idat, iend]);
}

before(async () => {
  const uri = process.env.TEST_MONGODB_URI || (await startTempMongod());
  await connectDatabase(uri);
  await seedDemoData();
  app = createApp();
});

after(async () => {
  await disconnectDatabase();
  if (mongodProc) {
    mongodProc.kill();
    await new Promise((r) => setTimeout(r, 400));
  }
  if (tempDbDir && fs.existsSync(tempDbDir)) {
    fs.rmSync(tempDbDir, { recursive: true, force: true });
  }
});

test('Geo validation & closure intersection logic', () => {
  assert.equal(isValidCoordinates(45.512, -122.681), true);
  assert.equal(isValidCoordinates(95, -122.681), false);
  assert.equal(isValidCoordinates(Number.NaN, -122.681), false);

  const polygonClosure = {
    kind: 'polygon',
    coordinates: [
      [45.517, -122.676],
      [45.517, -122.671],
      [45.512, -122.671],
      [45.512, -122.676]
    ]
  };
  assert.equal(
    routeIntersectsClosure(
      [
        { lat: 45.514, lng: -122.678 },
        { lat: 45.514, lng: -122.670 }
      ],
      polygonClosure
    ),
    true
  );
  assert.equal(
    routeIntersectsClosure(
      [
        { lat: 45.520, lng: -122.685 },
        { lat: 45.522, lng: -122.680 }
      ],
      polygonClosure
    ),
    false
  );
});

test('Image metadata stripper removes EXIF/COM/tEXt while rejecting invalid files', () => {
  const jpegWithExif = buildTestJpegWithExif();
  const strippedJpeg = stripImageMetadata(jpegWithExif);
  assert.equal(strippedJpeg.type, 'jpeg');
  assert.equal(strippedJpeg.buffer.includes('GPS_PRIVATE_CAMERA_TAG'), false);
  assert.equal(strippedJpeg.buffer.includes('PrivatePhoneComment'), false);
  assert.equal(strippedJpeg.buffer.includes('JFIF'), true);

  const pngWithMeta = buildTestPngWithText();
  const strippedPng = stripImageMetadata(pngWithMeta);
  assert.equal(strippedPng.type, 'png');
  assert.equal(strippedPng.buffer.includes('SecretName'), false);
  assert.equal(strippedPng.buffer.includes('GPS_LAT_LON'), false);
  assert.equal(strippedPng.buffer.includes('IHDR'), true);
  assert.equal(strippedPng.buffer.includes('IEND'), true);

  assert.equal(stripImageMetadata(Buffer.from('not an image file')), null);
});

test('Public report validation rejects missing fields or unaccepted consent', async () => {
  const beforeCount = await Report.countDocuments();

  const missingFields = await request(app)
    .post('/api/reports')
    .send({ category: 'flooding', description: 'Too short' });
  assert.equal(missingFields.status, 400);

  const noConsent = await request(app).post('/api/reports').send({
    category: 'flooding',
    description: 'Water pooling across main street crosswalk.',
    lat: 45.5122,
    lng: -122.6845,
    consentAccepted: false
  });
  assert.equal(noConsent.status, 400);

  const afterCount = await Report.countDocuments();
  assert.equal(afterCount, beforeCount);
});

test('End-to-end report lifecycle: Pending -> Moderation -> Verified + AuditLog', async () => {
  const jpegBuffer = buildTestJpegWithExif();

  // 1. Submit valid report with EXIF-bearing JPEG
  const createRes = await request(app)
    .post('/api/reports')
    .field('category', 'blocked_road')
    .field('description', 'Downed utility pole blocking eastbound campus access lane.')
    .field('lat', '45.5134')
    .field('lng', '-122.6821')
    .field('areaId', 'riverside-campus')
    .field('areaLabel', 'SW Campus Access Lane')
    .field('consentAccepted', 'true')
    .attach('evidence', jpegBuffer, { filename: 'hazard.jpg', contentType: 'image/jpeg' });

  assert.equal(createRes.status, 201);
  assert.equal(createRes.body.report.status, 'pending');
  assert.match(createRes.body.report.reportCode, /^SR-\d{6}$/);
  assert.equal(createRes.body.report.evidenceUrl, null); // Hidden until approved!

  const createdReport = await Report.findOne({ reportCode: createRes.body.report.reportCode });
  assert.ok(createdReport);
  assert.ok(createdReport.evidenceUrl);

  // Verify EXIF bytes were stripped from saved file
  const savedFilename = path.basename(createdReport.evidenceUrl);
  const diskBytes = fs.readFileSync(path.join(UPLOADS_DIR, savedFilename));
  assert.equal(diskBytes.includes('GPS_PRIVATE_CAMERA_TAG'), false);

  // 2. Public cannot fetch unmoderated evidence before verification
  const unauthEvidenceRes = await request(app).get(createdReport.evidenceUrl);
  assert.equal(unauthEvidenceRes.status, 403);

  // 3. Public verified reports query does NOT include pending reports
  const verifiedRes = await request(app).get('/api/reports?status=verified');
  assert.equal(verifiedRes.status, 200);
  assert.equal(
    verifiedRes.body.reports.some((r) => r.reportCode === createdReport.reportCode),
    false
  );
  assert.equal(
    verifiedRes.body.reports.every((r) => r.status === 'verified'),
    true
  );

  // 4. Non-admin cannot call moderation endpoint
  const unauthMod = await request(app)
    .patch(`/api/admin/reports/${createdReport._id}`)
    .send({ status: 'verified' });
  assert.equal(unauthMod.status, 401);

  // 5. Admin login (wrong password fails, right password succeeds)
  const badLogin = await request(app)
    .post('/api/admin/login')
    .send({ email: 'coordinator@saferoute.local', password: 'WrongPassword!' });
  assert.equal(badLogin.status, 401);

  const loginRes = await request(app)
    .post('/api/admin/login')
    .send({ email: 'coordinator@saferoute.local', password: 'SafeRouteDemo!2026' });
  assert.equal(loginRes.status, 200);
  assert.ok(loginRes.body.token);
  const token = loginRes.body.token;

  // 6. Admin verifies report and approves stripped image
  const modRes = await request(app)
    .patch(`/api/admin/reports/${createdReport._id}`)
    .set('Authorization', `Bearer ${token}`)
    .send({
      status: 'verified',
      moderatorNote: 'Verified with campus facilities patrol.',
      evidenceApproved: true
    });
  assert.equal(modRes.status, 200);
  assert.equal(modRes.body.report.status, 'verified');
  assert.ok(modRes.body.report.reviewedAt);

  // 7. Public can now see verified report and approved evidence + track by code
  const afterVerifiedRes = await request(app).get('/api/reports?status=verified');
  assert.equal(
    afterVerifiedRes.body.reports.some((r) => r.reportCode === createdReport.reportCode),
    true
  );

  const statusLookup = await request(app).get(`/api/reports/${createdReport.reportCode}`);
  assert.equal(statusLookup.status, 200);
  assert.equal(statusLookup.body.report.status, 'verified');
  assert.equal(statusLookup.body.report.moderatorNote, 'Verified with campus facilities patrol.');
  assert.equal(statusLookup.body.report.reviewedBy, undefined);

  const approvedEvidence = await request(app).get(createdReport.evidenceUrl);
  assert.equal(approvedEvidence.status, 200);

  // 8. Audit log entry exists
  const logEntry = await AuditLog.findOne({
    targetType: 'report',
    targetId: createdReport.reportCode,
    action: 'REPORT_VERIFY'
  });
  assert.ok(logEntry);

  // Clean up test report & file
  const delRes = await request(app)
    .delete(`/api/admin/reports/${createdReport._id}`)
    .set('Authorization', `Bearer ${token}`)
    .send({ note: 'Test cleanup' });
  assert.equal(delRes.status, 200);
});

test('Expired alerts are hidden from active alerts endpoint', async () => {
  const alertsRes = await request(app).get('/api/alerts');
  assert.equal(alertsRes.status, 200);
  assert.equal(
    alertsRes.body.alerts.every((a) => a.status === 'active'),
    true
  );

  // Create an alert with past expiry directly and verify syncExpiredAlerts hides it
  await Alert.create({
    title: 'Transient Test Expired Alert',
    message: 'This test alert expired five minutes ago and must not appear active.',
    severity: 'watch',
    area: 'Riverside University Campus',
    areaId: 'riverside-campus',
    sourceName: 'Automated Test Suite',
    issuedAt: new Date(Date.now() - 60 * 60 * 1000),
    expiresAt: new Date(Date.now() - 5 * 60 * 1000),
    status: 'active',
    isDemoData: true
  });

  const refreshed = await request(app).get('/api/alerts');
  assert.equal(refreshed.status, 200);
  assert.equal(
    refreshed.body.alerts.some((a) => a.title === 'Transient Test Expired Alert'),
    false
  );
});

test('Route suggestion suppresses intersecting closures and handles unavailable routing cleanly', async () => {
  const activeClosures = await Alert.find({
    status: 'active',
    isClosure: true,
    closureZone: { $ne: null }
  });
  assert.ok(activeClosures.length >= 1);

  const crossingPolyline = [
    { lat: 45.5145, lng: -122.6770 },
    { lat: 45.5145, lng: -122.6700 }
  ];
  const blocking = evaluatePolylineAgainstClosures(crossingPolyline, activeClosures);
  assert.ok(blocking.length >= 1);

  const unavailableRes = await request(app)
    .post('/api/routes/suggest')
    .send({
      origin: { lat: 45.5119, lng: -122.6849 },
      destination: { lat: 45.5182, lng: -122.6789 },
      simulateUnavailable: true
    });
  assert.equal(unavailableRes.status, 503);
  assert.equal(unavailableRes.body.status, 'unavailable');
  assert.match(unavailableRes.body.disclaimer, /does not guarantee route safety/i);

  // Mock external OSRM fetch to test live HTTP route suppression vs safe non-intersecting route
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({
      ok: true,
      json: async () => ({
        routes: [
          {
            distance: 920,
            duration: 210,
            geometry: {
              coordinates: [
                [-122.677, 45.5145],
                [-122.67, 45.5145]
              ]
            },
            legs: [{ steps: [{ distance: 920, duration: 210, name: 'Waterfront Ave', maneuver: { type: 'depart' } }] }]
          }
        ]
      })
    });

    const blockedRes = await request(app)
      .post('/api/routes/suggest')
      .send({
        origin: { lat: 45.5145, lng: -122.677 },
        destination: { lat: 45.5145, lng: -122.67 }
      });
    assert.equal(blockedRes.status, 200);
    assert.equal(blockedRes.body.status, 'blocked_by_closure');
    assert.equal(blockedRes.body.routeSuppressed, true);
    assert.equal(blockedRes.body.polyline, null);
    assert.ok(blockedRes.body.blockingClosures.length >= 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Admin alert creation/expiry and help point capacity rules', async () => {
  const loginRes = await request(app)
    .post('/api/admin/login')
    .send({ email: 'coordinator@saferoute.local', password: 'SafeRouteDemo!2026' });
  const token = loginRes.body.token;

  const createdAlert = await request(app)
    .post('/api/admin/alerts')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Test Bridge Approach Advisory',
      message: 'Maintenance inspection ongoing on east walkway for two hours.',
      severity: 'advisory',
      area: 'Riverside University Campus',
      areaId: 'riverside-campus',
      sourceName: 'Facilities Desk',
      expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString()
    });
  assert.equal(createdAlert.status, 201);
  const alertId = createdAlert.body.alert.id;

  const expiredRes = await request(app)
    .patch(`/api/admin/alerts/${alertId}`)
    .set('Authorization', `Bearer ${token}`)
    .send({ status: 'expired' });
  assert.equal(expiredRes.status, 200);
  assert.equal(expiredRes.body.alert.status, 'expired');

  // Help point with unconfirmed status must strip capacityNote so unconfirmed capacity is never implied
  const hpRes = await request(app)
    .post('/api/admin/help-points')
    .set('Authorization', `Bearer ${token}`)
    .send({
      name: 'West Annex Station',
      type: 'help_desk',
      areaId: 'riverside-campus',
      address: '400 SW Elm St',
      contact: 'Ext 555-0188',
      source: 'Campus Operations',
      operatingStatus: 'unconfirmed',
      capacityNote: 'Should not appear publicly until confirmed',
      lat: 45.5128,
      lng: -122.6851
    });
  assert.equal(hpRes.status, 201);
  assert.equal(hpRes.body.helpPoint.capacityNote, '');
});
