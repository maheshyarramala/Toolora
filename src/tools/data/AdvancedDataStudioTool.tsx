import { useEffect, useMemo, useState } from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { DataTablePreview } from '../../components/data/DataTablePreview';
import { ADVANCED_CSV_MAX_BYTES, ADVANCED_CSV_MAX_ROWS, cleanDataset, exportDatasetCsv, exportDatasetSql, findDuplicateRows, filterDataset, normalizeDataset, parseJsonSafely, pivotDataset, profileDataset, type AdvancedDataset } from '../../services/data/advancedDataService';
import { downloadBlob } from '../../services/fileService';
import type { ToolDefinition } from '../../types/tool';
import { JsonTreeEditor, XmlTreeEditor, parseXmlTree, serializeXmlTree, type JsonValue, type XmlNode } from './DataTreeEditors';
import { openSqliteReadOnly, runReadOnlySql, type SqliteQueryResult, type SqliteSession } from '../../services/data/sqliteWasmService';

type Mode = 'profile' | 'pivot' | 'chart' | 'duplicates' | 'clean' | 'json' | 'xml' | 'excel' | 'sqlite';
const buttonClass = 'rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800';
export default function AdvancedDataStudioTool({ tool }: { tool: ToolDefinition }) {
  const [dataset, setDataset] = useState<AdvancedDataset | null>(null);
  const [fileName, setFileName] = useState('');
  const [mode, setMode] = useState<Mode>('profile');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filterColumn, setFilterColumn] = useState(-1);
  const [sortColumn, setSortColumn] = useState(-1);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [groupCol, setGroupCol] = useState(0);
  const [valueCol, setValueCol] = useState(0);
  const [jsonText, setJsonText] = useState('{"customers":[{"id":"001","name":"Aarav"}]}');
  const [xmlText, setXmlText] = useState('<customers><customer id="001">Aarav</customer></customers>');
  const [resultText, setResultText] = useState('');
  const [excelSummary, setExcelSummary] = useState('');
  const [sqliteSummary, setSqliteSummary] = useState('');
  const [jsonTreeValue, setJsonTreeValue] = useState<JsonValue | null>(null);
  const [jsonTreeLoaded, setJsonTreeLoaded] = useState(false);
  const [xmlTreeValue, setXmlTreeValue] = useState<XmlNode | null>(null);
  const [sqliteDatabase, setSqliteDatabase] = useState<SqliteSession | null>(null);
  const [sqliteTables, setSqliteTables] = useState<string[]>([]);
  const [sqlQuery, setSqlQuery] = useState('SELECT name FROM sqlite_master WHERE type = \'table\' ORDER BY name;');
  const [sqlResults, setSqlResults] = useState<SqliteQueryResult>([]);
  const [sqlError, setSqlError] = useState('');
  const [excelSheets, setExcelSheets] = useState<Array<{ name: string; rows: unknown[][]; formulas: Array<{ cell: string; formula: string; value: string }> }>>([]);
  const [excelComparison, setExcelComparison] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => () => { sqliteDatabase?.worker.terminate(); }, [sqliteDatabase]);
  const profile = useMemo(() => dataset ? profileDataset(dataset) : [], [dataset]);
  const duplicates = useMemo(() => dataset ? findDuplicateRows(dataset) : { duplicateIndexes: [], duplicateCount: 0 }, [dataset]);
  const filteredRows = useMemo(() => dataset ? filterDataset(dataset, query, filterColumn, sortColumn, sortDirection) : [], [dataset, query, filterColumn, sortColumn, sortDirection]);
  const pivot = useMemo(() => dataset ? pivotDataset(dataset, groupCol, valueCol) : [], [dataset, groupCol, valueCol]);

  const loadCsv = async (file: File) => {
    setError(''); setBusy(true);
    try {
      if (file.size > ADVANCED_CSV_MAX_BYTES) throw new Error('This CSV exceeds the 50 MB safety limit. Split it into smaller files.');
      // PapaParse's worker mode keeps parsing off the UI thread. Only a capped row window is retained.
      const parsed = await new Promise<string[][]>((resolve, reject) => {
        const retained: string[][] = [];
        let stoppedAtLimit = false;
        Papa.parse<string[]>(file, {
          worker: true, skipEmptyLines: 'greedy', dynamicTyping: false,
          step: (result, parser) => {
            retained.push(result.data);
            if (retained.length >= ADVANCED_CSV_MAX_ROWS + 2) {
              stoppedAtLimit = true;
              parser.abort();
            }
          },
          complete: () => resolve(retained),
          error: (err) => reject(err),
        });
        void stoppedAtLimit;
      });
      const next = normalizeDataset(parsed, ADVANCED_CSV_MAX_ROWS);
      if (!next.headers.length) throw new Error('No columns were detected in this file.');
      setDataset(next); setFileName(file.name); setQuery(''); setFilterColumn(-1); setSortColumn(-1); setSortDirection('asc'); setMode('profile');
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to read this file.'); }
    finally { setBusy(false); }
  };

  const loadExcel = async (file: File) => {
    setError(''); setBusy(true);
    try {
      if (file.size > ADVANCED_CSV_MAX_BYTES) throw new Error('Workbook exceeds the 50 MB safety limit.');
      const bytes = await file.arrayBuffer();
      const workbook = XLSX.read(bytes, { type: 'array', bookVBA: false, cellFormula: true, cellHTML: false, cellNF: false });
      const report = workbook.SheetNames.map((name) => {
        const sheet = workbook.Sheets[name];
        const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: '' });
        const formulas = Object.entries(sheet).flatMap(([cell, value]) => {
          if (!value || typeof value !== 'object' || !('f' in value) || !value.f) return [];
          const typed = value as XLSX.CellObject;
          return [{ cell, formula: String(typed.f), value: String(typed.v ?? '') }];
        });
        return { name, rows, formulas };
      });
      setExcelSheets(report);
      setExcelSummary(report.map((sheet) => `${sheet.name}: ${sheet.rows.length} rows · ${sheet.formulas.length} formulas`).join('\\n'));
      const first = report[0];
      if (first) { setDataset(normalizeDataset(first.rows)); setFilterColumn(-1); setSortColumn(-1); setSortDirection('asc'); }
      setFileName(file.name); setMode('excel');
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to inspect workbook.'); }
    finally { setBusy(false); }
  };

  const handleFile = (file?: File) => {
    if (!file) return;
    const name = file.name.toLowerCase();
    if (name.endsWith('.csv') || name.endsWith('.tsv') || name.endsWith('.txt')) void loadCsv(file);
    else if (name.endsWith('.xlsx') || name.endsWith('.xls')) void loadExcel(file);
    else if (name.endsWith('.json')) { if (file.size > ADVANCED_CSV_MAX_BYTES) { setError('JSON file exceeds the 50 MB safety limit.'); return; } void file.text().then((text) => { setJsonText(text); setMode('json'); setFileName(file.name); }); }
    else if (name.endsWith('.xml')) { if (file.size > ADVANCED_CSV_MAX_BYTES) { setError('XML file exceeds the 50 MB safety limit.'); return; } void file.text().then((text) => { setXmlText(text); setMode('xml'); setFileName(file.name); }); }
    else if (name.endsWith('.db') || name.endsWith('.sqlite') || name.endsWith('.sqlite3')) {
      setBusy(true); setSqlError(''); setSqlResults([]);
      void openSqliteReadOnly(file).then((session) => {
        setSqliteDatabase(session); setSqliteTables(session.tables);
        setSqliteSummary(`Opened SQLite 3 database in read-only workspace · ${session.tables.length} tables found.`);
        setMode('sqlite'); setFileName(file.name);
      }).catch((err) => setError(err instanceof Error ? err.message : 'Unable to open SQLite database.'))
        .finally(() => setBusy(false));
    } else setError('Unsupported file type. Choose CSV, TSV, JSON, XML, XLSX, XLS, or SQLite.');
  };

  const download = (content: string, name: string, mime: string) => {
    downloadBlob(new Blob([content], { type: mime }), name);
  };

  return <ToolWorkspace tool={tool} workspaceOverride={<div className="space-y-5">
    <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-semibold text-slate-900 dark:text-white">Advanced Data Studio</h2><p className="text-sm text-slate-500">Local data workspace · CSV up to 50 MB · maximum 100,000 retained rows</p></div>
        <label className={buttonClass}>Open data file<input className="hidden" type="file" accept=".csv,.tsv,.txt,.json,.xml,.xlsx,.xls,.db,.sqlite,.sqlite3" onChange={(event) => handleFile(event.target.files?.[0])}/></label>
      </div>
      {fileName && <p className="mt-3 text-xs text-slate-500">Loaded: {fileName}</p>}
      {busy && <p className="mt-3 text-sm text-indigo-600">Processing in the background…</p>}
      {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    </section>
    <nav className="flex flex-wrap gap-2">{(['profile','pivot','chart','duplicates','clean','json','xml','excel','sqlite'] as Mode[]).map((item) => <button key={item} className={buttonClass + (mode === item ? ' border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950' : '')} onClick={() => setMode(item)}>{({profile:'Profiler & stats',pivot:'Pivot analysis',chart:'CSV charts',duplicates:'Duplicates',clean:'Filter & clean',json:'JSON tree',xml:'XML tree',excel:'Excel tools',sqlite:'SQLite viewer'})[item]}</button>)}</nav>
    {dataset && ['profile','pivot','chart','duplicates','clean','excel'].includes(mode) && <div className="flex flex-wrap gap-2"><button className={buttonClass} onClick={() => download(exportDatasetCsv(dataset), 'cleaned-data.csv', 'text/csv;charset=utf-8')}>Export safe CSV</button><button className={buttonClass} onClick={() => download(exportDatasetSql(dataset), 'data-export.sql', 'application/sql')}>Export SQL</button><button className={buttonClass} onClick={() => download(JSON.stringify(dataset.rows.map((row) => Object.fromEntries(dataset.headers.map((header, i) => [header, row[i]]))), null, 2), 'data.json', 'application/json')}>Export JSON</button><span className="self-center text-xs text-slate-500">{dataset.totalRows.toLocaleString()} source rows · {dataset.rows.length.toLocaleString()} loaded</span></div>}
    {mode === 'profile' && <section className="space-y-3"><h3 className="font-semibold">Column profile</h3>{dataset ? <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700"><table className="w-full text-left text-sm"><thead><tr>{['Column','Filled','Empty','Unique','Duplicates','Numeric','Min','Max','Average','Median'].map((h) => <th key={h} className="whitespace-nowrap p-2">{h}</th>)}</tr></thead><tbody>{profile.map((p) => <tr key={p.name} className="border-t border-slate-100 dark:border-slate-800">{[p.name,p.nonEmpty,p.empty,p.unique,p.duplicates,p.numericCount,p.min,p.max,p.average?.toFixed(2) ?? '—',p.median?.toFixed(2) ?? '—'].map((v,i)=><td key={i} className="whitespace-nowrap p-2">{v}</td>)}</tr>)}</tbody></table></div> : <p className="text-sm text-slate-500">Open a CSV or Excel file to profile its columns.</p>}</section>}
    {mode === 'pivot' && <section className="space-y-3"><h3 className="font-semibold">Pivot-style summary</h3>{dataset ? <><div className="flex flex-wrap gap-3"><label className="text-sm">Group by <select className="ml-2 rounded border p-2 dark:bg-slate-900" value={groupCol} onChange={(e)=>setGroupCol(Number(e.target.value))}>{dataset.headers.map((h,i)=><option key={i} value={i}>{h}</option>)}</select></label><label className="text-sm">Sum values <select className="ml-2 rounded border p-2 dark:bg-slate-900" value={valueCol} onChange={(e)=>setValueCol(Number(e.target.value))}>{dataset.headers.map((h,i)=><option key={i} value={i}>{h}</option>)}</select></label></div><div className="space-y-2">{pivot.map((p)=><div key={p.label} className="rounded-lg border p-3 text-sm dark:border-slate-700"><b>{p.label}</b><span className="ml-3 text-slate-500">{p.count} rows · sum {p.sum.toLocaleString()}</span><div className="mt-2 h-2 rounded bg-slate-100 dark:bg-slate-800"><div className="h-2 rounded bg-indigo-500" style={{width:`${Math.max(2,Math.min(100,p.count/Math.max(1,dataset.rows.length)*100))}%`}}/></div></div>)}</div></> : <p className="text-sm text-slate-500">Load a dataset first.</p>}</section>}
    {mode === 'chart' && <section className="space-y-3"><h3 className="font-semibold">CSV chart generator</h3>{dataset ? <><p className="text-sm text-slate-500">Choose columns in Pivot analysis; this chart visualizes the grouped sums.</p><div className="space-y-3">{pivot.slice(0,30).map((p)=><div key={p.label} className="grid grid-cols-[minmax(5rem,10rem)_1fr_auto] items-center gap-3 text-xs"><span className="truncate">{p.label}</span><div className="h-4 rounded bg-slate-100 dark:bg-slate-800"><div className="h-4 rounded bg-indigo-500" style={{width:Math.max(1,Math.abs(p.sum)/Math.max(1,...pivot.map((v)=>Math.abs(v.sum)))*100)+'%'}}/></div><b>{p.sum.toLocaleString()}</b></div>)}</div></> : <p className="text-sm text-slate-500">Load a dataset first.</p>}</section>}
    {mode === 'duplicates' && <section><h3 className="mb-2 font-semibold">Exact duplicate rows</h3><p className="text-sm text-slate-600 dark:text-slate-300">{duplicates.duplicateCount.toLocaleString()} duplicate rows found across loaded data.</p>{dataset && <button className={buttonClass+' mt-3'} onClick={()=>{const dup=new Set(duplicates.duplicateIndexes);setDataset({...dataset,rows:dataset.rows.filter((_,i)=>!dup.has(i)),totalRows:dataset.rows.length-dup.size});}}>Remove duplicates</button>}</section>}
    {mode === 'clean' && <section className="space-y-3"><h3 className="font-semibold">Search, filter & clean</h3><input className="w-full rounded-lg border p-3 dark:bg-slate-900" placeholder="Filter rows…" value={query} onChange={(e)=>setQuery(e.target.value)}/>{dataset && <div className="flex flex-wrap gap-2"><label className="text-xs">Search column <select className="ml-1 rounded border p-2 dark:bg-slate-900" value={filterColumn} onChange={(e)=>setFilterColumn(Number(e.target.value))}><option value={-1}>All columns</option>{dataset.headers.map((h,i)=><option key={i} value={i}>{h}</option>)}</select></label><label className="text-xs">Sort by <select className="ml-1 rounded border p-2 dark:bg-slate-900" value={sortColumn} onChange={(e)=>setSortColumn(Number(e.target.value))}><option value={-1}>Original order</option>{dataset.headers.map((h,i)=><option key={i} value={i}>{h}</option>)}</select></label><select aria-label="Sort direction" className="rounded border p-2 text-xs dark:bg-slate-900" value={sortDirection} onChange={(e)=>setSortDirection(e.target.value as 'asc'|'desc')}><option value="asc">Ascending</option><option value="desc">Descending</option></select></div>}<p className="text-xs text-slate-500">{filteredRows.length.toLocaleString()} matching rows</p>{dataset && <button className={buttonClass} onClick={()=>setDataset(cleanDataset(dataset))}>Trim whitespace and remove empty rows</button>}{dataset && <DataTablePreview headers={dataset.headers} rows={filteredRows.slice(0,200)} defaultPageSize={25} caption="Filtered preview (first 200 rows)"/>}</section>}
    {mode === 'json' && <section className="space-y-3"><h3 className="font-semibold">JSON tree editor</h3><textarea aria-label="JSON source" className="min-h-48 w-full rounded-lg border p-3 font-mono text-sm dark:bg-slate-950" value={jsonText} onChange={(e)=>{setJsonText(e.target.value);setJsonTreeValue(null);setJsonTreeLoaded(false);}}/><div className="flex flex-wrap gap-2"><button className={buttonClass} onClick={()=>{const parsed=parseJsonSafely(jsonText);if(!parsed.ok){setError(parsed.error);return;}setError('');setJsonText(parsed.formatted);setJsonTreeValue(parsed.value as JsonValue);setJsonTreeLoaded(true);}}>Parse & open tree</button><button className={buttonClass} onClick={()=>{const parsed=parseJsonSafely(jsonText);if(!parsed.ok){setError(parsed.error);return;}const rows=Array.isArray(parsed.value)?parsed.value:[parsed.value];if(!rows.every((item)=>typeof item==='object'&&item!==null&&!Array.isArray(item))){setError('JSON to Excel requires an object or array of objects.');return;}const sheet=XLSX.utils.json_to_sheet(rows as Record<string,unknown>[]);const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,sheet,'Data');const bytes=XLSX.write(wb,{bookType:'xlsx',type:'array'});downloadBlob(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),'json-export.xlsx');setError('');}}>Export JSON to Excel</button><button className={buttonClass} onClick={()=>{const parsed=parseJsonSafely(jsonText);if(!parsed.ok){setError(parsed.error);return;}download(JSON.stringify(parsed.value,null,2),'formatted.json','application/json');}}>Download JSON</button></div>{jsonTreeLoaded && <JsonTreeEditor value={jsonTreeValue} onChange={(next)=>{setJsonTreeValue(next);setJsonText(JSON.stringify(next,null,2));}}/>}<pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-3 text-xs text-emerald-300">{resultText}</pre></section>}
    {mode === 'xml' && <section className="space-y-3"><h3 className="font-semibold">XML tree editor</h3><textarea aria-label="XML source" className="min-h-48 w-full rounded-lg border p-3 font-mono text-sm dark:bg-slate-950" value={xmlText} onChange={(e)=>{setXmlText(e.target.value);setXmlTreeValue(null);}}/><div className="flex flex-wrap gap-2"><button className={buttonClass} onClick={()=>{try{const tree=parseXmlTree(xmlText);setXmlTreeValue(tree);setError('');setResultText('XML parsed successfully. Edit the tree below.');}catch(err){setError(err instanceof Error?err.message:'Invalid XML.');}}}>Parse & open tree</button><button className={buttonClass} onClick={()=>{try{const tree=xmlTreeValue ?? parseXmlTree(xmlText);const serialized='<?xml version="1.0" encoding="UTF-8"?>\\n'+serializeXmlTree(tree);setXmlText(serialized);setXmlTreeValue(tree);setError('');download(serialized,'edited.xml','application/xml');}catch(err){setError(err instanceof Error?err.message:'Unable to serialize XML.');}}}>Apply & download XML</button></div>{xmlTreeValue && <XmlTreeEditor node={xmlTreeValue} onChange={(next)=>{setXmlTreeValue(next);try{setXmlText(serializeXmlTree(next));}catch{ /* Show invalid names in the tree until corrected. */ }}}/>}<p className="text-xs text-slate-500">DOCTYPE and entity declarations are blocked. Comments, processing instructions, and XML declarations are not preserved by tree editing.</p></section>}
    {mode === 'excel' && <section className="space-y-3"><h3 className="font-semibold">Excel workbook studio</h3><p className="whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">{excelSummary || 'Upload an XLSX/XLS workbook to inspect worksheets and formulas.'}</p><div className="flex flex-wrap gap-2"><button className={buttonClass} disabled={!excelSheets.length} onClick={()=>{const output=Object.fromEntries(excelSheets.map((sheet)=>[sheet.name,sheet.rows]));download(JSON.stringify(output,null,2),'workbook-sheets.json','application/json');}}>Export all sheets to JSON</button><button className={buttonClass} disabled={!excelSheets.length} onClick={()=>{const rows=excelSheets.flatMap((sheet)=>sheet.rows.map((row,index)=>({sheet:sheet.name,row:index+1,values:row})));download(JSON.stringify(rows,null,2),'workbook-rows.json','application/json');}}>Export rows to JSON</button></div>{excelSheets.map((sheet)=><details key={sheet.name} className="rounded-lg border p-3 dark:border-slate-700"><summary className="cursor-pointer text-sm font-semibold">{sheet.name} · {sheet.rows.length} rows · {sheet.formulas.length} formulas</summary><div className="mt-3 overflow-x-auto"><DataTablePreview headers={(sheet.rows[0]??[]).map((v,i)=>String(v||`Column ${i+1}`))} rows={sheet.rows.slice(1,101).map((row)=>row.map((v)=>String(v??'')))} defaultPageSize={10} caption={`Preview: ${sheet.name} (first 100 rows)`}/></div>{sheet.formulas.length>0 && <div className="mt-3 max-h-52 overflow-auto text-xs"><h4 className="mb-2 font-semibold">Formula inspection (not executed by Toolora)</h4>{sheet.formulas.map((f)=><div key={f.cell} className="grid grid-cols-[5rem_1fr] gap-2 border-t py-1"><b>{f.cell}</b><span className="break-all font-mono">={f.formula} <span className="text-slate-500">· cached value: {f.value}</span></span></div>)}</div>}</details>)}<div className="space-y-2"><h4 className="font-semibold">Compare two workbooks (all matching sheet names)</h4><label className={buttonClass+' inline-block'}>Choose two Excel files<input className="hidden" type="file" accept=".xlsx,.xls" multiple onChange={(event)=>{const files=event.target.files;if(!files||files.length!==2){setError('Select exactly two Excel files.');return;}setBusy(true);setError('');void Promise.all(Array.from(files).map(async(file)=>{if(file.size>ADVANCED_CSV_MAX_BYTES)throw new Error('Each workbook must be 50 MB or smaller.');const wb=XLSX.read(await file.arrayBuffer(),{type:'array',bookVBA:false,cellFormula:true});return {name:file.name,sheets:Object.fromEntries(wb.SheetNames.map((name)=>{const sheet=wb.Sheets[name];const rows=XLSX.utils.sheet_to_json<unknown[]>(sheet,{header:1,raw:false,defval:''});const formulas=Object.entries(sheet).filter(([,cell])=>!!cell&&typeof cell==='object'&&'f' in cell&&Boolean((cell as XLSX.CellObject).f)).length;return [name,{rows,formulas}];}))};})).then(([a,b])=>{const names=[...new Set([...Object.keys(a.sheets),...Object.keys(b.sheets)])].sort();const report=names.map((name)=>{const left=a.sheets[name];const right=b.sheets[name];if(!left||!right)return `${name}: sheet exists only in ${left?a.name:b.name}`;const max=Math.max(left.rows.length,right.rows.length);let diff=0;for(let i=0;i<max;i++)if(JSON.stringify(left.rows[i]??[])!==JSON.stringify(right.rows[i]??[]))diff++;return `${name}: ${diff} differing row positions · formulas ${left.formulas} vs ${right.formulas}`;});setExcelComparison(`${a.name} vs ${b.name}\\n${report.join('\\n')}`);}).catch((err)=>setError(err instanceof Error?err.message:'Comparison failed.')).finally(()=>setBusy(false));}}/></label>{excelComparison&&<pre className="whitespace-pre-wrap rounded-lg bg-slate-950 p-3 text-xs text-emerald-300">{excelComparison}</pre>}</div><p className="text-xs text-slate-500">Formulas are inspected as source text and cached values only. VBA macros and formula execution are disabled. Workbook files are limited to 50 MB each.</p></section>}
    {mode === 'sqlite' && <section className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"><h3 className="font-semibold">SQLite database viewer & read-only query runner</h3><p className="text-sm text-slate-600 dark:text-slate-300">{sqliteSummary || 'Open a SQLite database to list tables and query it.'}</p>{sqliteDatabase ? <><div className="flex flex-wrap gap-2">{sqliteTables.map((table)=><button key={table} className={buttonClass} onClick={()=>{setSqlQuery(`SELECT * FROM "${table.replace(/"/g,'""')}" LIMIT 100;`);setSqlError('');}}>{table}</button>)}</div><label className="block text-sm font-medium">SQL query<textarea aria-label="SQL query" className="mt-1 min-h-28 w-full rounded-lg border p-3 font-mono text-sm dark:bg-slate-950" value={sqlQuery} onChange={(event)=>setSqlQuery(event.target.value)}/></label><div className="flex flex-wrap gap-2"><button className={buttonClass} disabled={busy} onClick={()=>{setBusy(true);void runReadOnlySql(sqliteDatabase,sqlQuery).then((results)=>{setSqlResults(results);setSqlError('');}).catch((err)=>{setSqlError(err instanceof Error?err.message:'Query failed.');setSqlResults([]);}).finally(()=>setBusy(false));}}>Run read-only query</button><button className={buttonClass} onClick={()=>{setSqliteDatabase(null);setSqliteTables([]);setSqlResults([]);setSqliteSummary('Database closed.');}}>Close database</button></div>{sqlError&&<p role="alert" className="rounded bg-rose-50 p-3 text-sm text-rose-700">{sqlError}</p>}{sqlResults.map((result,index)=><div key={index} className="overflow-x-auto"><p className="mb-2 text-xs text-slate-500">{result.truncated?'1,000+ rows · displaying first 1,000':`${result.totalRows.toLocaleString()} rows returned`}</p><table className="w-full border-collapse text-left text-xs"><thead><tr>{result.columns.map((column,i)=><th key={i} className="border p-2">{column}</th>)}</tr></thead><tbody>{result.rows.map((row,i)=><tr key={i}>{row.map((value,j)=><td key={j} className="max-w-64 break-all border p-2">{value===null?'NULL':String(value)}</td>)}</tr>)}</tbody></table></div>)}</> : <p className="text-sm text-slate-500">Choose a .db, .sqlite, or .sqlite3 file. The SQLite WebAssembly runtime is loaded on demand in a dedicated worker from a pinned public CDN; database contents remain in your browser.</p>}<p className="text-xs text-slate-500">Read-only safety: only SELECT, WITH, EXPLAIN and approved inspection PRAGMAs are allowed. Writes and schema changes are blocked. Queries run in a dedicated worker to keep the interface responsive. Results are capped at 1,000 rows per result set. Database size limit: 50 MB.</p></section>}
    {!dataset && ['pivot','chart','duplicates','clean'].includes(mode) && <p className="rounded-xl border border-dashed p-8 text-center text-sm text-slate-500">Upload a CSV or Excel workbook to begin.</p>}
  </div>}/>;
}
