import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    actorName: {
      type: String,
      default: 'System',
      maxlength: 120
    },
    actorEmail: {
      type: String,
      default: '',
      maxlength: 160
    },
    action: {
      type: String,
      required: true,
      maxlength: 80
    },
    targetType: {
      type: String,
      required: true,
      enum: ['report', 'alert', 'helpPoint', 'auth']
    },
    targetId: {
      type: String,
      required: true,
      maxlength: 120
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true
    },
    note: {
      type: String,
      default: '',
      maxlength: 500
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    }
  },
  {
    timestamps: false
  }
);

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
