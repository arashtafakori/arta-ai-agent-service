const IN_REF_REGEX = /\{\{in-ref:(?:([^:}]+):)?([^}|]+)(?:\|([^|}]+)\|([^}]+))?\}\}/g;
const OUT_REF_REGEX = /\{\{out-ref:([A-Za-z_][A-Za-z0-9_]*)\}\}/g;
const RESOLVABLE_PROMPT_TYPES = new Set(['integer', 'float', 'bool', 'string', 'datetime']);
const PARAMETER_REFERENCE_LOGIC_TEXT = 'When encountering a parameter reference ({{in-ref:Key}}) within the user content, do not replace or overwrite the text. Instead, treat these references as pointers to the corresponding values defined in the "## Parameters References Values" section. Use these mapped values to inform your analysis and execution while keeping the original reference tags intact.';
const PARAMETER_RESPONSE_LOGIC_TEXT = 'When a parameter marker such as {{out-ref:Key}} appears in the user content, keep the marker text exactly as written and infer its value from the user request context. Then append a "## Parameter Response Values" section at the end of your response and return the resolved values for those keys. Only include this section when at least one {{out-ref:Key}} marker exists.';
const LONG_STRING_REFERENCE_WORD_THRESHOLD = 10;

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
  if (typeof value === 'string') return value;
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
            dataType: parameter.dataType ?? parameter.DataType ?? null,
            internalBinding: parameter.internalBinding ?? null,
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
  const resolved = resolveBoundEntry(entry, lookup);
  if (!resolved) return '';
  return valueToText(resolved.value);
}

function resolveBoundEntry(entry, lookup) {
  if (!entry) return null;
  const visited = new Set();
  let cursor = entry;

  while (cursor) {
    const cursorKey = normalizeKey(`${cursor.nodePath}:${cursor.parameterName}`);
    if (visited.has(cursorKey)) {
      return null;
    }
    visited.add(cursorKey);

    const bindTo = String(cursor.bindTo || '').trim();
    if (!bindTo) {
      return cursor;
    }

    const parsedRef = parseRefPath(bindTo);
    if (!parsedRef) return null;
    const next = lookup.byPath.get(
      normalizeKey(`${parsedRef.nodePath}:${parsedRef.parameterName}`)
    );
    if (!next) return null;
    cursor = next;
  }
  return null;
}

function normalizeDataType(dataType) {
  const normalized = String(dataType || '').trim().toLowerCase().replace(/\s+/g, '_');
  if (normalized === 'number') return 'float';
  if (normalized === 'boolean') return 'bool';
  if (normalized === 'booltype') return 'bool';
  if (normalized === 'date_time') return 'datetime';
  return normalized;
}

function parseObjectValue(value) {
  if (value == null) return null;
  if (Array.isArray(value)) return value;
  if (typeof value === 'object') return value;
  if (typeof value === 'string') {
    const parsed = safeParseJson(value);
    if (parsed && typeof parsed === 'object') {
      return parsed;
    }
  }
  return null;
}

function hasMoreThanThresholdWords(text, threshold) {
  if (typeof text !== 'string') return false;
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.length > threshold;
}

function buildParameterReferenceSections(valuesMap) {
  const payload = {};
  for (const [key, value] of valuesMap.entries()) {
    payload[key] = value;
  }

  const valuesJson = JSON.stringify(payload, null, 2);
  return [
    '## Parameter Reference Logic',
    PARAMETER_REFERENCE_LOGIC_TEXT,
    '',
    '## Parameters References Values',
    valuesJson,
  ].join('\n');
}

function toNullShape(value) {
  if (Array.isArray(value)) {
    return null;
  }
  if (value && typeof value === 'object') {
    const output = {};
    for (const [key, nestedValue] of Object.entries(value)) {
      output[key] = toNullShape(nestedValue);
    }
    return output;
  }
  return null;
}

function collectOutRefEntries(text, { lookup, resolvedHostPath }) {
  const sourceText = typeof text === 'string' ? text : '';
  const byParameterLower = new Map();

  for (const match of sourceText.matchAll(OUT_REF_REGEX)) {
    const parameterName = String(match[1] || '').trim();
    if (!parameterName) continue;
    const lower = normalizeKey(parameterName);
    if (byParameterLower.has(lower)) continue;

    const entry = resolvedHostPath
      ? lookup.byPath.get(normalizeKey(`${resolvedHostPath}:${parameterName}`))
      : null;
    byParameterLower.set(lower, {
      parameterName,
      internalBinding: entry?.internalBinding ? String(entry.internalBinding).trim() : null,
      value: entry?.value,
    });
  }

  return Array.from(byParameterLower.values());
}

function buildParameterResponseSections(outRefEntries) {
  if (!Array.isArray(outRefEntries) || outRefEntries.length === 0) return '';

  const responseStructure = {};
  for (const entry of outRefEntries) {
    const key = String(entry.internalBinding || entry.parameterName || '').trim();
    if (!key) continue;
    responseStructure[key] = toNullShape(entry.value);
  }

  return [
    '## Parameter Response Logic',
    PARAMETER_RESPONSE_LOGIC_TEXT,
    '',
    '## Parameters Response Structure',
    JSON.stringify(responseStructure, null, 2),
  ].join('\n');
}

function splitPromptParts(prompt) {
  const text = typeof prompt === 'string' ? prompt : '';
  const systemHeadingRegex = /^#{1,6}\s*system\b.*$/im;
  const userHeadingRegex = /^#{1,6}\s*user\b.*$/im;
  const systemMatch = systemHeadingRegex.exec(text);
  const userMatch = userHeadingRegex.exec(text);

  if (!systemMatch && !userMatch) {
    return {
      systemContent: '',
      userContent: text,
      hasStructuredSections: false,
    };
  }

  if (systemMatch && userMatch) {
    if (systemMatch.index <= userMatch.index) {
      const systemStart = systemMatch.index + systemMatch[0].length;
      const systemContent = text.slice(systemStart, userMatch.index).trim();
      const userContent = text.slice(userMatch.index + userMatch[0].length).trim();
      return {
        systemContent,
        userContent,
        hasStructuredSections: true,
      };
    }

    const userStart = userMatch.index + userMatch[0].length;
    const userContent = text.slice(userStart, systemMatch.index).trim();
    const systemContent = text.slice(systemMatch.index + systemMatch[0].length).trim();
    return {
      systemContent,
      userContent,
      hasStructuredSections: true,
    };
  }

  if (systemMatch) {
    return {
      systemContent: text.slice(systemMatch.index + systemMatch[0].length).trim(),
      userContent: '',
      hasStructuredSections: true,
    };
  }

  return {
    systemContent: '',
    userContent: text.slice(userMatch.index + userMatch[0].length).trim(),
    hasStructuredSections: true,
  };
}

function combinePromptParts({ systemContent, userContent, hasStructuredSections }) {
  const systemText = String(systemContent || '').trim();
  const userText = String(userContent || '').trim();

  if (hasStructuredSections || systemText) {
    if (systemText && userText) {
      return `## System\n${systemText}\n\n## User\n${userText}`;
    }
    if (systemText) {
      return `## System\n${systemText}`;
    }
    return `## User\n${userText}`;
  }

  return userText;
}

function resolveInRefPromptParts(prompt, { actionSetup, hostNodeId = null, hostNodePath = null } = {}) {
  if (typeof prompt !== 'string') {
    const promptParts = splitPromptParts(prompt);
    return {
      ...promptParts,
      outRefEntries: [],
      prompt: combinePromptParts(promptParts),
    };
  }

  const hasInRef = prompt.includes('{{in-ref:');
  const hasOutRef = prompt.includes('{{out-ref:');
  if (!hasInRef && !hasOutRef) {
    const promptParts = splitPromptParts(prompt);
    return {
      ...promptParts,
      outRefEntries: [],
      prompt: combinePromptParts(promptParts),
    };
  }

  const elements = extractElements(actionSetup);
  if (elements.length === 0) {
    const stripped = hasInRef ? prompt.replace(IN_REF_REGEX, '') : prompt;
    const promptParts = splitPromptParts(stripped);
    const outRefEntries = collectOutRefEntries(promptParts.userContent, {
      lookup: { byPath: new Map() },
      resolvedHostPath: null,
    });
    let systemContent = promptParts.systemContent;
    if (outRefEntries.length > 0) {
      const responseSectionsText = buildParameterResponseSections(outRefEntries);
      systemContent = systemContent
        ? `${systemContent.trim()}\n\n${responseSectionsText}`
        : responseSectionsText;
    }
    const resolvedParts = {
      systemContent: systemContent.trim(),
      userContent: promptParts.userContent,
      hasStructuredSections: promptParts.hasStructuredSections,
    };
    return {
      ...resolvedParts,
      outRefEntries,
      prompt: combinePromptParts(resolvedParts),
    };
  }

  const lookup = buildLookup(elements);
  const resolvedHostPath =
    (typeof hostNodePath === 'string' && hostNodePath.trim())
      ? hostNodePath.trim()
      : (hostNodeId ? lookup.byNodeIdPath.get(String(hostNodeId)) : null);

  const objectReferenceValues = new Map();
  const resolvedPrompt = prompt.replace(IN_REF_REGEX, (match, nodeRefGroup, parameterNameGroup) => {
    const parameterName = String(parameterNameGroup || '').trim();
    if (!parameterName) return '';

    const rawNodeRef = String(nodeRefGroup || '').trim();
    const nodePath = rawNodeRef || resolvedHostPath || '';
    if (!nodePath) return '';

    const entry = lookup.byPath.get(
      normalizeKey(`${nodePath}:${parameterName}`)
    );
    if (!entry) return '';

    const resolvedEntry = resolveBoundEntry(entry, lookup);
    if (!resolvedEntry) return '';

    const dataType = normalizeDataType(resolvedEntry.dataType);
    const shouldResolveAsReference =
      dataType === 'object'
      || (
        dataType === 'string'
        && typeof resolvedEntry.value === 'string'
        && hasMoreThanThresholdWords(resolvedEntry.value, LONG_STRING_REFERENCE_WORD_THRESHOLD)
      );

    if (shouldResolveAsReference) {
      if (dataType === 'string') {
        objectReferenceValues.set(`${nodePath}:${parameterName}`, resolvedEntry.value);
        return match;
      }

      const parsedObjectValue = parseObjectValue(resolvedEntry.value);
      if (parsedObjectValue == null) return '';
      objectReferenceValues.set(`${nodePath}:${parameterName}`, parsedObjectValue);
      return match;
    }

    if (!dataType || RESOLVABLE_PROMPT_TYPES.has(dataType)) {
      return valueToText(resolvedEntry.value);
    }

    return resolveBoundValue(entry, lookup);
  });

  const promptParts = splitPromptParts(resolvedPrompt);
  const outRefEntries = collectOutRefEntries(promptParts.userContent, {
    lookup,
    resolvedHostPath,
  });
  let systemContent = promptParts.systemContent;
  if (objectReferenceValues.size > 0) {
    const sectionsText = buildParameterReferenceSections(objectReferenceValues);
    systemContent = systemContent
      ? `${systemContent.trim()}\n\n${sectionsText}`
      : sectionsText;
  }
  if (outRefEntries.length > 0) {
    const responseSectionsText = buildParameterResponseSections(outRefEntries);
    systemContent = systemContent
      ? `${systemContent.trim()}\n\n${responseSectionsText}`
      : responseSectionsText;
  }

  const resolvedParts = {
    systemContent: systemContent.trim(),
    userContent: promptParts.userContent,
    hasStructuredSections: promptParts.hasStructuredSections,
  };

  return {
    ...resolvedParts,
    outRefEntries,
    prompt: combinePromptParts(resolvedParts),
  };
}

function resolveInRefPrompt(prompt, options = {}) {
  return resolveInRefPromptParts(prompt, options).prompt;
}

module.exports = {
  resolveInRefPrompt,
  resolveInRefPromptParts,
};
