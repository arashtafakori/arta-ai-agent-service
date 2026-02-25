const GenericController = require('./GenericController');
const ChatOption = require('../models/ChatOption');

class ChatOptionController extends GenericController {
  constructor() {
    super(ChatOption);
  }

  async getByProfile(req, res) {
    const profile = req.headers['ai_agent_profile'] || 'default';
    try {
      const options = await ChatOption.find({ 
        $or: [{ profile }, { builtIn: true }] 
      });
      res.success(options);
    } catch (error) {
      res.error('DatabaseError', error.message, 500);
    }
  }
}

module.exports = new ChatOptionController();
