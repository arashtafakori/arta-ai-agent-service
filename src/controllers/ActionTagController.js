const GenericController = require('./GenericController');
const ActionTag = require('../models/ActionTag');

class ActionTagController extends GenericController {
  constructor() {
    super(ActionTag);
  }

  async list(req, res) {
    try {
      const tags = await ActionTag.find().sort({ name: 1 });
      res.success(tags);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async search(req, res) {
    const { query, limit = 20 } = req.query;
    try {
      const filter = query ? { name: { $regex: query, $options: 'i' } } : {};
      const tags = await ActionTag.find(filter).limit(parseInt(limit)).sort({ name: 1 });
      res.success(tags);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async create(req, res) {
    const { name, builtIn } = req.body;
    const profile = req.headers['profile'] || req.headers['Profile'];
    try {
      const tag = await ActionTag.create({
        name,
        builtIn: builtIn || false,
        profile
      });
      res.success(tag);
    } catch (error) {
      if (error.code === 11000) {
        return res.error('DuplicateError', 'Tag name already exists', 400);
      }
      res.error('DatabaseError', error.message, 500);
    }
  }

  async update(req, res) {
    const { id } = req.params;
    const { name, builtIn } = req.body;
    const profile = req.headers['profile'] || req.headers['Profile'];
    try {
      const updateData = { name, builtIn };
      if (profile) updateData.profile = profile;
      
      const tag = await ActionTag.findByIdAndUpdate(id, updateData, { returnDocument: 'after' });
      if (!tag) return res.error('NotFound', 'Tag not found', 404);
      res.success(tag);
    } catch (error) {
      if (error.code === 11000) {
        return res.error('DuplicateError', 'Tag name already exists', 400);
      }
      res.error('DatabaseError', error.message, 500);
    }
  }
}

module.exports = new ActionTagController();
