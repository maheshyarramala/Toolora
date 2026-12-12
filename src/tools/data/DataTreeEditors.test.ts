import { describe, expect, it } from 'vitest';
import { parseXmlTree, serializeXmlTree } from './dataTreeHelpers';

describe('XML tree editor serialization', () => {
  it('parses attributes, text, and nested elements', () => {
    const tree = parseXmlTree('<customers><customer id="001">Aarav</customer></customers>');
    expect(tree.name).toBe('customers');
    expect(tree.children[0].attributes.id).toBe('001');
    expect(tree.children[0].text).toBe('Aarav');
  });

  it('escapes text and attributes on export', () => {
    const xml = serializeXmlTree({ name: 'customer', attributes: { note: 'A&B' }, text: '<Aarav>', children: [] });
    expect(xml).toBe('<customer note="A&amp;B">&lt;Aarav&gt;</customer>');
  });

  it('rejects entity declarations and invalid element names', () => {
    expect(() => parseXmlTree('<!DOCTYPE x [<!ENTITY y "z">]><x>&y;</x>')).toThrow(/blocked/i);
    expect(() => serializeXmlTree({ name: 'bad name', attributes: {}, text: '', children: [] })).toThrow(/Invalid XML element/i);
  });
});
