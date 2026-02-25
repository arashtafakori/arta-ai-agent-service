const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const ApiServiceSchema = new mongoose.Schema({
  _id: { type: String, default: () => nanoid() },
  actionId: { type: String, required: true },
  name: { type: String, required: true },
  description: { type: String },
  baseUrl: { type: String, required: true },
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

module.exports = mongoose.model('ApiService', ApiServiceSchema);
