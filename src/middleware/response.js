/**
 * Formats the API response into a standard structure.
 */
const formatResponse = (success, data = null, error = null, meta = {}) => {
  return {
    success,
    data,
    error,
    meta: {
      timestamp: new Date().toISOString(),
      requestId: meta.requestId || 'req-' + Math.random().toString(36).substr(2, 9),
      ...meta
    }
  };
};

/**
 * Middleware to attach success and error methods to the response object.
 */
const responseWrapper = (req, res, next) => {
  res.success = (data, meta = {}) => {
    res.status(200).json(formatResponse(true, data, null, meta));
  };

  res.error = (code, message, status = 400, field = null, details = null) => {
    res.status(status).json(formatResponse(false, null, {
      code,
      message,
      field,
      details
    }));
  };

  next();
};

module.exports = {
  formatResponse,
  responseWrapper
};
