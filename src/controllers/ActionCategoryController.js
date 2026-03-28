const GenericController = require('./GenericController');
const ActionCategory = require('../models/ActionCategory');
const Action = require('../models/Action');
const ActionActivity = require('../models/ActionActivity');
const { normalizeActionSetupParameterDataTypes } = require('../utils/normalizeActionSetupParameterDataTypes');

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
    const { name, builtIn, setup, nodes, objects, layouts } = req.body;
    try {
      const parsed = setup ? (typeof setup === 'string' ? JSON.parse(setup) : setup) : {};
      const elements = parsed.elements ?? (nodes ? (typeof nodes === 'string' ? JSON.parse(nodes) : nodes) : null) ?? (objects ? (typeof objects === 'string' ? JSON.parse(objects) : objects) : null) ?? [];
      const layoutData = parsed.layouts ?? layouts ?? {};
      const setupStr = JSON.stringify(
        normalizeActionSetupParameterDataTypes({ elements, layouts: layoutData })
      );
      const action = await Action.create({
        actionCategoryId,
        name,
        builtIn,
        setup: setupStr
      });
      res.success(action);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async updateAction(req, res) {
    const { actionId } = req.params;
    const { name, builtIn, setup, nodes, objects, layouts } = req.body;
    try {
      const parsed = setup ? (typeof setup === 'string' ? JSON.parse(setup) : setup) : {};
      const elements = parsed.elements ?? (nodes ? (typeof nodes === 'string' ? JSON.parse(nodes) : nodes) : null) ?? (objects ? (typeof objects === 'string' ? JSON.parse(objects) : objects) : null);
      const layoutData = parsed.layouts ?? layouts;
      const updateData = { name, builtIn };
      const existing = await Action.findById(actionId);
      const current = existing?.setup ? JSON.parse(existing.setup) : (existing?.objects != null || existing?.layouts != null ? { elements: existing.objects ? (typeof existing.objects === 'string' ? JSON.parse(existing.objects) : existing.objects) : [], layouts: existing.layouts ? (typeof existing.layouts === 'string' ? JSON.parse(existing.layouts) : existing.layouts) : {} } : { elements: [], layouts: {} });
      if (elements !== undefined || layoutData !== undefined) {
        updateData.setup = JSON.stringify(normalizeActionSetupParameterDataTypes({
          elements: elements ?? current.elements ?? [],
          layouts: layoutData ?? current.layouts ?? {}
        }));
      }
      const action = await Action.findByIdAndUpdate(actionId, updateData, { returnDocument: 'after' });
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
