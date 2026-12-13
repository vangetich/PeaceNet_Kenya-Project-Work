import mongoose from 'mongoose';

const nerveCentreAlertSchema = new mongoose.Schema(
  {
    externalId: { type: String, unique: true, sparse: true, trim: true },
    channel: {
      type: String,
      enum: ['africastalking_sms', 'ussd_gateway', 'offline_pwa', 'sms_simulator'],
      required: true,
    },
    senderAlias: { type: String, required: true, trim: true, maxlength: 40 },
    county: { type: String, required: true, trim: true, index: true, maxlength: 64 },
    constituency: { type: String, required: true, trim: true, maxlength: 64 },
    region: { type: String, trim: true, default: 'Rift Valley' },
    lat: { type: Number, required: true, min: -5.5, max: 5.5 },
    lng: { type: Number, required: true, min: 33.5, max: 42.5 },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true },
    },
    category: {
      type: String,
      enum: ['tension', 'rumour', 'displacement', 'peace_milestone', 'gbv_security'],
      required: true,
    },
    urgency: {
      type: String,
      enum: ['observe', 'elevated', 'urgent'],
      default: 'elevated',
    },
    sanitizedText: { type: String, required: true, trim: true, maxlength: 1000 },
    piiStripped: { type: Boolean, required: true, default: true },
    piiRedactionSummary: { type: String, trim: true, default: 'PII scrubbed on ingestion.' },
    verificationStatus: {
      type: String,
      enum: ['pending_verification', 'cross_checked', 'verified', 'resolved_deescalation'],
      default: 'pending_verification',
      index: true,
    },
    verifiedBy: { type: String, trim: true },
    verificationNotes: { type: String, trim: true },
    authorId: { type: String, default: 'sms_gateway', trim: true },
    visibility: {
      type: String,
      enum: ['public', 'restricted'],
      default: 'public',
      index: true,
    },
  },
  { timestamps: true }
);

nerveCentreAlertSchema.index({ location: '2dsphere' });
nerveCentreAlertSchema.index({ createdAt: -1 });

nerveCentreAlertSchema.pre('validate', function enforceGbvAndGeo(next) {
  if (this.category === 'gbv_security') {
    this.visibility = 'restricted';
  }
  if (typeof this.lng === 'number' && typeof this.lat === 'number') {
    this.location = { type: 'Point', coordinates: [this.lng, this.lat] };
  }
  next();
});

nerveCentreAlertSchema.methods.toClientJSON = function toClientJSON() {
  return {
    id: this.externalId || this._id.toString(),
    channel: this.channel,
    senderAlias: this.senderAlias,
    county: this.county,
    constituency: this.constituency,
    region: this.region,
    lat: this.lat,
    lng: this.lng,
    category: this.category,
    urgency: this.urgency,
    rawText: this.sanitizedText,
    sanitizedText: this.sanitizedText,
    piiStripped: this.piiStripped,
    piiDetectedTypes: [],
    piiRedactionSummary: this.piiRedactionSummary,
    verificationStatus: this.verificationStatus,
    crossChecksCount: this.verificationStatus === 'pending_verification' ? 0 : 1,
    crossCheckNotes: this.verificationNotes ? [this.verificationNotes] : [],
    isPeaceFirstPositive:
      this.category === 'peace_milestone' || this.verificationStatus === 'resolved_deescalation',
    verifiedBy: this.verifiedBy || undefined,
    verificationNotes: this.verificationNotes || undefined,
    visibility: this.visibility,
    syncState: 'synced',
    receivedAt: this.createdAt?.toISOString?.() || new Date().toISOString(),
    createdAt: this.createdAt?.toISOString?.() || new Date().toISOString(),
    updatedAt: this.updatedAt?.toISOString?.() || new Date().toISOString(),
  };
};

export default mongoose.model('NerveCentreAlert', nerveCentreAlertSchema);
