/**
 * Converts a conversation profile JSON payload to human-readable markdown.
 * Skips _options and _help metadata fields.
 */
function profileToMarkdown(obj) {
  if (obj == null || typeof obj !== 'object') {
    return String(obj ?? '');
  }

  const lines = [];

  function formatKey(key) {
    return key
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, (s) => s.toUpperCase())
      .replace(/_/g, ' ')
      .trim();
  }

  function formatValue(val) {
    if (val == null) return '';
    if (typeof val === 'boolean') return val ? 'Yes' : 'No';
    if (Array.isArray(val)) {
      if (val.length === 0) return '-';
      return val.map((v) => formatValue(v)).join(', ');
    }
    if (typeof val === 'object') return null; // handled recursively
    return String(val);
  }

  function processSection(data, level = 0) {
    if (data == null || typeof data !== 'object') return;

    const keys = Object.keys(data).filter(
      (k) => !k.endsWith('_options') && !k.endsWith('_help')
    );

    for (const key of keys) {
      const value = data[key];
      const formattedKey = formatKey(key);

      if (value != null && typeof value === 'object' && !Array.isArray(value)) {
        lines.push('');
        lines.push(`${'#'.repeat(level + 2)} ${formattedKey}`);
        processSection(value, level + 1);
      } else {
        const formatted = formatValue(value);
        if (formatted !== null && formatted !== '') {
          lines.push(`- ${formattedKey}: ${formatted}`);
        }
      }
    }
  }

  processSection(obj);
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

module.exports = { profileToMarkdown };
