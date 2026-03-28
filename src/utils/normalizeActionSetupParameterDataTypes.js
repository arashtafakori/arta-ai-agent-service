function mapDataType(value) {
  const normalized = String(value || '').trim().toLowerCase();
  if (!normalized) return value;
  if (normalized === 'array') return 'object';
  if (normalized === 'enum') return 'string';
  return value;
}

function normalizeParameter(parameter) {
  if (!parameter || typeof parameter !== 'object') return parameter;
  const next = { ...parameter };
  if (Object.prototype.hasOwnProperty.call(next, 'dataType')) {
    next.dataType = mapDataType(next.dataType);
  }
  if (Object.prototype.hasOwnProperty.call(next, 'DataType')) {
    next.DataType = mapDataType(next.DataType);
  }
  return next;
}

function normalizeNode(node) {
  if (!node || typeof node !== 'object') return node;
  const next = { ...node };

  if (next.properties && typeof next.properties === 'object') {
    const properties = { ...next.properties };
    if (Array.isArray(properties.parameters)) {
      properties.parameters = properties.parameters.map(normalizeParameter);
    }
    next.properties = properties;
  }

  if (Array.isArray(next.nodes)) {
    next.nodes = next.nodes.map(normalizeNode);
  }
  if (Array.isArray(next.children)) {
    next.children = next.children.map(normalizeNode);
  }

  return next;
}

function normalizeActionSetupParameterDataTypes(setup = {}) {
  if (!setup || typeof setup !== 'object') return setup;
  const next = { ...setup };

  if (Array.isArray(next.elements)) {
    next.elements = next.elements.map(normalizeNode);
  }
  if (Array.isArray(next.nodes)) {
    next.nodes = next.nodes.map(normalizeNode);
  }
  if (Array.isArray(next.objects)) {
    next.objects = next.objects.map(normalizeNode);
  }

  return next;
}

module.exports = {
  normalizeActionSetupParameterDataTypes,
};
