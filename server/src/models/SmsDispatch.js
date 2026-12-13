import mongoose from 'mongoose';

const smsReceiptSchema = new mongoose.Schema(
  {
    recipientMasked: { type: String, required: true },
    status: {
      type: String,
      enum: ['Delivered', 'Sent', 'Buffered', 'Queued_Offline', 'Failed'],
      default: 'Sent',
    },
    statusCode: { type: Number, default: 101 },
    costKes: { type: String, default: 'KES 0.80' },
    messageId: { type: String, required: true },
    deliveredAt: { type: String, required: true },
  },
  { _id: false }
);

const smsDispatchSchema = new mongoose.Schema(
  {
    externalId: { type: String, unique: true, sparse: true, trim: true },
    county: { type: String, required: true, trim: true, index: true },
    constituency: { type: String, required: true, trim: true },
    urgency: {
      type: String,
      enum: ['observe', 'elevated', 'urgent'],
      default: 'elevated',
    },
    taskforceLabel: { type: String, required: true, trim: true, maxlength: 160 },
    messageBody: { type: String, required: true, trim: true, maxlength: 480 },
    piiStripped: { type: Boolean, default: true },
    senderRole: {
      type: String,
      enum: ['field_monitor', 'cso_partner', 'policy_researcher', 'public_visitor', 'admin'],
      required: true,
    },
    senderAlias: { type: String, required: true, trim: true },
    channel: {
      type: String,
      enum: ['africastalking_live', 'africastalking_sandbox', 'offline_pwa_outbox'],
      default: 'africastalking_sandbox',
    },
    segmentCount: { type: Number, default: 1, min: 1 },
    estimatedCostKes: { type: Number, default: 0 },
    recipientCount: { type: Number, required: true, min: 1, max: 50 },
    receipts: [smsReceiptSchema],
    authorId: { type: String, required: true, index: true },
    dispatchedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

smsDispatchSchema.index({ dispatchedAt: -1 });

smsDispatchSchema.methods.toClientJSON = function toClientJSON() {
  return {
    id: this.externalId || this._id.toString(),
    county: this.county,
    constituency: this.constituency,
    urgency: this.urgency,
    taskforceLabel: this.taskforceLabel,
    messageBody: this.messageBody,
    piiStripped: this.piiStripped,
    senderRole: this.senderRole,
    senderAlias: this.senderAlias,
    channel: this.channel,
    segmentCount: this.segmentCount,
    estimatedCostKes: this.estimatedCostKes,
    recipientCount: this.recipientCount,
    receipts: this.receipts || [],
    dispatchedAt: this.dispatchedAt?.toISOString?.() || new Date().toISOString(),
    updatedAt: this.updatedAt?.toISOString?.() || new Date().toISOString(),
    syncState: 'synced',
  };
};

export default mongoose.model('SmsDispatch', smsDispatchSchema);
