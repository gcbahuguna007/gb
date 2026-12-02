#!/usr/bin/env python3
"""Chromium offline smoke of the *real* standalone TS date-finder matching engine.

Compiles only panchangDateFinderEngine.ts to a temporary ES module, loads it
in Chromium, then runs its validation/matcher logic after network is disabled.
NO assertion about the React shell, Worker chunk caching, APK or Android Back.

Requires Python playwright, Chromium, Node and TypeScript (local or global).
No package.json/config modification and no web download.
"""
from __future__ import annotations
import argparse
import http.server
import json
from pathlib import Path
import shutil
import socketserver
import subprocess
import tempfile
import threading

ROOT=Path(__file__).resolve().parents[2]

def transpile(target:Path):
    local=ROOT/'node_modules/typescript'
    if local.exists(): tsdir=local
    else:
        path=shutil.which('tsc')
        if not path: raise RuntimeError('TypeScript unavailable')
        tsdir=Path(path).resolve().parents[1]
    node='''const fs=require('fs'); const ts=require(process.argv[1]);
const inFile=process.argv[2]; const outFile=process.argv[3];
const result=ts.transpileModule(fs.readFileSync(inFile,'utf8'),
 {compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022},reportDiagnostics:true,fileName:inFile});
const errors=(result.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error);
if(errors.length){for(const e of errors) process.stderr.write(ts.flattenDiagnosticMessageText(e.messageText,'\\n')+'\\n');process.exit(1)}
fs.writeFileSync(outFile,result.outputText);
'''
    subprocess.run(['node','-e',node,str(tsdir),str(ROOT/'src/engine/panchangDateFinderEngine.ts'),str(target)],check=True)

def browser_smoke(chromium_path=None):
    from playwright.sync_api import sync_playwright
    with tempfile.TemporaryDirectory(prefix='phase451_browser_') as directory:
        td=Path(directory)
        transpile(td/'finder.js')
        (td/'index.html').write_text('<!doctype html><meta charset="utf-8"><title>Independent finder engine smoke</title><script type="module">import * as finder from "./finder.js"; window.finder = finder; window.ready=true;</script>',encoding='utf-8')
        class Handler(http.server.SimpleHTTPRequestHandler):
            def __init__(self,*args,**kwargs): super().__init__(*args,directory=str(td),**kwargs)
            def log_message(self,*args): pass
        server=http.server.ThreadingHTTPServer(('127.0.0.1',0), Handler)
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        try:
            with sync_playwright() as pw:
                options={'headless':True,'args':['--no-sandbox']}
                if chromium_path: options['executable_path']=chromium_path
                browser=pw.chromium.launch(**options)
                try:
                    context=browser.new_context()
                    page=context.new_page()
                    page.goto('about:blank')
                    context.set_offline(True)
                    # Evaluate actual transpiled TS engine as blob module without network.
                    page.evaluate("""async (source) => {
                      const blob = new Blob([source], {type:'text/javascript'});
                      const url = URL.createObjectURL(blob);
                      try { window.finder = await import(url); } finally { URL.revokeObjectURL(url); }
                    }""", (td/'finder.js').read_text(encoding='utf-8'))
                    result=page.evaluate('''() => {
 const f=window.finder;
 const c={mode:'solar',englishDate:'',vikramSamvat:'',vikramTradition:'Chaitradi',
 solarMonth:'०',sauraPravishte:'१',solarConvention:'NorthIndiaPravishte',
 lunarMonth:'',lunarConvention:'Purnimanta',lunarMonthKind:'',paksha:'',tithi:'',tithiBasis:'sunrise',
 weekday:'',yearFrom:'२०२६',yearTo:'२०२६'};
 const now=Date.UTC(2026,3,14,1),next=now+86400000;
 const p={tithi:{number:27,hindiName:'द्वादशी',paksha:'Krishna',pakshaHindi:'कृष्ण पक्ष'},
 vara:{dayNumber:2,hindiName:'मंगलवार'},sunrise:'05:57',
 samvat:{vikramSamvat:2083,gujaratiVikramSamvat:2082,masaPurnimanta:'वैशाख',masaAmavasyanta:'चैत्र'},
 sauraVivaran:{conventions:{NorthIndiaPravishte:{sauraMasaIndex:0,sauraMasaHindi:'मेष',dayOfMonth:1}}},
 astronomicalTimestamps:{hinduSunriseObserved:true,sunriseObserved:true,nextSunriseObserved:true,
 sunsetObserved:true,hinduSunriseMs:now,nextSunriseMs:next,tithiEndMs:now+8640000,
 nextTithiEndMs:next+3600000,timezoneId:'Asia/Kolkata'}};
 const modes=['gregorian','solar','lunar','combined'];
 const windows=modes.map(mode=>{
   const cc={...c,mode,englishDate:mode==='gregorian'?'१४/०४/२०२६':'',...(mode==='lunar'?{tithi:'१२'}:{})};
   return {mode,days:f.resolveFinderWindow(cc,2026).totalDays};
 });
 return {
    offline:navigator.onLine===false,
    hindiDate:f.parseEnglishDate('१४/०४/२०२६'),
    windows,
    solarMatch:f.matchesFinderCriteria(p,c),
    wrongSolarMonth:f.matchesFinderCriteria(p,{...c,solarMonth:'१'}),
    sunriseIntervalMinutes:(f.getTithiOccurrences(p,c)[0].endUtcMs-now)/60000,
    noNetworkDependency:true
  };
}''')
                    assert result['offline'] is True
                    assert result['hindiDate']=='2026-04-14'
                    assert result['solarMatch'] is True and result['wrongSolarMonth'] is False
                    assert result['sunriseIntervalMinutes']==144
                    assert [x['days'] for x in result['windows']]==[1,365,365,365]
                    return {'pass':True,'scope':'Standalone real finder TS module, Chromium after network-off toggle','result':result,
                      'limitations':['Worker asset pre-cache not tested','React UI not executed','Android emulator/device not connected']}
                finally:browser.close()
        finally:
            server.shutdown();server.server_close()

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--chromium',default=shutil.which('chromium') or shutil.which('google-chrome'))
    ap.add_argument('--json',default=None); args=ap.parse_args()
    if not args.chromium:raise SystemExit('NOT_RUN: Chromium not available')
    try:result=browser_smoke(args.chromium)
    except ImportError:raise SystemExit('NOT_RUN: Python playwright not installed')
    if args.json:
        Path(args.json).write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(result,ensure_ascii=False,indent=2))

if __name__=='__main__':main()
