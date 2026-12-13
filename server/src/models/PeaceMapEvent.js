import mongoose from 'mongoose';

const peaceMapEventSchema = new mongoose.Schema(
  {
    externalId: { type: String, unique: true, sparse: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    eventType: {
      type: String,
      enum: ['early_warning', 'dialogue_session', 'peace_accord', 'resource_sharing'],
      required: true,
    },
    county: { type: String, required: true, trim: true, index: true, maxlength: 64 },
    lat: { type: Number, required: true, min: -5.5, max: 5.5 },
    lng: { type: Number, required: true, min: 33.5, max: 42.5 },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true },
    },
    status: {
      type: String,
      enum: ['active', 'monitoring', 'verified_accord', 'archived'],
      default: 'active',
    },
    linkedReportId: { type: String, trim: true },
    participantsCount: { type: Number, default: 0, min: 0, max: 250000 },
    emergentOutcome: { type: String, required: true, trim: true, maxlength: 500 },
    authorId: { type: String, default: 'seed_peacenet', trim: true },
    visibility: { type: String, enum: ['public'], default: 'public' },
  },
  { timestamps: true }
);

peaceMapEventSchema.index({ location: '2dsphere' });

peaceMapEventSchema.pre('validate', function syncLocation(next) {
  if (typeof this.lng === 'number' && typeof this.lat === 'number') {
    this.location = { type: 'Point', coordinates: [this.lng, this.lat] };
  }
  next();
});

peaceMapEventSchema.methods.toClientJSON = function toClientJSON() {
  return {
    id: this.externalId || this._id.toString(),
    title: this.title,
    eventType: this.eventType,
    county: this.county,
    lat: this.lat,
    lng: this.lng,
    status: this.status,
    linkedReportId: this.linkedReportId || undefined,
    participantsCount: this.participantsCount,
    emergentOutcome: this.emergentOutcome,
    authorId: this.authorId,
    visibility: this.visibility,
    createdAt: this.createdAt?.toISOString?.() || new Date().toISOString(),
    updatedAt: this.updatedAt?.toISOString?.() || new Date().toISOString(),
  };
};

export default mongoose.model('PeaceMapEvent', peaceMapEventSchema);
