import mongoose from 'mongoose';

const workspaceMessageSchema = new mongoose.Schema(
  {
    externalId: { type: String, unique: true, sparse: true, trim: true },
    clientMessageId: { type: String, unique: true, sparse: true, trim: true },
    workspaceId: { type: String, required: true, trim: true, index: true, maxlength: 100 },
    senderName: { type: String, required: true, trim: true, maxlength: 100 },
    senderOrg: { type: String, required: true, trim: true, maxlength: 140 },
    senderSector: {
      type: String,
      enum: ['cbo', 'local_ngo', 'interfaith', 'cso_network', 'policy_research'],
      default: 'cbo',
    },
    channelTag: {
      type: String,
      enum: ['deescalation_step', 'situation_update', 'logistics', 'accord_draft'],
      default: 'deescalation_step',
    },
    body: { type: String, required: true, trim: true, maxlength: 800 },
    promotedToTaskId: { type: String, trim: true },
    authorId: { type: String, default: 'coalition_member', trim: true },
  },
  { timestamps: true }
);

workspaceMessageSchema.index({ workspaceId: 1, createdAt: 1 });

workspaceMessageSchema.methods.toClientJSON = function toClientJSON() {
  return {
    id: this.externalId || this._id.toString(),
    clientMessageId: this.clientMessageId || undefined,
    workspaceId: this.workspaceId,
    senderName: this.senderName,
    senderOrg: this.senderOrg,
    senderSector: this.senderSector,
    channelTag: this.channelTag,
    body: this.body,
    promotedToTaskId: this.promotedToTaskId || undefined,
    createdAt: this.createdAt?.toISOString?.() || new Date().toISOString(),
  };
};

export default mongoose.model('WorkspaceMessage', workspaceMessageSchema);
