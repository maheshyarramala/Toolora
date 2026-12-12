export interface JsonSchemaIssue {
  path: string;
  message: string;
}

export interface JsonSchemaValidationResult {
  valid: boolean;
  issues: JsonSchemaIssue[];
}

function getJsonType(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function validateNode(
  data: unknown,
  schema: Record<string, unknown>,
  path: string,
  issues: JsonSchemaIssue[],
): void {
  if (schema.type !== undefined) {
    const allowed = Array.isArray(schema.type) ? schema.type.map(String) : [String(schema.type)];
    const actual = getJsonType(data);
    const matches = allowed.some((expected) =>
      expected === 'integer'
        ? typeof data === 'number' && Number.isInteger(data)
        : actual === expected,
    );
    if (!matches) {
      issues.push({ path, message: `Expected type ${allowed.join(' | ')}, got ${actual}.` });
      return;
    }
  }

  if (Array.isArray(schema.enum)) {
    const matched = schema.enum.some((candidate) => JSON.stringify(candidate) === JSON.stringify(data));
    if (!matched) {
      issues.push({ path, message: `Value must be one of: ${schema.enum.map((v) => JSON.stringify(v)).join(', ')}.` });
    }
  }

  if (typeof data === 'number') {
    if (typeof schema.minimum === 'number' && data < schema.minimum) {
      issues.push({ path, message: `Value ${data} is below minimum ${schema.minimum}.` });
    }
    if (typeof schema.maximum === 'number' && data > schema.maximum) {
      issues.push({ path, message: `Value ${data} exceeds maximum ${schema.maximum}.` });
    }
  }

  if (typeof data === 'string') {
    if (typeof schema.minLength === 'number' && data.length < schema.minLength) {
      issues.push({ path, message: `String length ${data.length} is shorter than minLength ${schema.minLength}.` });
    }
    if (typeof schema.maxLength === 'number' && data.length > schema.maxLength) {
      issues.push({ path, message: `String length ${data.length} exceeds maxLength ${schema.maxLength}.` });
    }
    if (typeof schema.pattern === 'string') {
      try {
        if (!new RegExp(schema.pattern).test(data)) {
          issues.push({ path, message: `String does not match pattern /${schema.pattern}/.` });
        }
      } catch {
        issues.push({ path, message: `Invalid schema regex pattern: ${schema.pattern}.` });
      }
    }
  }

  if (Array.isArray(data)) {
    if (typeof schema.minItems === 'number' && data.length < schema.minItems) {
      issues.push({ path, message: `Array has ${data.length} items, minimum is ${schema.minItems}.` });
    }
    if (typeof schema.maxItems === 'number' && data.length > schema.maxItems) {
      issues.push({ path, message: `Array has ${data.length} items, maximum is ${schema.maxItems}.` });
    }
    if (schema.items && typeof schema.items === 'object' && !Array.isArray(schema.items)) {
      data.forEach((item, idx) =>
        validateNode(item, schema.items as Record<string, unknown>, `${path}[${idx}]`, issues),
      );
    }
  }

  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const record = data as Record<string, unknown>;
    if (Array.isArray(schema.required)) {
      for (const key of schema.required) {
        if (typeof key === 'string' && !(key in record)) {
          issues.push({ path: `${path}.${key}`, message: `Missing required property "${key}".` });
        }
      }
    }
    const properties =
      schema.properties && typeof schema.properties === 'object' && !Array.isArray(schema.properties)
        ? (schema.properties as Record<string, unknown>)
        : {};

    for (const [key, value] of Object.entries(record)) {
      if (key in properties && properties[key] && typeof properties[key] === 'object') {
        validateNode(value, properties[key] as Record<string, unknown>, `${path}.${key}`, issues);
      } else if (schema.additionalProperties === false) {
        issues.push({ path: `${path}.${key}`, message: `Additional property "${key}" is not allowed.` });
      }
    }
  }
}

export function validateJsonAgainstSchema(data: unknown, schema: unknown): JsonSchemaValidationResult {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) {
    return { valid: false, issues: [{ path: '$', message: 'Schema must be a JSON object.' }] };
  }
  const issues: JsonSchemaIssue[] = [];
  validateNode(data, schema as Record<string, unknown>, '$', issues);
  return { valid: issues.length === 0, issues };
}

/**
 * Pure TypeScript JSONPath evaluator supporting:
 * $, .prop, ['prop'], [index], [*], and ..prop recursive descent.
 */
export function evaluateJsonPath(data: unknown, rawExpression: string): unknown[] {
  const expr = rawExpression.trim();
  if (!expr || expr === '$') return [data];
  if (!expr.startsWith('$')) {
    throw new Error('JSONPath expressions must start with "$".');
  }

  type Token =
    | { kind: 'prop'; key: string }
    | { kind: 'index'; index: number }
    | { kind: 'wildcard' }
    | { kind: 'recursive'; key: string };

  const tokens: Token[] = [];
  let i = 1;
  while (i < expr.length) {
    if (expr.startsWith('..', i)) {
      i += 2;
      const start = i;
      while (i < expr.length && /[A-Za-z0-9_$-]/.test(expr[i])) i += 1;
      const key = expr.slice(start, i);
      if (!key) throw new Error(`Expected property name after ".." at position ${start}.`);
      tokens.push({ kind: 'recursive', key });
    } else if (expr[i] === '.') {
      i += 1;
      if (expr[i] === '*') {
        tokens.push({ kind: 'wildcard' });
        i += 1;
      } else {
        const start = i;
        while (i < expr.length && /[A-Za-z0-9_$-]/.test(expr[i])) i += 1;
        const key = expr.slice(start, i);
        if (!key) throw new Error(`Expected property name after "." at position ${start}.`);
        tokens.push({ kind: 'prop', key });
      }
    } else if (expr[i] === '[') {
      const close = expr.indexOf(']', i);
      if (close === -1) throw new Error('Unclosed "[" in JSONPath expression.');
      const inside = expr.slice(i + 1, close).trim();
      if (inside === '*') {
        tokens.push({ kind: 'wildcard' });
      } else if (/^-?\d+$/.test(inside)) {
        tokens.push({ kind: 'index', index: Number(inside) });
      } else if (
        (inside.startsWith("'") && inside.endsWith("'")) ||
        (inside.startsWith('"') && inside.endsWith('"'))
      ) {
        tokens.push({ kind: 'prop', key: inside.slice(1, -1) });
      } else {
        throw new Error(`Unsupported bracket selector "[${inside}]".`);
      }
      i = close + 1;
    } else {
      throw new Error(`Unexpected token "${expr[i]}" at position ${i}.`);
    }
  }

  let current: unknown[] = [data];
  const collectRecursive = (node: unknown, key: string, out: unknown[]) => {
    if (Array.isArray(node)) {
      for (const item of node) collectRecursive(item, key, out);
    } else if (node && typeof node === 'object') {
      const rec = node as Record<string, unknown>;
      if (key in rec) out.push(rec[key]);
      for (const val of Object.values(rec)) collectRecursive(val, key, out);
    }
  };

  for (const token of tokens) {
    const next: unknown[] = [];
    for (const node of current) {
      if (token.kind === 'prop') {
        if (node && typeof node === 'object' && !Array.isArray(node) && token.key in node) {
          next.push((node as Record<string, unknown>)[token.key]);
        }
      } else if (token.kind === 'index') {
        if (Array.isArray(node)) {
          const idx = token.index < 0 ? node.length + token.index : token.index;
          if (idx >= 0 && idx < node.length) next.push(node[idx]);
        }
      } else if (token.kind === 'wildcard') {
        if (Array.isArray(node)) next.push(...node);
        else if (node && typeof node === 'object') next.push(...Object.values(node));
      } else if (token.kind === 'recursive') {
        collectRecursive(node, token.key, next);
      }
    }
    current = next;
  }

  return current;
}

export interface JsonDiffEntry {
  path: string;
  kind: 'added' | 'removed' | 'changed';
  leftValue?: unknown;
  rightValue?: unknown;
}

export function diffJsonValues(left: unknown, right: unknown, path = '$', out: JsonDiffEntry[] = []): JsonDiffEntry[] {
  if (Object.is(left, right)) return out;
  if (
    typeof left !== 'object' || left === null ||
    typeof right !== 'object' || right === null ||
    Array.isArray(left) !== Array.isArray(right)
  ) {
    out.push({ path, kind: 'changed', leftValue: left, rightValue: right });
    return out;
  }

  if (Array.isArray(left) && Array.isArray(right)) {
    const max = Math.max(left.length, right.length);
    for (let i = 0; i < max; i += 1) {
      if (i >= left.length) out.push({ path: `${path}[${i}]`, kind: 'added', rightValue: right[i] });
      else if (i >= right.length) out.push({ path: `${path}[${i}]`, kind: 'removed', leftValue: left[i] });
      else diffJsonValues(left[i], right[i], `${path}[${i}]`, out);
    }
    return out;
  }

  const leftRec = left as Record<string, unknown>;
  const rightRec = right as Record<string, unknown>;
  const keys = new Set([...Object.keys(leftRec), ...Object.keys(rightRec)]);
  for (const key of keys) {
    const childPath = `${path}.${key}`;
    if (!(key in leftRec)) out.push({ path: childPath, kind: 'added', rightValue: rightRec[key] });
    else if (!(key in rightRec)) out.push({ path: childPath, kind: 'removed', leftValue: leftRec[key] });
    else diffJsonValues(leftRec[key], rightRec[key], childPath, out);
  }
  return out;
}

function toPascalCase(raw: string): string {
  const cleaned = raw.replace(/[^A-Za-z0-9]+/g, ' ').trim();
  if (!cleaned) return 'Item';
  return cleaned
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
    .replace(/^(\d)/, 'T$1');
}

export function generateTypeScriptFromJson(data: unknown, rootName = 'RootObject'): string {
  const declarations: string[] = [];
  const usedNames = new Set<string>();

  const claimName = (preferred: string): string => {
    let candidate = toPascalCase(preferred);
    let suffix = 2;
    while (usedNames.has(candidate)) {
      candidate = `${toPascalCase(preferred)}${suffix}`;
      suffix += 1;
    }
    usedNames.add(candidate);
    return candidate;
  };

  const inferType = (value: unknown, hint: string): string => {
    if (value === null) return 'null';
    if (typeof value === 'string') return 'string';
    if (typeof value === 'number') return 'number';
    if (typeof value === 'boolean') return 'boolean';
    if (Array.isArray(value)) {
      if (value.length === 0) return 'unknown[]';
      const elemTypes = [...new Set(value.slice(0, 20).map((item) => inferType(item, `${hint}Item`)))];
      return elemTypes.length === 1 ? `${elemTypes[0]}[]` : `Array<${elemTypes.join(' | ')}>`;
    }
    if (typeof value === 'object') {
      const name = claimName(hint);
      const entries = Object.entries(value as Record<string, unknown>);
      const fields = entries.map(([k, v]) => {
        const safeKey = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k) ? k : JSON.stringify(k);
        return `  ${safeKey}: ${inferType(v, k)};`;
      });
      declarations.push(`export interface ${name} {\n${fields.join('\n')}\n}`);
      return name;
    }
    return 'unknown';
  };

  const rootType = inferType(data, rootName);
  if (declarations.length === 0) {
    return `export type ${toPascalCase(rootName)} = ${rootType};`;
  }
  return declarations.reverse().join('\n\n');
}

function escapeXmlContent(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeXmlTag(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9_.-]/g, '_');
  return /^[A-Za-z_]/.test(cleaned) ? cleaned : `n_${cleaned}`;
}

export function jsonToXml(data: unknown, rootTag = 'root'): string {
  const serialize = (value: unknown, tag: string, depth: number): string => {
    const indent = '  '.repeat(depth);
    const safeTag = sanitizeXmlTag(tag);
    if (value === null || value === undefined) return `${indent}<${safeTag}/>`;
    if (Array.isArray(value)) {
      return value.map((item) => serialize(item, safeTag, depth)).join('\n');
    }
    if (typeof value === 'object') {
      const children = Object.entries(value as Record<string, unknown>)
        .map(([k, v]) => serialize(v, k, depth + 1))
        .join('\n');
      return children
        ? `${indent}<${safeTag}>\n${children}\n${indent}</${safeTag}>`
        : `${indent}<${safeTag}/>`;
    }
    return `${indent}<${safeTag}>${escapeXmlContent(String(value))}</${safeTag}>`;
  };
  return `<?xml version="1.0" encoding="UTF-8"?>\n${serialize(data, rootTag, 0)}`;
}

export function xmlToJson(xmlSource: string): Record<string, unknown> {
  if (/<!DOCTYPE|<!ENTITY/i.test(xmlSource)) {
    throw new Error('DOCTYPE and ENTITY declarations are blocked for security.');
  }
  const doc = new DOMParser().parseFromString(xmlSource, 'application/xml');
  if (doc.querySelector('parsererror')) {
    throw new Error('Malformed XML input.');
  }
  const convert = (element: Element): unknown => {
    const obj: Record<string, unknown> = {};
    for (const attr of Array.from(element.attributes)) {
      obj[`@${attr.name}`] = attr.value;
    }
    const childElements = Array.from(element.children);
    if (childElements.length === 0) {
      const text = element.textContent?.trim() ?? '';
      if (Object.keys(obj).length === 0) return text;
      if (text) obj['#text'] = text;
      return obj;
    }
    for (const child of childElements) {
      const val = convert(child);
      if (child.tagName in obj) {
        const existing = obj[child.tagName];
        obj[child.tagName] = Array.isArray(existing) ? [...existing, val] : [existing, val];
      } else {
        obj[child.tagName] = val;
      }
    }
    return obj;
  };
  return { [doc.documentElement.tagName]: convert(doc.documentElement) };
}

export function evaluateXmlXPath(xmlSource: string, xpath: string): string[] {
  if (/<!DOCTYPE|<!ENTITY/i.test(xmlSource)) {
    throw new Error('DOCTYPE and ENTITY declarations are blocked for security.');
  }
  const doc = new DOMParser().parseFromString(xmlSource, 'application/xml');
  if (doc.querySelector('parsererror')) {
    throw new Error('Malformed XML input.');
  }
  const results: string[] = [];
  const evaluated = doc.evaluate(xpath, doc, null, XPathResult.ANY_TYPE, null);
  if (evaluated.resultType === XPathResult.STRING_TYPE) return [evaluated.stringValue];
  if (evaluated.resultType === XPathResult.NUMBER_TYPE) return [String(evaluated.numberValue)];
  if (evaluated.resultType === XPathResult.BOOLEAN_TYPE) return [String(evaluated.booleanValue)];
  let node = evaluated.iterateNext();
  while (node) {
    results.push(node.textContent ?? '');
    node = evaluated.iterateNext();
  }
  return results;
}
