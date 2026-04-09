const GenericController = require('./GenericController');
const Action = require('../models/Action');
const ActionActivity = require('../models/ActionActivity');
const { normalizeActionSetupParameterDataTypes } = require('../utils/normalizeActionSetupParameterDataTypes');

class ActionController extends GenericController {
  constructor() {
    super(Action);
  }

  // Actions
  async listActions(req, res) {
    try {
      const actions = await Action.find();
      res.success(actions);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async createAction(req, res) {
    const { name, builtIn, setup, nodes, objects, layouts } = req.body;
    const profile = req.headers['profile'] || req.headers['Profile'];
    try {
      const parsed = setup ? (typeof setup === 'string' ? JSON.parse(setup) : setup) : {};
      const elements = parsed.elements ?? (nodes ? (typeof nodes === 'string' ? JSON.parse(nodes) : nodes) : null) ?? (objects ? (typeof objects === 'string' ? JSON.parse(objects) : objects) : null) ?? [];
      const layoutData = parsed.layouts ?? layouts ?? {};
      const setupStr = JSON.stringify(
        normalizeActionSetupParameterDataTypes({ elements, layouts: layoutData })
      );
      const action = await Action.create({
        name,
        builtIn,
        setup: setupStr,
        profile
      });
      res.success(action);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async updateAction(req, res) {
    const { id } = req.params;
    const { name, builtIn, setup, nodes, objects, layouts } = req.body;
    const profile = req.headers['profile'] || req.headers['Profile'];
    try {
      const parsed = setup ? (typeof setup === 'string' ? JSON.parse(setup) : setup) : {};
      const elements = parsed.elements ?? (nodes ? (typeof nodes === 'string' ? JSON.parse(nodes) : nodes) : null) ?? (objects ? (typeof objects === 'string' ? JSON.parse(objects) : objects) : null);
      const layoutData = parsed.layouts ?? layouts;
      const updateData = { name, builtIn };
      if (profile) updateData.profile = profile;
      
      const existing = await Action.findById(id);
      const current = existing?.setup ? JSON.parse(existing.setup) : (existing?.objects != null || existing?.layouts != null ? { elements: existing.objects ? (typeof existing.objects === 'string' ? JSON.parse(existing.objects) : existing.objects) : [], layouts: existing.layouts ? (typeof existing.layouts === 'string' ? JSON.parse(existing.layouts) : existing.layouts) : {} } : { elements: [], layouts: {} });
      if (elements !== undefined || layoutData !== undefined) {
        updateData.setup = JSON.stringify(normalizeActionSetupParameterDataTypes({
          elements: elements ?? current.elements ?? [],
          layouts: layoutData ?? current.layouts ?? {}
        }));
      }
      const action = await Action.findByIdAndUpdate(id, updateData, { returnDocument: 'after' });
      if (!action) return res.error('NotFound', 'Action not found', 404);
      res.success(action);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async deleteAction(req, res) {
    const { id } = req.params;
    try {
      const action = await Action.findByIdAndDelete(id);
      if (!action) return res.error('NotFound', 'Action not found', 404);
      res.success({ id: id });
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  // Activities
  async listActivities(req, res) {
    try {
      const activities = await ActionActivity.find();
      res.success(activities);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async createActivity(req, res) {
    const { targetCycleCount, setup, actionId } = req.body;
    const userId = req.user?.id || 'default-user';
    try {
      const activity = await ActionActivity.create({
        actionId: actionId || 'temporary',
        targetCycleCount,
        setup,
        userId
      });
      res.success(activity);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }
}

module.exports = new ActionController();
