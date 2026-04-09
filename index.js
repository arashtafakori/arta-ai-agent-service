require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const cors = require('cors');
const morgan = require('morgan');
const { responseWrapper } = require('./src/middleware/response');
const errorHandler = require('./src/middleware/errorHandler');
const { authMiddleware } = require('./src/middleware/auth');
const seederService = require('./src/services/seederService');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));
app.use(responseWrapper);

// Static files (icons, etc.) - before auth so icons are publicly accessible
app.use(express.static(path.join(__dirname, 'public')));

// Public routes (no auth)
app.get('/health', (req, res) => {
  res.success({ status: 'UP' });
});

// Provider types with icon paths - public metadata, no auth required
app.get('/api/v1/ai-providers/provider-types', (req, res) => {
  try {
    const jsonPath = path.join(__dirname, 'public/assets/ai-provider-services.json');
    const data = fs.readFileSync(jsonPath, 'utf8');
    res.json(JSON.parse(data));
  } catch (err) {
    res.status(500).json({ error: 'Failed to load provider types', message: err.message });
  }
});

// MongoDB Connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/arta';
mongoose.connect(MONGODB_URI)
  .then(async () => {
    console.log('Connected to MongoDB');
    // Auto-seed on startup
    try {
      await seederService.seed();
      console.log('Auto-seeding completed');
    } catch (err) {
      console.error('Auto-seeding failed:', err.message);
    }
  })
  .catch(err => console.error('MongoDB connection error:', err));

// Protected routes (require JWT from arta-identity-service)
app.use(authMiddleware);

// Routes
app.use('/chat', require('./src/routes/compatibilityRoutes.js'));
app.use('/api/Chat', require('./src/routes/chatRoutes.js'));
app.use('/api/chat', require('./src/routes/chatRoutes.js')); // lowercase alias for frontend compatibility
app.use('/api/Chat/logs', require('./src/routes/chatMessageLogRoutes.js'));
app.use('/api/v1/chat-sessions', require('./src/routes/chatSessionRoutes.js'));
app.use('/api/v1/chat-options', require('./src/routes/chatOptionRoutes.js'));
app.use('/api/v1/chat-conversations', require('./src/routes/chatConversationRoutes.js'));
app.use('/api/v1/constraints', require('./src/routes/constraintsRoutes.js'));
app.use('/api/v1/ai-providers', require('./src/routes/aiProviderRoutes.js'));
app.use('/api/v1/action-tags', require('./src/routes/actionTagRoutes.js'));
app.use('/api/Action', require('./src/routes/actionRoutes.js'));
app.use('/api/actions', require('./src/routes/actionRoutes.js')); // frontend compatibility
app.use('/api/ActionActivities', require('./src/routes/actionActivitiesRoutes.js'));
app.use('/api/Seeding', require('./src/routes/seedingRoutes.js'));
app.use('/api/actions/:actionId/api-services', require('./src/routes/apiServiceRoutes.js'));
app.use('/api/actions/:actionId/api-services/:apiServiceId/api-endpoints', require('./src/routes/apiEndpointRoutes.js'));

// Error Handling
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
