const fs = require('fs');
const axios = require('axios');
const ApiLog = require('../models/ApiLog');
const { resolveInRefApiDefinition } = require('../utils/inRefApiResolver');

function asObject(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value;
  }
  return {};
}

function parseJsonLoose(value, fallback = {}) {
  if (value == null) return fallback;
  if (typeof value === 'object') return value;
  if (typeof value !== 'string') return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function findNodeById(actionSetup, nodeId) {
  if (!actionSetup || !nodeId) return null;
  const rootElements = Array.isArray(actionSetup.elements)
    ? actionSetup.elements
    : (Array.isArray(actionSetup.nodes) ? actionSetup.nodes : []);

  function walk(node) {
    if (!node || typeof node !== 'object') return null;
    if (String(node.id || '') === String(nodeId)) return node;
    const children = Array.isArray(node.nodes)
      ? node.nodes
      : (Array.isArray(node.children) ? node.children : []);
    for (const child of children) {
      const found = walk(child);
      if (found) return found;
    }
    return null;
  }

  for (const root of rootElements) {
    const found = walk(root);
    if (found) return found;
  }
  return null;
}

function parseEndpointDefinition(setup) {
  const apiService = asObject(setup.apiService);
  const apiEndpoint = asObject(setup.apiEndpoint);

  const endpointDefinition = parseJsonLoose(apiEndpoint.definition, {});
  const serviceDefinition = parseJsonLoose(apiService.definition, {});

  const request = asObject(endpointDefinition.Request || serviceDefinition.Request);
  const response = asObject(endpointDefinition.Response || serviceDefinition.Response);
  const configuration = asObject(endpointDefinition.Configuration || serviceDefinition.Configuration);

  const method = String(request.Method || 'GET').toUpperCase().trim();
  const path = String(request.Path || '/').trim() || '/';
  const headers = Array.isArray(request.Headers) ? request.Headers : [];
  const queryParams = Array.isArray(request.QueryParams) ? request.QueryParams : [];
  const body = request.Body;
  const expectedStatusCode = Number(response.ExpectedStatusCode);
  const timeout = Number(configuration.Timeout);

  return {
    baseUrl: String(apiService.baseUrl || '').trim(),
    method,
    path,
    headers,
    queryParams,
    body,
    expectedStatusCode: Number.isFinite(expectedStatusCode) ? expectedStatusCode : null,
    timeout: Number.isFinite(timeout) && timeout > 0 ? timeout : 10000,
    apiService,
    apiEndpoint,
  };
}

function toHeadersObject(headers) {
  const result = {};
  for (const entry of headers) {
    if (!entry || typeof entry !== 'object') continue;
    const key = String(entry.key || '').trim();
    if (!key) continue;
    result[key] = entry.value == null ? '' : String(entry.value);
  }
  return result;
}

function toQueryObject(queryParams) {
  const result = {};
  for (const entry of queryParams) {
    if (!entry || typeof entry !== 'object') continue;
    const key = String(entry.key || '').trim();
    if (!key) continue;
    result[key] = entry.value == null ? '' : entry.value;
  }
  return result;
}

function stringifySafe(value) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function isRunningInsideContainer() {
  if (String(process.env.DOCKER_CONTAINER || '').toLowerCase() === 'true') {
    return true;
  }
  try {
    return fs.existsSync('/.dockerenv');
  } catch {
    return false;
  }
}

function resolveReachableUrl(rawUrl) {
  try {
    const parsedUrl = new URL(rawUrl);
    if (!isRunningInsideContainer()) {
      return rawUrl;
    }
    if (['localhost', '127.0.0.1', '::1'].includes(parsedUrl.hostname)) {
      parsedUrl.hostname = 'host.docker.internal';
      return parsedUrl.toString();
    }
    return rawUrl;
  } catch {
    return rawUrl;
  }
}

function buildApiErrorDetails(error) {
  const response = error?.response;
  const responseData = response?.data;
  const responseStatus = response?.status;
  const code = error?.code;

  const responseMessage = typeof responseData === 'string'
    ? responseData
    : (responseData && typeof responseData.message === 'string'
      ? responseData.message
      : null);
  const errorMessage = typeof error?.message === 'string' && error.message.trim()
    ? error.message
    : null;

  const message = responseMessage
    || errorMessage
    || (responseStatus ? `Request failed with status ${responseStatus}` : null)
    || (code ? `Request failed with code ${code}` : null)
    || 'Api request failed';

  const rawBodyResponse = response
    ? stringifySafe({
      status: response.status,
      headers: response.headers,
      data: response.data,
    })
    : null;

  return { message, rawBodyResponse };
}

class ApiRequestExecutionService {
  async run({
    actionSetup,
    hostNodeId,
    hostNodePath = null,
    chatSessionId,
    userId = null,
    messageId = null,
  }) {
    const startTime = Date.now();
    const node = findNodeById(actionSetup, hostNodeId);
    if (!node) {
      throw new Error('Api Request node not found in action setup');
    }

    const setup = asObject(
      node?.properties?.apiRequest?.configuration?.setup
    );
    const resolvedSetup = resolveInRefApiDefinition(setup, { actionSetup, hostNodeId, hostNodePath });
    const parsed = parseEndpointDefinition(asObject(resolvedSetup));
    if (!parsed.baseUrl) {
      throw new Error('Api Request baseUrl is required');
    }

    const resolved = resolveInRefApiDefinition({
      Request: {
        Path: parsed.path,
        Method: parsed.method,
        Headers: parsed.headers,
        QueryParams: parsed.queryParams,
        Body: parsed.body,
      },
      Response: {
        ExpectedStatusCode: parsed.expectedStatusCode,
      },
      Configuration: {
        Timeout: parsed.timeout,
      },
    }, { actionSetup, hostNodeId, hostNodePath });

    const requestDef = asObject(resolved.Request);
    const responseDef = asObject(resolved.Response);
    const configDef = asObject(resolved.Configuration);
    const method = String(requestDef.Method || parsed.method || 'GET').toUpperCase().trim();
    const path = String(requestDef.Path || parsed.path || '/').trim() || '/';
    const headers = toHeadersObject(Array.isArray(requestDef.Headers) ? requestDef.Headers : parsed.headers);
    const query = toQueryObject(Array.isArray(requestDef.QueryParams) ? requestDef.QueryParams : parsed.queryParams);
    const body = requestDef.Body !== undefined ? requestDef.Body : parsed.body;
    const timeout = Number(configDef.Timeout);
    const effectiveTimeout = Number.isFinite(timeout) && timeout > 0 ? timeout : parsed.timeout;
    const expectedStatusCode = Number(responseDef.ExpectedStatusCode);
    const effectiveExpectedStatusCode = Number.isFinite(expectedStatusCode)
      ? expectedStatusCode
      : parsed.expectedStatusCode;

    const endpointName = String(parsed.apiEndpoint.name || node.name || 'Api Endpoint');
    const providerName = String(parsed.apiService.name || 'Api Request');
    const modelVersion = String(parsed.apiEndpoint.type || 'REST');
    const baseUrl = parsed.baseUrl.replace(/\/+$/, '');
    const endpointPath = path.startsWith('/') ? path : `/${path}`;
    const rawUrl = `${baseUrl}${endpointPath}`;
    const url = resolveReachableUrl(rawUrl);

    const requestPayloadForLog = {
      method,
      url,
      ...(url !== rawUrl ? { configuredUrl: rawUrl } : {}),
      headers,
      query,
      body,
      timeout: effectiveTimeout,
      expectedStatusCode: effectiveExpectedStatusCode,
    };

    const requestLog = await ApiLog.create({
      sessionId: chatSessionId || 'none',
      userId: userId || undefined,
      url,
      messageType: 'Request',
      message: `${method} ${url}`,
      isSuccessful: true,
      executionDurationMs: 0,
      rawBodyRequest: stringifySafe(requestPayloadForLog),
      serviceName: providerName,
      endpointName: modelVersion === 'REST' ? endpointName : `${endpointName} (${modelVersion})`,
    });

    try {
      const response = await axios.request({
        method,
        url,
        headers,
        params: query,
        data: body,
        timeout: effectiveTimeout,
        validateStatus: () => true,
      });

      const duration = Date.now() - startTime;
      const okByDefault = response.status >= 200 && response.status < 300;
      const statusMatches = effectiveExpectedStatusCode == null
        ? okByDefault
        : response.status === effectiveExpectedStatusCode;
      const responseText = stringifySafe(response.data);

      await ApiLog.create({
        sessionId: chatSessionId || 'none',
        userId: userId || undefined,
        url,
        messageType: 'Response',
        parentLogId: requestLog._id,
        apiLogRefId: requestLog._id,
        isSuccessful: statusMatches,
        message: statusMatches
          ? responseText
          : `Expected status ${effectiveExpectedStatusCode}, but got ${response.status}`,
        executionDurationMs: duration,
        rawBodyRequest: stringifySafe(requestPayloadForLog),
        rawBodyResponse: stringifySafe({
          status: response.status,
          headers: response.headers,
          data: response.data,
        }),
        serviceName: providerName,
        endpointName: modelVersion === 'REST' ? endpointName : `${endpointName} (${modelVersion})`,
      });

      if (!statusMatches) {
        throw new Error(`Expected status ${effectiveExpectedStatusCode}, but got ${response.status}`);
      }

      return {
        content: responseText,
        type: 'Text',
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      const { message: errorMessage, rawBodyResponse } = buildApiErrorDetails(error);
      await ApiLog.create({
        sessionId: chatSessionId || 'none',
        userId: userId || undefined,
        url,
        messageType: 'Response',
        parentLogId: requestLog._id,
        apiLogRefId: requestLog._id,
        isSuccessful: false,
        message: errorMessage,
        executionDurationMs: duration,
        rawBodyRequest: stringifySafe(requestPayloadForLog),
        rawBodyResponse: rawBodyResponse || undefined,
        serviceName: providerName,
        endpointName: modelVersion === 'REST' ? endpointName : `${endpointName} (${modelVersion})`,
      });
      throw error;
    }
  }
}

module.exports = new ApiRequestExecutionService();
