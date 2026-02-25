const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const ActionSchema = new mongoose.Schema({
  _id: { type: String, default: () => nanoid() },
  actionCategoryId: { type: String, required: true },
  builtIn: { type: Boolean, default: false },
  name: { type: String, required: true },
  description: { type: String },
  objects: { type: String }, // JSON string
  layouts: { type: String }, // JSON string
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

module.exports = mongoose.model('Action', ActionSchema);
