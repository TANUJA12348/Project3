import mongoose from 'mongoose';
import { ALLOWED_CATEGORIES, ALLOWED_REPORT_STATUSES } from '../utils/validators.js';

const reportSchema = new mongoose.Schema(
  {
    reportCode: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    category: {
      type: String,
      required: true,
      enum: ALLOWED_CATEGORIES
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 500
    },
    approximateLocation: {
      lat: { type: Number, required: true, min: -90, max: 90 },
      lng: { type: Number, required: true, min: -180, max: 180 },
      areaId: { type: String, default: 'riverside-campus', trim: true, maxlength: 80 },
      areaLabel: { type: String, default: '', trim: true, maxlength: 140 }
    },
    observedAt: {
      type: Date,
      default: Date.now
    },
    status: {
      type: String,
      enum: ALLOWED_REPORT_STATUSES,
      default: 'pending',
      index: true
    },
    moderatorNote: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500
    },
    reviewedAt: {
      type: Date,
      default: null
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    evidenceUrl: {
      type: String,
      default: null,
      maxlength: 500
    },
    evidenceApproved: {
      type: Boolean,
      default: false
    },
    isDemoData: {
      type: Boolean,
      default: false
    },
    expiresAt: {
      type: Date,
      default: () => {
        const days = Number(process.env.REPORT_RETENTION_DAYS || 30);
        return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
      }
    }
  },
  {
    timestamps: true
  }
);

reportSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Report = mongoose.model('Report', reportSchema);
