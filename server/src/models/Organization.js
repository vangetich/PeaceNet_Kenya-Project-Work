import mongoose from 'mongoose';

const organizationSchema = new mongoose.Schema(
  {
    externalId: { type: String, unique: true, sparse: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    orgType: {
      type: String,
      enum: ['ngo', 'cbo', 'interfaith', 'youth_network', 'women_peace_council'],
      required: true,
    },
    county: { type: String, required: true, trim: true, index: true, maxlength: 64 },
    region: { type: String, required: true, trim: true, index: true, maxlength: 64 },
    lat: { type: Number, required: true, min: -5.5, max: 5.5 },
    lng: { type: Number, required: true, min: 33.5, max: 42.5 },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true }, // [lng, lat]
    },
    focusAreas: [{ type: String, trim: true, maxlength: 80 }],
    verified: { type: Boolean, default: false },
    memberCount: { type: Number, default: 1, min: 1, max: 500000 },
    ownerId: { type: String, default: 'seed_peacenet', trim: true },
    visibility: { type: String, enum: ['public'], default: 'public' },
  },
  { timestamps: true }
);

organizationSchema.index({ location: '2dsphere' });
organizationSchema.index({ name: 'text', county: 'text', region: 'text', focusAreas: 'text' });

organizationSchema.pre('validate', function syncLocation(next) {
  if (typeof this.lng === 'number' && typeof this.lat === 'number') {
    this.location = { type: 'Point', coordinates: [this.lng, this.lat] };
  }
  next();
});

organizationSchema.methods.toClientJSON = function toClientJSON() {
  return {
    id: this.externalId || this._id.toString(),
    name: this.name,
    orgType: this.orgType,
    county: this.county,
    region: this.region,
    lat: this.lat,
    lng: this.lng,
    focusAreas: this.focusAreas || [],
    verified: this.verified,
    memberCount: this.memberCount,
    ownerId: this.ownerId,
    visibility: this.visibility,
    createdAt: this.createdAt?.toISOString?.() || new Date().toISOString(),
    updatedAt: this.updatedAt?.toISOString?.() || new Date().toISOString(),
  };
};

export default mongoose.model('Organization', organizationSchema);
