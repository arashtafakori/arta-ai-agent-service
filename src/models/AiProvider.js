const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const AiProviderSchema = new mongoose.Schema({
  _id: { type: String, default: () => nanoid() },
  provider: { type: String, required: true }, // e.g., 'gemini', 'deepseek'
  name: { type: String, required: true },
  configuration: { type: String }, // JSON string
  isEnabled: { type: Boolean, default: true },
  order: { type: Number, default: 0 },
}, {
  timestamps: true,
  toJSON: {
    transform: (doc, ret) => {
      ret.id = ret._id;
      delete ret._id;
      delete ret.__v;
      return ret;
    }
  }
});

module.exports = mongoose.model('AiProvider', AiProviderSchema);
