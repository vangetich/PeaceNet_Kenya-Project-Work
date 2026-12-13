import mongoose from 'mongoose';

const collisionLinkSchema = new mongoose.Schema(
  {
    externalId: { type: String, unique: true, sparse: true, trim: true },
    sourceType: {
      type: String,
      enum: ['field_report', 'peace_map_event', 'coalition_project', 'inclusive_forum'],
      required: true,
    },
    sourceId: { type: String, required: true, trim: true },
    targetType: {
      type: String,
      enum: ['organization', 'coalition_project', 'inclusive_forum', 'sustainability_metric'],
      required: true,
    },
    targetId: { type: String, required: true, trim: true },
    emergentTitle: { type: String, required: true, trim: true, maxlength: 180 },
    emergentType: {
      type: String,
      enum: [
        'rapid_dialogue_taskforce',
        'community_peace_accord',
        'peace_dividend_brief',
        'shared_resource_corridor',
      ],
      required: true,
    },
    county: { type: String, required: true, trim: true, index: true, maxlength: 64 },
    synergyScore: { type: Number, required: true, min: 0, max: 100 },
    rationale: { type: String, required: true, trim: true, maxlength: 600 },
    status: {
      type: String,
      enum: ['proposed', 'activated', 'completed', 'archived'],
      default: 'activated',
    },
    createdBy: { type: String, default: 'seed_peacenet', trim: true },
    visibility: { type: String, enum: ['public'], default: 'public' },
  },
  { timestamps: true }
);

collisionLinkSchema.methods.toClientJSON = function toClientJSON() {
  return {
    id: this.externalId || this._id.toString(),
    sourceType: this.sourceType,
    sourceId: this.sourceId,
    targetType: this.targetType,
    targetId: this.targetId,
    emergentTitle: this.emergentTitle,
    emergentType: this.emergentType,
    county: this.county,
    synergyScore: this.synergyScore,
    rationale: this.rationale,
    status: this.status,
    createdBy: this.createdBy,
    visibility: this.visibility,
    createdAt: this.createdAt?.toISOString?.() || new Date().toISOString(),
    updatedAt: this.updatedAt?.toISOString?.() || new Date().toISOString(),
  };
};

export default mongoose.model('CollisionLink', collisionLinkSchema);
