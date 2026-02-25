const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const ActionCategorySchema = new mongoose.Schema({
  _id: { type: String, default: () => nanoid() },
  name: { type: String, required: true },
  description: { type: String },
  builtIn: { type: Boolean, default: false },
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

module.exports = mongoose.model('ActionCategory', ActionCategorySchema);
