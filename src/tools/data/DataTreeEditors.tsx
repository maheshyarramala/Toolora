import { useState } from 'react';
import type { JsonValue, XmlNode } from './dataTreeHelpers';

type JsonNodeProps = { value: JsonValue; path: string; onChange: (next: JsonValue) => void; onDelete?: () => void };

export function JsonTreeEditor({ value, onChange }: { value: JsonValue; onChange: (next: JsonValue) => void }) {
  return <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
    <p className="text-xs text-slate-500">Edit values, add object properties or array items, and remove nodes. Changes update the JSON source.</p>
    <JsonNode value={value} path="$" onChange={onChange} />
  </div>;
}

function JsonNode({ value, path, onChange, onDelete }: JsonNodeProps) {
  const [newKey, setNewKey] = useState('');
  const inputClass = 'min-w-0 rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950';
  if (Array.isArray(value)) return <div className="ml-2 space-y-2 border-l-2 border-indigo-200 pl-3 dark:border-indigo-900">
    <div className="flex items-center gap-2 text-xs font-semibold"><span>{path} · Array[{value.length}]</span><button className="rounded border px-2 py-1" onClick={() => onChange([...value, ''])}>+ Item</button>{onDelete && <button className="rounded border px-2 py-1 text-rose-600" onClick={onDelete}>Remove</button>}</div>
    {value.map((child, index) => <JsonNode key={index} value={child} path={`${path}[${index}]`} onChange={(next) => onChange(value.map((item, i) => i === index ? next : item))} onDelete={() => onChange(value.filter((_, i) => i !== index))} />)}
  </div>;
  if (value !== null && typeof value === 'object') return <div className="ml-2 space-y-2 border-l-2 border-sky-200 pl-3 dark:border-sky-900">
    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold"><span>{path} · Object</span><input aria-label={`New property name for ${path}`} className={inputClass} value={newKey} onChange={(event) => setNewKey(event.target.value)} placeholder="property name"/><button className="rounded border px-2 py-1" onClick={() => { const key = newKey.trim(); if (!key || ['__proto__','prototype','constructor'].includes(key) || Object.hasOwn(value, key)) return; onChange({ ...value, [key]: '' }); setNewKey(''); }}>+ Property</button>{onDelete && <button className="rounded border px-2 py-1 text-rose-600" onClick={onDelete}>Remove</button>}</div>
    {Object.entries(value).map(([key, child]) => <div key={key} className="space-y-1"><div className="text-xs font-medium text-slate-600 dark:text-slate-300">{key}</div><JsonNode value={child} path={`${path}.${key}`} onChange={(next) => onChange({ ...value, [key]: next })} onDelete={() => { const next = { ...value }; delete next[key]; onChange(next); }} /></div>)}
  </div>;
  return <div className="ml-2 flex flex-wrap items-center gap-2">
    <span className="text-xs text-slate-500">{path}</span>
    {typeof value === 'boolean' ? <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={value} onChange={(event) => onChange(event.target.checked)}/> {String(value)}</label>
      : value === null ? <span className="text-xs italic text-slate-500">null</span>
      : <input aria-label={`Value at ${path}`} className={inputClass} type={typeof value === 'number' ? 'number' : 'text'} value={String(value)} onChange={(event) => onChange(typeof value === 'number' ? (event.target.value === '' ? 0 : Number(event.target.value)) : event.target.value)}/>}
    {onDelete && <button className="rounded border px-2 py-1 text-xs text-rose-600" onClick={onDelete}>Remove</button>}
  </div>;
}

export function XmlTreeEditor({ node, onChange }: { node: XmlNode; onChange: (next: XmlNode) => void }) {
  return <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
    <p className="text-xs text-slate-500">Edit element names, attributes, text, and child elements. XML declarations/comments are not retained by this tree editor.</p>
    <XmlNodeEditor node={node} path="$" onChange={onChange}/>
  </div>;
}

function XmlNodeEditor({ node, path, onChange, onDelete }: { node: XmlNode; path: string; onChange: (next: XmlNode) => void; onDelete?: () => void }) {
  const [attributeName, setAttributeName] = useState('');
  const [childName, setChildName] = useState('item');
  const inputClass = 'min-w-0 rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950';
  return <div className="ml-2 space-y-2 border-l-2 border-amber-200 pl-3 dark:border-amber-900">
    <div className="flex flex-wrap items-center gap-2"><span className="text-xs text-slate-500">{path}</span><input aria-label={`Element name ${path}`} className={inputClass} value={node.name} onChange={(event) => onChange({ ...node, name: event.target.value })}/>{onDelete && <button className="rounded border px-2 py-1 text-xs text-rose-600" onClick={onDelete}>Remove element</button>}</div>
    {Object.entries(node.attributes).map(([key, value]) => <div key={key} className="flex flex-wrap items-center gap-2"><span className="text-xs">{key}</span><input aria-label={`Attribute ${key} at ${path}`} className={inputClass} value={value} onChange={(event) => onChange({ ...node, attributes: { ...node.attributes, [key]: event.target.value } })}/><button className="text-xs text-rose-600" onClick={() => { const attributes = { ...node.attributes }; delete attributes[key]; onChange({ ...node, attributes }); }}>Remove</button></div>)}
    <div className="flex flex-wrap items-center gap-2"><input aria-label={`New attribute name at ${path}`} className={inputClass} placeholder="attribute name" value={attributeName} onChange={(event) => setAttributeName(event.target.value)}/><button className="rounded border px-2 py-1 text-xs" onClick={() => { const key = attributeName.trim(); if (!key || !/^[A-Za-z_][\w.:-]*$/.test(key) || Object.hasOwn(node.attributes, key)) return; onChange({ ...node, attributes: { ...node.attributes, [key]: '' } }); setAttributeName(''); }}>+ Attribute</button></div>
    <label className="block text-xs">Text content<input aria-label={`Text content at ${path}`} className={inputClass + ' mt-1 w-full'} value={node.text} onChange={(event) => onChange({ ...node, text: event.target.value })}/></label>
    <div className="flex flex-wrap items-center gap-2"><input aria-label={`New child element name at ${path}`} className={inputClass} value={childName} onChange={(event) => setChildName(event.target.value)}/><button className="rounded border px-2 py-1 text-xs" onClick={() => { if (!/^[A-Za-z_][\w.:-]*$/.test(childName)) return; onChange({ ...node, children: [...node.children, { name: childName, attributes: {}, text: '', children: [] }] }); }}>+ Child element</button></div>
    {node.children.map((child, index) => <XmlNodeEditor key={index} node={child} path={`${path}/${child.name}[${index + 1}]`} onChange={(next) => onChange({ ...node, children: node.children.map((item, i) => i === index ? next : item) })} onDelete={() => onChange({ ...node, children: node.children.filter((_, i) => i !== index) })}/>)}
  </div>;
}
