import mongoose from 'mongoose';
import { ALLOWED_SEVERITIES } from '../utils/validators.js';

const closureZoneSchema = new mongoose.Schema(
  {
    kind: {
      type: String,
      enum: ['circle', 'polygon'],
      required: true
    },
    center: {
      lat: { type: Number, min: -90, max: 90 },
      lng: { type: Number, min: -180, max: 180 }
    },
    radiusMeters: {
      type: Number,
      min: 10,
      max: 50000
    },
    coordinates: {
      type: [[Number]],
      default: undefined
    }
  },
  { _id: false }
);

const alertSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 140
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 1000
    },
    severity: {
      type: String,
      required: true,
      enum: ALLOWED_SEVERITIES
    },
    area: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    areaId: {
      type: String,
      default: 'all',
      trim: true,
      maxlength: 80
    },
    sourceName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140
    },
    sourceUrl: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500
    },
    issuedAt: {
      type: Date,
      required: true,
      default: Date.now
    },
    expiresAt: {
      type: Date,
      required: true
    },
    status: {
      type: String,
      enum: ['active', 'expired'],
      default: 'active',
      index: true
    },
    isClosure: {
      type: Boolean,
      default: false
    },
    closureZone: {
      type: closureZoneSchema,
      default: null
    },
    isDemoData: {
      type: Boolean,
      default: false
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  {
    timestamps: true
  }
);

export const Alert = mongoose.model('Alert', alertSchema);
