import mongoose from 'mongoose';

/**
 * Append-only safeguarding audit trail.
 * Records EXIF metadata stripping, PII redactions, GBV Quick Exits, SMS broadcasts, and RBAC events.
 */
const auditLogSchema = new mongoose.Schema(
  {
    externalId: { type: String, unique: true, sparse: true, trim: true },
    actorId: { type: String, required: true, trim: true, index: true },
    actorRole: {
      type: String,
      enum: ['field_monitor', 'cso_partner', 'policy_researcher', 'public_visitor', 'admin'],
      required: true,
    },
    action: { type: String, required: true, trim: true, maxlength: 64 },
    targetCollection: { type: String, required: true, trim: true, maxlength: 64 },
    targetId: { type: String, required: true, trim: true, maxlength: 128 },
    county: { type: String, trim: true, maxlength: 64 },
    severity: {
      type: String,
      enum: ['info', 'safeguard', 'warning'],
      default: 'info',
    },
    summary: { type: String, required: true, trim: true, maxlength: 360 },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ timestamp: -1 });

auditLogSchema.methods.toClientJSON = function toClientJSON() {
  return {
    id: this.externalId || this._id.toString(),
    timestamp: this.timestamp?.toISOString?.() || this.createdAt?.toISOString?.() || new Date().toISOString(),
    actorId: this.actorId,
    actorRole: this.actorRole,
    action: this.action,
    targetCollection: this.targetCollection,
    targetId: this.targetId,
    county: this.county || undefined,
    severity: this.severity,
    summary: this.summary,
    metadata: this.metadata || undefined,
  };
};

export default mongoose.model('AuditLog', auditLogSchema);
