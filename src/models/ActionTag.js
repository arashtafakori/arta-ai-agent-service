const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const ActionTagSchema = new mongoose.Schema({
  _id: { type: String, default: () => nanoid() },
  name: { type: String, required: true, unique: true },
  builtIn: { type: Boolean, default: false },
  profile: { type: String },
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

module.exports = mongoose.model('ActionTag', ActionTagSchema);
