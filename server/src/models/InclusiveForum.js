import mongoose from 'mongoose';

const forumVoiceSchema = new mongoose.Schema(
  {
    speakerGroup: { type: String, required: true, trim: true, maxlength: 80 },
    voiceNote: { type: String, required: true, trim: true, maxlength: 320 },
    authorId: { type: String, default: 'community_member' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const inclusiveForumSchema = new mongoose.Schema(
  {
    externalId: { type: String, unique: true, sparse: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    prompt: { type: String, required: true, trim: true, maxlength: 1000 },
    county: { type: String, required: true, trim: true, index: true, maxlength: 64 },
    language: { type: String, enum: ['en', 'sw', 'bilingual'], default: 'bilingual' },
    participantGroups: [{ type: String, trim: true }],
    consensusSummary: { type: String, default: '', trim: true, maxlength: 600 },
    status: {
      type: String,
      enum: ['open', 'synthesizing', 'accord_adopted'],
      default: 'open',
    },
    replyCount: { type: Number, default: 0, min: 0 },
    voices: [forumVoiceSchema],
    authorId: { type: String, default: 'seed_peacenet', trim: true },
    visibility: { type: String, enum: ['public'], default: 'public' },
  },
  { timestamps: true }
);

inclusiveForumSchema.methods.toClientJSON = function toClientJSON() {
  return {
    id: this.externalId || this._id.toString(),
    title: this.title,
    prompt: this.prompt,
    county: this.county,
    language: this.language,
    participantGroups: this.participantGroups || [],
    consensusSummary: this.consensusSummary,
    status: this.status,
    replyCount: this.replyCount,
    authorId: this.authorId,
    visibility: this.visibility,
    createdAt: this.createdAt?.toISOString?.() || new Date().toISOString(),
    updatedAt: this.updatedAt?.toISOString?.() || new Date().toISOString(),
  };
};

export default mongoose.model('InclusiveForum', inclusiveForumSchema);
