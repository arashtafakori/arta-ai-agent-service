const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const ActionSchema = new mongoose.Schema({
  _id: { type: String, default: () => nanoid() },
  actionCategoryId: { type: String, required: true },
  builtIn: { type: Boolean, default: false },
  name: { type: String, required: true },
  description: { type: String },
  setup: { type: String }, // JSON string: { elements: [...], layouts: {...} }
}, {
  timestamps: true,
  toJSON: {
    transform: (doc, ret) => {
      ret.id = ret._id;
      delete ret._id;
      delete ret.__v;
      delete ret.objects;
      delete ret.layouts;
      if (!ret.setup && (doc.objects != null || doc.layouts != null)) {
        const elements = doc.objects ? (typeof doc.objects === 'string' ? JSON.parse(doc.objects) : doc.objects) : [];
        const layouts = doc.layouts ? (typeof doc.layouts === 'string' ? JSON.parse(doc.layouts) : doc.layouts) : {};
        ret.setup = JSON.stringify({ elements, layouts });
      }
      return ret;
    }
  }
});

module.exports = mongoose.model('Action', ActionSchema);
