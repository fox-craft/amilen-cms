const WORDS_PER_MINUTE = 220;

const collectText = (value: unknown): string => {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(collectText).join(' ');
  if (value && typeof value === 'object') {
    const node = value as Record<string, unknown>;
    // Rich text leaves look like { type: 'text', text: '...' }.
    if (node.type === 'text') return String(node.text ?? '');
    return ['body', 'children', 'text', 'title', 'items', 'question', 'answer']
      .map((key) => collectText(node[key]))
      .join(' ');
  }
  return '';
};

export const readingTime = (body: unknown): number => {
  const words = collectText(body).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
};
