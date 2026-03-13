const axios = require('axios');
const ChatMessageLog = require('../models/ChatMessageLog');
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
    const parsed = parseEndpointDefinition(setup);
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
    const url = `${baseUrl}${endpointPath}`;

    const requestPayloadForLog = {
      method,
      url,
      headers,
      query,
      body,
      timeout: effectiveTimeout,
      expectedStatusCode: effectiveExpectedStatusCode,
    };

    const requestLog = await ChatMessageLog.create({
      chatSessionId: chatSessionId || 'none',
      messageId: messageId || undefined,
      userId: userId || undefined,
      providerId: 'api_request',
      providerName,
      modelId: endpointName,
      modelName: endpointName,
      modelVersion,
      userMessage: `${method} ${url}`,
      messageType: 'Request',
      isSuccessful: true,
      rawBodyRequest: stringifySafe(requestPayloadForLog),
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

      await ChatMessageLog.create({
        chatSessionId: chatSessionId || 'none',
        userId: userId || undefined,
        providerId: 'api_request',
        providerName,
        modelId: endpointName,
        modelName: endpointName,
        modelVersion,
        messageType: 'Response',
        parentLogId: requestLog._id,
        chatMessageLogRefId: requestLog._id,
        isSuccessful: statusMatches,
        resultContent: responseText,
        errorMessage: statusMatches
          ? undefined
          : `Expected status ${effectiveExpectedStatusCode}, but got ${response.status}`,
        executionDurationMs: duration,
        rawBodyRequest: stringifySafe(requestPayloadForLog),
        rawBodyResponse: stringifySafe({
          status: response.status,
          headers: response.headers,
          data: response.data,
        }),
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
      const errorMessage = error?.message || 'Api request failed';
      await ChatMessageLog.create({
        chatSessionId: chatSessionId || 'none',
        userId: userId || undefined,
        providerId: 'api_request',
        providerName,
        modelId: endpointName,
        modelName: endpointName,
        modelVersion,
        messageType: 'Response',
        parentLogId: requestLog._id,
        chatMessageLogRefId: requestLog._id,
        isSuccessful: false,
        resultContent: undefined,
        errorMessage,
        executionDurationMs: duration,
        rawBodyRequest: stringifySafe(requestPayloadForLog),
      });
      throw error;
    }
  }
}

module.exports = new ApiRequestExecutionService();
