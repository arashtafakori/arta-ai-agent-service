const GenericController = require('./GenericController');
const ApiService = require('../models/ApiService');
const Action = require('../models/Action');

class ApiServiceController extends GenericController {
  constructor() {
    super(ApiService);
  }

  async getByAction(req, res) {
    const { actionId } = req.params;
    try {
      const services = await ApiService.find({ actionId });

      const builtInAction = await Action.findOne({ name: 'Built-in Services' });

      if (builtInAction && builtInAction._id.toString() !== actionId) {
        const builtInServices = await ApiService.find({ actionId: builtInAction._id });
        const seen = new Set(services.map((s) => s._id.toString()));
        for (const s of builtInServices) {
          if (!seen.has(s._id.toString())) {
            services.push(s);
            seen.add(s._id.toString());
          }
        }
      }

      res.success(services);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }
}

module.exports = new ApiServiceController();
