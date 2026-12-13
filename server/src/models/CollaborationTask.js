import mongoose from 'mongoose';

const checklistItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true, trim: true },
    done: { type: Boolean, default: false },
  },
  { _id: false }
);

const collaborationTaskSchema = new mongoose.Schema(
  {
    externalId: { type: String, unique: true, sparse: true, trim: true },
    collisionLinkId: { type: String, trim: true },
    sourceReportId: { type: String, required: true, trim: true, index: true },
    county: { type: String, required: true, trim: true, index: true, maxlength: 64 },
    region: { type: String, required: true, trim: true, maxlength: 64 },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    titleSw: { type: String, trim: true, default: '' },
    description: { type: String, required: true, trim: true, maxlength: 800 },
    moduleBridge: {
      type: String,
      enum: [
        'cso_rapid_dispatch',
        'coalition_project_bridge',
        'inclusive_forum_dialogue',
        'peace_map_verification',
      ],
      required: true,
    },
    assignedOrgId: { type: String, required: true, trim: true },
    assignedOrgName: { type: String, required: true, trim: true },
    linkedProjectId: { type: String, trim: true },
    linkedProjectTitle: { type: String, trim: true },
    priority: {
      type: String,
      enum: ['observe', 'elevated', 'urgent'],
      default: 'elevated',
    },
    dueWindowHours: { type: Number, default: 24, min: 1, max: 720 },
    synergyScore: { type: Number, default: 80, min: 0, max: 100 },
    status: {
      type: String,
      enum: ['proposed', 'assigned', 'in_progress', 'completed'],
      default: 'proposed',
    },
    checklist: [checklistItemSchema],
    generatedBy: {
      type: String,
      enum: ['backend_api', 'offline_engine'],
      default: 'backend_api',
    },
    authorId: { type: String, default: 'seed_peacenet', trim: true },
    visibility: { type: String, enum: ['public'], default: 'public' },
  },
  { timestamps: true }
);

collaborationTaskSchema.methods.toClientJSON = function toClientJSON() {
  return {
    id: this.externalId || this._id.toString(),
    collisionLinkId: this.collisionLinkId || undefined,
    sourceReportId: this.sourceReportId,
    county: this.county,
    region: this.region,
    title: this.title,
    titleSw: this.titleSw || this.title,
    description: this.description,
    moduleBridge: this.moduleBridge,
    assignedOrgId: this.assignedOrgId,
    assignedOrgName: this.assignedOrgName,
    linkedProjectId: this.linkedProjectId || undefined,
    linkedProjectTitle: this.linkedProjectTitle || undefined,
    priority: this.priority,
    dueWindowHours: this.dueWindowHours,
    synergyScore: this.synergyScore,
    status: this.status,
    checklist: this.checklist || [],
    generatedBy: this.generatedBy,
    authorId: this.authorId,
    visibility: this.visibility,
    syncState: 'synced',
    createdAt: this.createdAt?.toISOString?.() || new Date().toISOString(),
    updatedAt: this.updatedAt?.toISOString?.() || new Date().toISOString(),
  };
};

export default mongoose.model('CollaborationTask', collaborationTaskSchema);
