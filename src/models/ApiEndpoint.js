const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const ApiEndpointSchema = new mongoose.Schema({
  _id: { type: String, default: () => nanoid() },
  apiServiceId: { type: String, required: true },
  name: { type: String, required: true },
  description: { type: String },
  type: { type: String, required: true },
  definition: { type: String }, // JSON string or text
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

module.exports = mongoose.model('ApiEndpoint', ApiEndpointSchema);
