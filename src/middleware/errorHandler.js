const { formatResponse } = require('./response');

/**
 * Global error handling middleware.
 */
const errorHandler = (err, req, res, next) => {
  console.error(err);

  const status = err.status || 500;
  const code = err.code || 'InternalServerError';
  const message = err.message || 'An unexpected error occurred';
  const field = err.field || null;
  const details = process.env.NODE_ENV === 'development' ? err.stack : (err.details || null);

  res.status(status).json(formatResponse(false, null, {
    code,
    message,
    field,
    details
  }));
};

module.exports = errorHandler;
