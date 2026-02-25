const GenericController = require('./GenericController');
const ApiService = require('../models/ApiService');

class ApiServiceController extends GenericController {
  constructor() {
    super(ApiService);
  }

  async getByAction(req, res) {
    const { actionId } = req.params;
    try {
      const services = await ApiService.find({ actionId });
      res.success(services);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }
}

module.exports = new ApiServiceController();
