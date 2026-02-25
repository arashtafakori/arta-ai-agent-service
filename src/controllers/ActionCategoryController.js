const GenericController = require('./GenericController');
const ActionCategory = require('../models/ActionCategory');
const Action = require('../models/Action');
const ActionActivity = require('../models/ActionActivity');

class ActionCategoryController extends GenericController {
  constructor() {
    super(ActionCategory);
  }

  // Nested Actions
  async listActions(req, res) {
    const { actionCategoryId } = req.params;
    try {
      const actions = await Action.find({ actionCategoryId });
      res.success(actions);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async createAction(req, res) {
    const { actionCategoryId } = req.params;
    const { name, builtIn, nodes, objects, layouts } = req.body;
    try {
      const action = await Action.create({
        actionCategoryId,
        name,
        builtIn,
        objects: nodes || objects,
        layouts
      });
      res.success(action);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async updateAction(req, res) {
    const { actionId } = req.params;
    const { name, builtIn, nodes, objects, layouts } = req.body;
    try {
      const action = await Action.findByIdAndUpdate(actionId, {
        name,
        builtIn,
        objects: nodes || objects,
        layouts
      }, { returnDocument: 'after' });
      if (!action) return res.error('NotFound', 'Action not found', 404);
      res.success(action);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async deleteAction(req, res) {
    const { actionId } = req.params;
    try {
      const action = await Action.findByIdAndDelete(actionId);
      if (!action) return res.error('NotFound', 'Action not found', 404);
      res.success({ id: actionId });
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  // Activities
  async listActivities(req, res) {
    const { actionCategoryId } = req.params;
    try {
      const activities = await ActionActivity.find({ actionCategoryId });
      res.success(activities);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async createActivity(req, res) {
    const { actionCategoryId } = req.params;
    const { targetCycleCount, setup } = req.body;
    const userId = req.user?.id || 'default-user';
    try {
      const activity = await ActionActivity.create({
        actionCategoryId,
        targetCycleCount,
        setup,
        userId,
        actionId: 'temporary' // This should be linked to an action if possible
      });
      res.success(activity);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }
}

module.exports = new ActionCategoryController();
