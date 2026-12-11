import { useMemo, useState } from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { ToolWorkspace } from '../../components/engine/ToolWorkspace';
import { DataTablePreview } from '../../components/data/DataTablePreview';
import { ADVANCED_CSV_MAX_BYTES, ADVANCED_CSV_MAX_ROWS, cleanDataset, exportDatasetCsv, exportDatasetSql, findDuplicateRows, filterDataset, normalizeDataset, parseJsonSafely, pivotDataset, profileDataset, validateXmlSafely, type AdvancedDataset } from '../../services/data/advancedDataService';
import { downloadBlob } from '../../services/fileService';
import type { ToolDefinition } from '../../types/tool';

type Mode = 'profile' | 'pivot' | 'chart' | 'duplicates' | 'clean' | 'json' | 'xml' | 'excel' | 'sqlite';
const buttonClass = 'rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800';
export default function AdvancedDataStudioTool({ tool }: { tool: ToolDefinition }) {
  const [dataset, setDataset] = useState<AdvancedDataset | null>(null);
  const [fileName, setFileName] = useState('');
  const [mode, setMode] = useState<Mode>('profile');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [groupCol, setGroupCol] = useState(0);
  const [valueCol, setValueCol] = useState(0);
  const [jsonText, setJsonText] = useState('{"customers":[{"id":"001","name":"Aarav"}]}');
  const [xmlText, setXmlText] = useState('<customers><customer id="001">Aarav</customer></customers>');
  const [resultText, setResultText] = useState('');
  const [excelSummary, setExcelSummary] = useState('');
  const [sqliteSummary, setSqliteSummary] = useState('');
  const [busy, setBusy] = useState(false);
  const profile = useMemo(() => dataset ? profileDataset(dataset) : [], [dataset]);
  const duplicates = useMemo(() => dataset ? findDuplicateRows(dataset) : { duplicateIndexes: [], duplicateCount: 0 }, [dataset]);
  const filteredRows = useMemo(() => dataset ? filterDataset(dataset, query) : [], [dataset, query]);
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
      setDataset(next); setFileName(file.name); setQuery(''); setMode('profile');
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
        const formulaCount = Object.values(sheet).filter((cell) => typeof cell === 'object' && cell !== null && 'f' in cell && Boolean((cell as XLSX.CellObject).f)).length;
        return { name, rows, formulaCount };
      });
      setExcelSummary(report.map((sheet) => `${sheet.name}: ${sheet.rows.length} rows · ${sheet.formulaCount} formulas`).join('\\n'));
      const first = report[0];
      if (first) setDataset(normalizeDataset(first.rows as unknown[][]));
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
      void file.slice(0, 16).arrayBuffer().then((buffer) => {
        const header = new TextDecoder().decode(buffer);
        setSqliteSummary(header.startsWith('SQLite format 3') ? 'Valid SQLite 3 file header detected. Query execution is not enabled in this build; the database is kept read-only and is not modified.' : 'Invalid SQLite file signature. Expected “SQLite format 3”.');
        setMode('sqlite'); setFileName(file.name);
      });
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
    {dataset && ['profile','pivot','duplicates','clean'].includes(mode) && <div className="flex flex-wrap gap-2"><button className={buttonClass} onClick={() => download(exportDatasetCsv(dataset), 'cleaned-data.csv', 'text/csv;charset=utf-8')}>Export safe CSV</button><button className={buttonClass} onClick={() => download(exportDatasetSql(dataset), 'data-export.sql', 'application/sql')}>Export SQL</button><button className={buttonClass} onClick={() => download(JSON.stringify(dataset.rows.map((row) => Object.fromEntries(dataset.headers.map((header, i) => [header, row[i]]))), null, 2), 'data.json', 'application/json')}>Export JSON</button><span className="self-center text-xs text-slate-500">{dataset.totalRows.toLocaleString()} source rows · {dataset.rows.length.toLocaleString()} loaded</span></div>}
    {mode === 'profile' && <section className="space-y-3"><h3 className="font-semibold">Column profile</h3>{dataset ? <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700"><table className="w-full text-left text-sm"><thead><tr>{['Column','Filled','Empty','Unique','Duplicates','Numeric','Min','Max','Average','Median'].map((h) => <th key={h} className="whitespace-nowrap p-2">{h}</th>)}</tr></thead><tbody>{profile.map((p) => <tr key={p.name} className="border-t border-slate-100 dark:border-slate-800">{[p.name,p.nonEmpty,p.empty,p.unique,p.duplicates,p.numericCount,p.min,p.max,p.average?.toFixed(2) ?? '—',p.median?.toFixed(2) ?? '—'].map((v,i)=><td key={i} className="whitespace-nowrap p-2">{v}</td>)}</tr>)}</tbody></table></div> : <p className="text-sm text-slate-500">Open a CSV or Excel file to profile its columns.</p>}</section>}
    {mode === 'pivot' && <section className="space-y-3"><h3 className="font-semibold">Pivot-style summary</h3>{dataset ? <><div className="flex flex-wrap gap-3"><label className="text-sm">Group by <select className="ml-2 rounded border p-2 dark:bg-slate-900" value={groupCol} onChange={(e)=>setGroupCol(Number(e.target.value))}>{dataset.headers.map((h,i)=><option key={i} value={i}>{h}</option>)}</select></label><label className="text-sm">Sum values <select className="ml-2 rounded border p-2 dark:bg-slate-900" value={valueCol} onChange={(e)=>setValueCol(Number(e.target.value))}>{dataset.headers.map((h,i)=><option key={i} value={i}>{h}</option>)}</select></label></div><div className="space-y-2">{pivot.map((p)=><div key={p.label} className="rounded-lg border p-3 text-sm dark:border-slate-700"><b>{p.label}</b><span className="ml-3 text-slate-500">{p.count} rows · sum {p.sum.toLocaleString()}</span><div className="mt-2 h-2 rounded bg-slate-100 dark:bg-slate-800"><div className="h-2 rounded bg-indigo-500" style={{width:`${Math.max(2,Math.min(100,p.count/Math.max(1,dataset.rows.length)*100))}%`}}/></div></div>)}</div></> : <p className="text-sm text-slate-500">Load a dataset first.</p>}</section>}
    {mode === 'chart' && <section className="space-y-3"><h3 className="font-semibold">CSV chart generator</h3>{dataset ? <><p className="text-sm text-slate-500">Choose columns in Pivot analysis; this chart visualizes the grouped sums.</p><div className="space-y-3">{pivot.slice(0,30).map((p)=><div key={p.label} className="grid grid-cols-[minmax(5rem,10rem)_1fr_auto] items-center gap-3 text-xs"><span className="truncate">{p.label}</span><div className="h-4 rounded bg-slate-100 dark:bg-slate-800"><div className="h-4 rounded bg-indigo-500" style={{width:Math.max(1,Math.abs(p.sum)/Math.max(1,...pivot.map((v)=>Math.abs(v.sum)))*100)+'%'}}/></div><b>{p.sum.toLocaleString()}</b></div>)}</div></> : <p className="text-sm text-slate-500">Load a dataset first.</p>}</section>}
    {mode === 'duplicates' && <section><h3 className="mb-2 font-semibold">Exact duplicate rows</h3><p className="text-sm text-slate-600 dark:text-slate-300">{duplicates.duplicateCount.toLocaleString()} duplicate rows found across loaded data.</p>{dataset && <button className={buttonClass+' mt-3'} onClick={()=>{const dup=new Set(duplicates.duplicateIndexes);setDataset({...dataset,rows:dataset.rows.filter((_,i)=>!dup.has(i)),totalRows:dataset.rows.length-dup.size});}}>Remove duplicates</button>}</section>}
    {mode === 'clean' && <section className="space-y-3"><h3 className="font-semibold">Search, filter & clean</h3><input className="w-full rounded-lg border p-3 dark:bg-slate-900" placeholder="Filter rows across all columns…" value={query} onChange={(e)=>setQuery(e.target.value)}/><p className="text-xs text-slate-500">{filteredRows.length.toLocaleString()} matching rows</p>{dataset && <button className={buttonClass} onClick={()=>setDataset(cleanDataset(dataset))}>Trim whitespace and remove empty rows</button>}{dataset && <DataTablePreview headers={dataset.headers} rows={filteredRows.slice(0,200)} defaultPageSize={25} caption="Filtered preview (first 200 rows)"/>}</section>}
    {mode === 'json' && <section className="space-y-3"><h3 className="font-semibold">JSON tree editor / formatter</h3><textarea className="min-h-56 w-full rounded-lg border p-3 font-mono text-sm dark:bg-slate-950" value={jsonText} onChange={(e)=>setJsonText(e.target.value)}/><button className={buttonClass} onClick={()=>{const result=parseJsonSafely(jsonText);setResultText(result.ok?result.formatted:result.error);}}>Validate & format JSON</button><button className={buttonClass} onClick={()=>{const parsed=parseJsonSafely(jsonText);if(!parsed.ok){setResultText(parsed.error);return;}const rows=Array.isArray(parsed.value)?parsed.value:[parsed.value];if(!rows.every((item)=>typeof item==='object'&&item!==null&&!Array.isArray(item))){setResultText('JSON to Excel requires an object or array of objects.');return;}const sheet=XLSX.utils.json_to_sheet(rows as Record<string,unknown>[]);const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,sheet,'Data');const bytes=XLSX.write(wb,{bookType:'xlsx',type:'array'});download(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),'json-export.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');setResultText('Excel workbook created.');}}>Export JSON to Excel</button><pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-3 text-xs text-emerald-300">{resultText}</pre></section>}
    {mode === 'xml' && <section className="space-y-3"><h3 className="font-semibold">XML tree validation</h3><textarea className="min-h-56 w-full rounded-lg border p-3 font-mono text-sm dark:bg-slate-950" value={xmlText} onChange={(e)=>setXmlText(e.target.value)}/><button className={buttonClass} onClick={()=>{const result=validateXmlSafely(xmlText);setResultText(result.ok?`Valid XML · root element: ${result.root}`:result.error);}}>Validate XML</button><p className="text-sm">{resultText}</p></section>}
    {mode === 'excel' && <section><h3 className="mb-2 font-semibold">Excel workbook inspection</h3><label className={buttonClass+' inline-block mb-3'}>Compare two Excel files<input className="hidden" type="file" accept=".xlsx,.xls" multiple onChange={(event)=>{const files=event.target.files;if(!files||files.length!==2){setError('Select exactly two Excel files.');return;}setBusy(true);void Promise.all(Array.from(files).map(async(file)=>{if(file.size>ADVANCED_CSV_MAX_BYTES)throw new Error('Each workbook must be 50 MB or smaller.');const wb=XLSX.read(await file.arrayBuffer(),{type:'array',bookVBA:false,cellFormula:true});const first=wb.SheetNames[0];if(!first)throw new Error('Workbook has no worksheet.');return {name:file.name,rows:XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[first],{header:1,raw:false,defval:''})};})).then(([a,b])=>{let diffs=0;const n=Math.max(a.rows.length,b.rows.length);for(let i=0;i<n;i++){if(JSON.stringify(a.rows[i]??[])!==JSON.stringify(b.rows[i]??[]))diffs++;}setExcelSummary('Comparison: '+a.name+' vs '+b.name+' · '+n+' row positions · '+diffs+' differing rows.');}).catch((err)=>setError(err instanceof Error?err.message:'Comparison failed.')).finally(()=>setBusy(false));}}/></label><p className="whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">{excelSummary || 'Upload an XLSX/XLS workbook to inspect worksheets and formula counts.'}</p><p className="mt-2 text-xs text-slate-500">Formulas are displayed as source text only; macros and formula execution are disabled.</p></section>}
    {mode === 'sqlite' && <section className="rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30"><h3 className="font-semibold">SQLite read-only inspection</h3><p className="mt-2 text-sm">{sqliteSummary || 'Upload a .db, .sqlite, or .sqlite3 file to inspect its signature.'}</p><p className="mt-2 text-xs text-slate-600 dark:text-slate-400">This release verifies the SQLite file signature only. A WASM SQL execution engine is not bundled yet, so query execution and table browsing are not advertised as available.</p></section>}
    {!dataset && ['pivot','chart','duplicates','clean'].includes(mode) && <p className="rounded-xl border border-dashed p-8 text-center text-sm text-slate-500">Upload a CSV or Excel workbook to begin.</p>}
  </div>}/>;
}
