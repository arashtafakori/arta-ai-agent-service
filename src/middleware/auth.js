/**
 * JWT authentication middleware for arta-identity-service integration.
 * Validates Bearer tokens using the shared signing key and populates req.user.
 */
const jwt = require('jsonwebtoken');

const identityAuthority = process.env.IDENTITY_AUTHORITY || 'http://arta-identity:10090';
const identityAudiences = (process.env.IDENTITY_AUDIENCES || process.env.IDENTITY_AUDIENCE || 'arta-ai-agent-service,arta-baas')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const signingKey = process.env.IDENTITY_SIGNING_KEY;
const disableAuth = ['1', 'true'].includes((process.env.DISABLE_AUTH || '').toLowerCase());

function extractUserId(decoded) {
  return decoded.sub ?? decoded.user_id ?? decoded['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'] ?? null;
}

/**
 * JWT auth middleware. When auth is enabled, requires valid Bearer token.
 * Sets req.user = { id } or allows unauthenticated when DISABLE_AUTH.
 */
function authMiddleware(req, res, next) {
  if (disableAuth) {
    req.user = { id: 'default-user' };
    return next();
  }

  if (!signingKey || signingKey === '_' || signingKey === '') {
    req.user = { id: 'default-user' };
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Missing or invalid Authorization header' });
  }

  const token = authHeader.slice(7);
  try {
    const decoded = jwt.verify(token, signingKey, {
      algorithms: ['HS256'],
      issuer: identityAuthority,
      audience: identityAudiences,
    });
    const userId = extractUserId(decoded);
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized', message: 'Token missing user identifier' });
    }
    req.user = { id: userId };
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Unauthorized', message: 'Token expired' });
    }
    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Unauthorized', message: 'Invalid token' });
    }
    return res.status(401).json({ error: 'Unauthorized', message: err.message });
  }
}

module.exports = { authMiddleware };
