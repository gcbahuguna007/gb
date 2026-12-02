let ts;
try { ts=require('typescript'); }
catch { ts=require('/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript'); } // local audit fallback

const fs=require('fs');
const files=['src/engine/panchangFinderPerformance.ts','src/engine/panchangDateFinder.worker.ts','src/components/PanchangDateFinder.tsx'];
let errors=0;
for (const file of files){
 const code=fs.readFileSync(file,'utf8');
 const kind=file.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS;
 const source=ts.createSourceFile(file,code,ts.ScriptTarget.Latest,true,kind);
 const out=ts.transpileModule(code,{fileName:file,reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}});
 const diagnostics=[...source.parseDiagnostics,...(out.diagnostics||[])].filter(d=>d.category===ts.DiagnosticCategory.Error);
 if(diagnostics.length){errors+=diagnostics.length;console.error('FAIL',file,diagnostics.map(d=>ts.flattenDiagnosticMessageText(d.messageText,'\n')));}
 else console.log('PASS',file);
}
if (errors)process.exit(1);
