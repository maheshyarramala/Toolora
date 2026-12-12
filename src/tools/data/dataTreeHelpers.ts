export type JsonValue =
  | null
  | boolean
  | number
  | string
  | JsonValue[]
  | { [key: string]: JsonValue };

export type XmlNode = {
  name: string;
  attributes: Record<string, string>;
  text: string;
  children: XmlNode[];
};

export function parseXmlTree(source: string): XmlNode {
  if (/<!\s*(DOCTYPE|ENTITY)/i.test(source)) {
    throw new Error('DOCTYPE and entity declarations are blocked for safety.');
  }
  const doc = new DOMParser().parseFromString(source, 'application/xml');
  const issue = doc.querySelector('parsererror');
  if (issue) throw new Error(issue.textContent || 'Invalid XML.');
  if (!doc.documentElement) throw new Error('XML document has no root element.');
  const convert = (element: Element): XmlNode => {
    const attributes: Record<string, string> = {};
    for (const attribute of Array.from(element.attributes)) {
      attributes[attribute.name] = attribute.value;
    }
    const children = Array.from(element.children).map(convert);
    const text = Array.from(element.childNodes)
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent ?? '')
      .join('')
      .trim();
    return { name: element.tagName, attributes, text, children };
  };
  return convert(doc.documentElement);
}

const escapeXml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

export function serializeXmlTree(node: XmlNode): string {
  if (!/^[A-Za-z_][\w.:-]*$/.test(node.name)) {
    throw new Error(`Invalid XML element name: ${node.name}`);
  }
  const attributes = Object.entries(node.attributes)
    .map(([key, value]) => {
      if (!/^[A-Za-z_][\w.:-]*$/.test(key)) {
        throw new Error(`Invalid XML attribute name: ${key}`);
      }
      return ` ${key}="${escapeXml(value)}"`;
    })
    .join('');
  const inner = escapeXml(node.text) + node.children.map(serializeXmlTree).join('');
  return inner ? `<${node.name}${attributes}>${inner}</${node.name}>` : `<${node.name}${attributes}/>`;
}
