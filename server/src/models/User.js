import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { resolveEffectiveBackendAccess } from '../config/backendRoles.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 160,
    },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['field_monitor', 'cso_partner', 'policy_researcher', 'public_visitor', 'admin'],
      default: 'public_visitor',
    },
    county: { type: String, trim: true, default: 'Nairobi', maxlength: 64 },
    organizationId: { type: String, trim: true, default: '', maxlength: 128 },
    languagePref: { type: String, enum: ['en', 'sw'], default: 'en' },
    visibility: { type: String, enum: ['public', 'network'], default: 'public' },
    emailVerified: { type: Boolean, default: true },
    accessibilityPrefs: {
      highContrast: { type: Boolean, default: false },
      lowBandwidth: { type: Boolean, default: false },
    },
    backendAccess: {
      tier: {
        type: String,
        enum: ['none', 'limited', 'temporary', 'full'],
        default: undefined,
      },
      scopes: [{ type: String, trim: true, maxlength: 40 }],
      expiresAt: { type: Date, default: null },
      assignedScopeNote: { type: String, trim: true, maxlength: 200, default: '' },
      grantedBy: { type: String, trim: true, maxlength: 160, default: '' },
    },
    tokenVersion: { type: Number, default: 1, min: 1 },
    sessionState: {
      sessionStartedAt: { type: Date, default: null },
      lastActivityAt: { type: Date, default: null },
      lastRevokedAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

userSchema.methods.comparePassword = function comparePassword(plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

userSchema.statics.hashPassword = function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, 12);
};

userSchema.methods.bumpTokenVersion = function bumpTokenVersion(now = new Date()) {
  this.tokenVersion = (Number.isInteger(this.tokenVersion) ? this.tokenVersion : 1) + 1;
  this.sessionState = {
    ...(this.sessionState?.toObject?.() ?? this.sessionState ?? {}),
    lastRevokedAt: now,
  };
  return this.tokenVersion;
};

userSchema.methods.toClientJSON = function toClientJSON() {
  return {
    uid: this._id.toString(),
    id: this._id.toString(),
    displayName: this.name,
    name: this.name,
    email: this.email,
    emailVerified: this.emailVerified,
    role: this.role,
    county: this.county,
    organizationId: this.organizationId || undefined,
    languagePref: this.languagePref,
    visibility: this.visibility,
    accessibilityPrefs: this.accessibilityPrefs,
    backendAccess: resolveEffectiveBackendAccess(this),
    createdAt: this.createdAt?.toISOString?.() || new Date().toISOString(),
    updatedAt: this.updatedAt?.toISOString?.() || new Date().toISOString(),
  };
};

export default mongoose.model('User', userSchema);
