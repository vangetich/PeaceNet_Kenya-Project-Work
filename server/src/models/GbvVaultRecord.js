import mongoose from 'mongoose';

/**
 * Trauma-informed encrypted GBV Vault storage.
 * The server stores ONLY client-side AES-GCM 256 ciphertext and IV; plaintext never leaves the browser.
 * Access is strictly restricted to the owning authenticated user.
 */
const gbvVaultRecordSchema = new mongoose.Schema(
  {
    externalId: { type: String, unique: true, sparse: true, trim: true },
    county: { type: String, required: true, trim: true, maxlength: 64 },
    incidentType: {
      type: String,
      enum: [
        'conflict_related_gbv',
        'safe_route_harassment',
        'domestic_threat',
        'pwd_access_barrier',
        'civic_intimidation',
      ],
      required: true,
    },
    anonymous: { type: Boolean, default: true },
    cryptoMode: {
      type: String,
      enum: ['aes_gcm_256', 'encoded_fallback'],
      default: 'aes_gcm_256',
    },
    ivBase64: { type: String, required: true, maxlength: 128 },
    ciphertextBase64: { type: String, required: true, maxlength: 8000 },
    authorId: { type: String, required: true, index: true },
  },
  { timestamps: true }
);

gbvVaultRecordSchema.methods.toClientJSON = function toClientJSON() {
  return {
    id: this.externalId || this._id.toString(),
    createdAt: this.createdAt?.toISOString?.() || new Date().toISOString(),
    county: this.county,
    incidentType: this.incidentType,
    anonymous: this.anonymous,
    cryptoMode: this.cryptoMode,
    ivBase64: this.ivBase64,
    ciphertextBase64: this.ciphertextBase64,
  };
};

export default mongoose.model('GbvVaultRecord', gbvVaultRecordSchema);
