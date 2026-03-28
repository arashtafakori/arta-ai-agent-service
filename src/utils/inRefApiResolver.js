const IN_REF_REGEX = /\{\{in-ref:(?:([^:}]+):)?([^}|]+)(?:\|([^|}]+)\|([^}]+))?\}\}/g;

function safeParseJson(value) {
  if (value == null) return null;
  if (typeof value === 'object') return value;
  if (typeof value !== 'string') return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function normalizeKey(value) {
  return String(value || '').trim().toLowerCase();
}

function parseRefPath(rawPath) {
  const text = String(rawPath || '').trim();
  if (!text) return null;

  if (text.includes(':')) {
    const idx = text.lastIndexOf(':');
    const nodePath = text.slice(0, idx).trim();
    const parameterName = text.slice(idx + 1).trim();
    if (!nodePath || !parameterName) return null;
    return { nodePath, parameterName };
  }

  const parts = text.split('.').map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return null;
  const parameterName = parts.pop();
  const nodePath = parts.join('.');
  if (!nodePath || !parameterName) return null;
  return { nodePath, parameterName };
}

function valueToText(value) {
  if (value == null) return '';
  if (typeof value === 'string') {
    const parsed = safeParseJson(value);
    if (Array.isArray(parsed) || (parsed && typeof parsed === 'object')) {
      try {
        return JSON.stringify(parsed);
      } catch {
        return value;
      }
    }
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return '';
  }
}

function extractElements(actionSetup) {
  const parsed = safeParseJson(actionSetup);
  if (!parsed || typeof parsed !== 'object') return [];

  if (Array.isArray(parsed.elements)) return parsed.elements;
  if (parsed.setup && Array.isArray(parsed.setup.elements)) return parsed.setup.elements;
  if (Array.isArray(parsed.nodes)) return parsed.nodes;
  if (Array.isArray(parsed.objects)) return parsed.objects;
  return [];
}

function asParameters(node) {
  const raw = node?.properties?.parameters;
  if (!Array.isArray(raw)) return [];
  return raw.filter((entry) => entry && typeof entry === 'object');
}

function buildLookup(elements) {
  const byPath = new Map();
  const byNodeIdPath = new Map();

  function walk(node, workflowAncestors) {
    if (!node || typeof node !== 'object') return;
    const type = String(node.type || '').toLowerCase();
    const name = String(node.name || '').trim();
    const isPrerequisite = type === 'prerequisite_node';
    const isWorkflow = type === 'workflow_node';

    let currentPath = null;
    if (!isPrerequisite && name) {
      currentPath = [...workflowAncestors, name].join('.');
      if (node.id) {
        byNodeIdPath.set(String(node.id), currentPath);
      }

      const nodePathKey = normalizeKey(currentPath);
      for (const parameter of asParameters(node)) {
        const parameterName = String(parameter.name || '').trim();
        if (!parameterName) continue;
        byPath.set(
          normalizeKey(`${nodePathKey}:${normalizeKey(parameterName)}`),
          {
            nodePath: currentPath,
            nodeId: node.id ? String(node.id) : null,
            parameterName,
            parameterId: parameter.id ? String(parameter.id) : null,
            value: parameter.value,
            bindTo: parameter.bindTo,
          }
        );
      }
    }

    const nextAncestors = isWorkflow && name
      ? [...workflowAncestors, name]
      : workflowAncestors;
    const children = Array.isArray(node.nodes)
      ? node.nodes
      : (Array.isArray(node.children) ? node.children : []);
    for (const child of children) {
      walk(child, nextAncestors);
    }
  }

  for (const root of elements) {
    walk(root, []);
  }

  return { byPath, byNodeIdPath };
}

function resolveBoundValue(entry, lookup) {
  if (!entry) return '';
  const visited = new Set();
  let cursor = entry;

  while (cursor) {
    const cursorKey = normalizeKey(`${cursor.nodePath}:${cursor.parameterName}`);
    if (visited.has(cursorKey)) {
      return '';
    }
    visited.add(cursorKey);

    const bindTo = String(cursor.bindTo || '').trim();
    if (!bindTo) {
      return valueToText(cursor.value);
    }

    const parsedRef = parseRefPath(bindTo);
    if (!parsedRef) return '';
    const next = lookup.byPath.get(
      normalizeKey(`${parsedRef.nodePath}:${parsedRef.parameterName}`)
    );
    if (!next) return '';
    cursor = next;
  }
  return '';
}

function resolveInRefString(text, { actionSetup, hostNodeId = null, hostNodePath = null } = {}) {
  if (typeof text !== 'string' || !text.includes('{{in-ref:')) {
    return text;
  }

  const elements = extractElements(actionSetup);
  if (elements.length === 0) {
    return text.replace(IN_REF_REGEX, '');
  }

  const lookup = buildLookup(elements);
  const resolvedHostPath =
    (typeof hostNodePath === 'string' && hostNodePath.trim())
      ? hostNodePath.trim()
      : (hostNodeId ? lookup.byNodeIdPath.get(String(hostNodeId)) : null);

  return text.replace(IN_REF_REGEX, (match, nodeRefGroup, parameterNameGroup) => {
    const parameterName = String(parameterNameGroup || '').trim();
    if (!parameterName) return '';

    const rawNodeRef = String(nodeRefGroup || '').trim();
    const nodePath = rawNodeRef || resolvedHostPath || '';
    if (!nodePath) return '';

    const entry = lookup.byPath.get(
      normalizeKey(`${nodePath}:${parameterName}`)
    );
    if (!entry) return '';

    return resolveBoundValue(entry, lookup);
  });
}

function resolveInRefApiDefinition(definition, { actionSetup, hostNodeId = null, hostNodePath = null } = {}) {
  if (definition == null) return definition;

  if (typeof definition === 'string') {
    const parsed = safeParseJson(definition);
    if (Array.isArray(parsed) || (parsed && typeof parsed === 'object')) {
      const resolvedParsed = resolveInRefApiDefinition(parsed, { actionSetup, hostNodeId, hostNodePath });
      try {
        return JSON.stringify(resolvedParsed);
      } catch {
        return definition;
      }
    }
    return resolveInRefString(definition, { actionSetup, hostNodeId, hostNodePath });
  }

  if (Array.isArray(definition)) {
    return definition.map((item) =>
      resolveInRefApiDefinition(item, { actionSetup, hostNodeId, hostNodePath })
    );
  }

  if (typeof definition === 'object') {
    const resolved = {};
    for (const [key, value] of Object.entries(definition)) {
      resolved[key] = resolveInRefApiDefinition(value, { actionSetup, hostNodeId, hostNodePath });
    }
    return resolved;
  }

  return definition;
}

module.exports = {
  resolveInRefApiDefinition,
  resolveInRefString,
};
