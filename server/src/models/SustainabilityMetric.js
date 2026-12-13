import mongoose from 'mongoose';

const sustainabilityMetricSchema = new mongoose.Schema(
  {
    externalId: { type: String, unique: true, sparse: true, trim: true },
    county: { type: String, required: true, trim: true, index: true, maxlength: 64 },
    period: { type: String, required: true, trim: true, maxlength: 32 },
    indicator: { type: String, required: true, trim: true, maxlength: 160 },
    category: {
      type: String,
      enum: ['cohesion', 'livelihood', 'climate_peace', 'inclusion'],
      required: true,
    },
    value: { type: Number, required: true },
    baseline: { type: Number, required: true },
    target: { type: Number, required: true },
    unit: { type: String, required: true, trim: true, maxlength: 40 },
    authorId: { type: String, default: 'seed_peacenet', trim: true },
    visibility: { type: String, enum: ['public'], default: 'public' },
  },
  { timestamps: true }
);

sustainabilityMetricSchema.methods.toClientJSON = function toClientJSON() {
  return {
    id: this.externalId || this._id.toString(),
    county: this.county,
    period: this.period,
    indicator: this.indicator,
    category: this.category,
    value: this.value,
    baseline: this.baseline,
    target: this.target,
    unit: this.unit,
    authorId: this.authorId,
    visibility: this.visibility,
    createdAt: this.createdAt?.toISOString?.() || new Date().toISOString(),
  };
};

export default mongoose.model('SustainabilityMetric', sustainabilityMetricSchema);
