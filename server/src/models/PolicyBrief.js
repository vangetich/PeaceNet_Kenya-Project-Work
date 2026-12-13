import mongoose from 'mongoose';

const policyBriefSchema = new mongoose.Schema(
  {
    externalId: { type: String, unique: true, sparse: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    targetLevel: {
      type: String,
      enum: ['County Assembly / Executive', 'National Parliament / NCIC / Ministry'],
      default: 'County Assembly / Executive',
    },
    targetCounty: { type: String, required: true, trim: true, maxlength: 64 },
    researcherOrg: { type: String, required: true, trim: true, maxlength: 160 },
    collisionFormula: { type: String, default: 'Grassroots Voices + Anonymized Nerve Trends = Policy Reform' },
    traceableChains: [
      {
        chainId: String,
        grassrootsVoice: String,
        nerveCentreTrend: String,
        policyReform: String,
      },
    ],
    markdownDocument: { type: String, required: true },
    status: {
      type: String,
      enum: ['draft', 'under_review', 'published'],
      default: 'draft',
    },
    authorId: { type: String, required: true, index: true },
  },
  { timestamps: true }
);

policyBriefSchema.methods.toClientJSON = function toClientJSON() {
  return {
    id: this.externalId || this._id.toString(),
    title: this.title,
    targetLevel: this.targetLevel,
    targetCounty: this.targetCounty,
    researcherOrg: this.researcherOrg,
    collisionFormula: this.collisionFormula,
    traceableChains: this.traceableChains || [],
    markdownDocument: this.markdownDocument,
    status: this.status,
    authorId: this.authorId,
    generatedAt: this.createdAt?.toISOString?.() || new Date().toISOString(),
  };
};

export default mongoose.model('PolicyBrief', policyBriefSchema);
