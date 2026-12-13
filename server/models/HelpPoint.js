import mongoose from 'mongoose';
import { ALLOWED_HELP_TYPES, ALLOWED_OPERATING_STATUSES } from '../utils/validators.js';

const helpPointSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140
    },
    type: {
      type: String,
      required: true,
      enum: ALLOWED_HELP_TYPES
    },
    location: {
      lat: { type: Number, required: true, min: -90, max: 90 },
      lng: { type: Number, required: true, min: -180, max: 180 }
    },
    areaId: {
      type: String,
      default: 'riverside-campus',
      trim: true,
      maxlength: 80
    },
    address: {
      type: String,
      required: true,
      trim: true,
      maxlength: 220
    },
    contact: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160
    },
    source: {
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
    operatingStatus: {
      type: String,
      enum: ALLOWED_OPERATING_STATUSES,
      default: 'unconfirmed'
    },
    capacityNote: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200
    },
    lastVerifiedAt: {
      type: Date,
      required: true,
      default: Date.now
    },
    status: {
      type: String,
      enum: ['verified', 'archived'],
      default: 'verified',
      index: true
    },
    isDemoData: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

export const HelpPoint = mongoose.model('HelpPoint', helpPointSchema);
