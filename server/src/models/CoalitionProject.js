import mongoose from 'mongoose';

const coalitionProjectSchema = new mongoose.Schema(
  {
    externalId: { type: String, unique: true, sparse: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    county: { type: String, required: true, trim: true, index: true, maxlength: 64 },
    leadOrgId: { type: String, required: true, trim: true },
    partnerOrgIds: [{ type: String, trim: true }],
    status: {
      type: String,
      enum: ['proposed', 'active', 'scaling', 'completed'],
      default: 'active',
    },
    beneficiaries: { type: Number, default: 0, min: 0, max: 5000000 },
    sdgTags: [{ type: String, trim: true }],
    authorId: { type: String, default: 'seed_peacenet', trim: true },
    visibility: { type: String, enum: ['public'], default: 'public' },
  },
  { timestamps: true }
);

coalitionProjectSchema.methods.toClientJSON = function toClientJSON() {
  return {
    id: this.externalId || this._id.toString(),
    title: this.title,
    description: this.description,
    county: this.county,
    leadOrgId: this.leadOrgId,
    partnerOrgIds: this.partnerOrgIds || [],
    status: this.status,
    beneficiaries: this.beneficiaries,
    sdgTags: this.sdgTags || [],
    authorId: this.authorId,
    visibility: this.visibility,
    createdAt: this.createdAt?.toISOString?.() || new Date().toISOString(),
    updatedAt: this.updatedAt?.toISOString?.() || new Date().toISOString(),
  };
};

export default mongoose.model('CoalitionProject', coalitionProjectSchema);
