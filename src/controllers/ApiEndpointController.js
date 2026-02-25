const GenericController = require('./GenericController');
const ApiEndpoint = require('../models/ApiEndpoint');

class ApiEndpointController extends GenericController {
  constructor() {
    super(ApiEndpoint);
  }

  async getByService(req, res) {
    const { apiServiceId } = req.params;
    try {
      const endpoints = await ApiEndpoint.find({ apiServiceId });
      res.success(endpoints);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }
}

module.exports = new ApiEndpointController();
