const GenericController = require('./GenericController');
const ActionActivity = require('../models/ActionActivity');

class ActionActivitiesController extends GenericController {
  constructor() {
    super(ActionActivity);
  }

  async updateSetup(req, res) {
    const { id } = req.params;
    const { setup, cachedPreferences } = req.body;
    try {
      const activity = await ActionActivity.findByIdAndUpdate(id, {
        setup,
        cachedPreferences
      }, { returnDocument: 'after' });
      if (!activity) return res.error('NotFound', 'Activity not found', 404);
      res.success(activity);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async run(req, res) {
    const { id } = req.params;
    try {
      const activity = await ActionActivity.findByIdAndUpdate(id, { status: 'Running' }, { returnDocument: 'after' });
      res.success({ message: 'Activity started', activity });
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async stop(req, res) {
    const { id } = req.params;
    try {
      const activity = await ActionActivity.findByIdAndUpdate(id, { status: 'Stopped' }, { returnDocument: 'after' });
      res.success({ message: 'Activity stopped', activity });
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async pause(req, res) {
    const { id } = req.params;
    try {
      const activity = await ActionActivity.findByIdAndUpdate(id, { status: 'Paused' }, { returnDocument: 'after' });
      res.success({ message: 'Activity paused', activity });
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async resume(req, res) {
    const { id } = req.params;
    try {
      const activity = await ActionActivity.findByIdAndUpdate(id, { status: 'Running' }, { returnDocument: 'after' });
      res.success({ message: 'Activity resumed', activity });
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }
}

module.exports = new ActionActivitiesController();
