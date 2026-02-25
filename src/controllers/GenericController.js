class GenericController {
  constructor(model) {
    this.model = model;
  }

  async getAll(req, res) {
    try {
      const items = await this.model.find();
      res.success(items);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async getById(req, res) {
    try {
      const item = await this.model.findById(req.params.id);
      if (!item) return res.error('NotFound', 'Item not found', 404);
      res.success(item);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async create(req, res) {
    try {
      const item = await this.model.create(req.body);
      res.success(item);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async update(req, res) {
    try {
      const item = await this.model.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
      if (!item) return res.error('NotFound', 'Item not found', 404);
      res.success(item);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }

  async delete(req, res) {
    try {
      const item = await this.model.findByIdAndDelete(req.params.id);
      if (!item) return res.error('NotFound', 'Item not found', 404);
      res.success({ id: req.params.id });
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }
}

module.exports = GenericController;
