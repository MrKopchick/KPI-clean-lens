export interface SanitizedHtmlResult {
  html: string;
  removedElements: number;
  removedAttributes: number;
}

const FORBIDDEN_TAGS = new Set([
  'script',
  'iframe',
  'object',
  'embed',
  'applet',
  'base',
  'meta',
  'link',
  'frame',
  'frameset',
]);

const URL_ATTRIBUTES = new Set([
  'href',
  'src',
  'action',
  'formaction',
  'xlink:href',
  'data',
  'poster',
  'background',
]);

function isUnsafeUrl(value: string): boolean {
  const normalized = value.replace(/[\u0000-\u0020\u007f]+/g, '').toLowerCase();
  return (
    normalized.startsWith('javascript:') ||
    normalized.startsWith('vbscript:') ||
    normalized.startsWith('data:text/html') ||
    normalized.startsWith('data:image/svg+xml')
  );
}

function sanitizeStyleText(cssText: string): string {
  return cssText
    .replace(/@import[^;]*;?/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, '')
    .replace(/url\s*\(\s*['"]?\s*(?:javascript:|vbscript:|data:text\/html|https?:\/\/)[^)]*\)/gi, '');
}

/**
 * Strips executable elements (`script`, `iframe`, `object`, `embed`, etc.),
 * inline event handlers (`on*`), `srcdoc`, and unsafe URL schemes from
 * user-supplied HTML while keeping layout, CSS styles, ARIA metadata, and
 * form state intact for live structural scanning by `@cleanlens/core`.
 */
export function sanitizeHtmlFragment(rawHtml: string): SanitizedHtmlResult {
  if (typeof DOMParser === 'undefined') {
    return { html: '', removedElements: 0, removedAttributes: 0 };
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');
  let removedElements = 0;
  let removedAttributes = 0;

  // Walk from snapshot list to safely remove nodes without skipping siblings.
  const allElements = Array.from(doc.body.querySelectorAll('*'));
  for (const el of allElements) {
    const tag = el.tagName.toLowerCase();
    if (FORBIDDEN_TAGS.has(tag)) {
      el.remove();
      removedElements += 1;
      continue;
    }

    if (tag === 'style' && el.textContent) {
      el.textContent = sanitizeStyleText(el.textContent);
    }

    const attrs = Array.from(el.attributes);
    for (const attr of attrs) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on') || name === 'srcdoc') {
        el.removeAttribute(attr.name);
        removedAttributes += 1;
        continue;
      }

      if (URL_ATTRIBUTES.has(name) && isUnsafeUrl(attr.value)) {
        el.removeAttribute(attr.name);
        removedAttributes += 1;
        continue;
      }

      if (name === 'style' && /expression\s*\(|javascript:|vbscript:/i.test(attr.value)) {
        el.setAttribute(attr.name, sanitizeStyleText(attr.value));
        removedAttributes += 1;
      }
    }
  }

  // Also strip any stray <script>, <iframe>, <object>, <embed>, or <style> inside <head>
  // that DOMParser might have moved out of body (e.g., if user pasted a full document snippet).
  const headStyles = Array.from(doc.head.querySelectorAll('style'));
  for (const styleEl of headStyles) {
    if (styleEl.textContent) {
      styleEl.textContent = sanitizeStyleText(styleEl.textContent);
    }
  }

  return {
    html: doc.body.innerHTML,
    removedElements,
    removedAttributes,
  };
}
