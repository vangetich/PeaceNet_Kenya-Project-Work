import mongoose from 'mongoose';

const fieldReportSchema = new mongoose.Schema(
  {
    externalId: { type: String, unique: true, sparse: true, trim: true },
    title: { type: String, required: true, trim: true, minlength: 4, maxlength: 160 },
    summary: { type: String, required: true, trim: true, minlength: 10, maxlength: 1200 },
    county: { type: String, required: true, trim: true, index: true, maxlength: 64 },
    subCounty: { type: String, required: true, trim: true, maxlength: 64 },
    lat: { type: Number, required: true, min: -5.5, max: 5.5 },
    lng: { type: Number, required: true, min: 33.5, max: 42.5 },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true }, // [lng, lat]
    },
    category: {
      type: String,
      enum: [
        'resource_grazing',
        'intercommunal_dialogue',
        'civic_election',
        'climate_water',
        'youth_inclusion',
        'cross_border',
      ],
      required: true,
    },
    priority: {
      type: String,
      enum: ['observe', 'elevated', 'urgent'],
      default: 'elevated',
      index: true,
    },
    channel: {
      type: String,
      enum: ['sms_ussd', 'offline_pwa', 'voice_desk', 'partner_portal'],
      default: 'offline_pwa',
    },
    status: {
      type: String,
      enum: ['new', 'triaged', 'linked_taskforce', 'resolved'],
      default: 'new',
      index: true,
    },
    authorId: { type: String, required: true, trim: true, index: true },
    authorName: { type: String, trim: true, default: 'Field Monitor' },
    visibility: {
      type: String,
      enum: ['public', 'restricted'],
      default: 'public',
      index: true,
    },
    audioClipId: { type: String, trim: true },
    audioUrl: { type: String, trim: true },
    audioDurationSec: { type: Number },
    photoUrl: { type: String, trim: true },
    photoExifStripped: { type: Boolean, default: false },
    photoStrippedSummary: { type: String, trim: true },
  },
  { timestamps: true }
);

fieldReportSchema.index({ location: '2dsphere' });
fieldReportSchema.index({ createdAt: -1 });

fieldReportSchema.pre('validate', function syncLocation(next) {
  if (typeof this.lng === 'number' && typeof this.lat === 'number') {
    this.location = { type: 'Point', coordinates: [this.lng, this.lat] };
  }
  next();
});

fieldReportSchema.methods.toClientJSON = function toClientJSON() {
  return {
    id: this.externalId || this._id.toString(),
    title: this.title,
    summary: this.summary,
    county: this.county,
    subCounty: this.subCounty,
    lat: this.lat,
    lng: this.lng,
    category: this.category,
    priority: this.priority,
    channel: this.channel,
    status: this.status,
    authorId: this.authorId,
    authorName: this.authorName,
    visibility: this.visibility,
    syncState: 'synced',
    audioClipId: this.audioClipId || undefined,
    audioUrl: this.audioUrl || undefined,
    audioDurationSec: this.audioDurationSec || undefined,
    photoDataUrl: this.photoUrl || undefined,
    photoExifStripped: this.photoExifStripped || undefined,
    photoStrippedSummary: this.photoStrippedSummary || undefined,
    createdAt: this.createdAt?.toISOString?.() || new Date().toISOString(),
    updatedAt: this.updatedAt?.toISOString?.() || new Date().toISOString(),
  };
};

export default mongoose.model('FieldReport', fieldReportSchema);
