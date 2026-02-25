const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const ActionActivitySchema = new mongoose.Schema({
  _id: { type: String, default: () => nanoid() },
  actionId: { type: String, required: true },
  actionCategoryId: { type: String, required: true },
  userId: { type: String, required: true },
  status: { type: String, enum: ['Pending', 'Running', 'Paused', 'Stopped', 'Completed', 'Failed'], default: 'Pending' },
  setup: { type: String }, // JSON string
  cachedPreferences: { type: String }, // JSON string
  targetCycleCount: { type: Number, default: 1 },
  currentCycleCount: { type: Number, default: 0 },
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

module.exports = mongoose.model('ActionActivity', ActionActivitySchema);
