import os,hashlib,re,json,collections
root=os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); ignore={'node_modules','dist','.git','.gradle','build'}
files=[]
for d,ds,fs in os.walk(root):
 ds[:]=[x for x in ds if x not in ignore]
 for f in fs:
  p=os.path.join(d,f); files.append(os.path.relpath(p,root))
hashes=collections.defaultdict(list)
for p in files:
 try:
  b=open(os.path.join(root,p),'rb').read();hashes[hashlib.sha256(b).hexdigest()].append(p)
 except:pass
exact=[x for x in hashes.values() if len(x)>1]
source=[p for p in files if p.endswith(('.ts','.tsx','.js','.jsx','.mjs','.cjs'))]
imports={};unresolved=[]; edges=[]
pat=re.compile(r'(?:import|export)\s+(?:[\s\S]{0,250}?\s+from\s*)?[\'\"]([^\'\"]+)[\'\"]|\bimport\s*\(\s*[\'\"]([^\'\"]+)[\'\"]\s*\)')
for p in source:
 s=open(os.path.join(root,p),encoding='utf-8',errors='replace').read(); refs=[]
 for m in pat.finditer(s):
  spec=m.group(1) or m.group(2)
  if spec.startswith('.'):
   base=os.path.normpath(os.path.join(os.path.dirname(p),spec)); opts=[base,base+'.ts',base+'.tsx',base+'.js',base+'.mjs',base+'/index.ts',base+'/index.tsx']
   found=next((o for o in opts if o in files),None)
   if found: edges.append((p,found))
   else: unresolved.append((p,spec))
  refs.append(spec)
 imports[p]=refs
incoming=collections.Counter(y for x,y in edges)
orphans=[p for p in source if p.startswith('src/') and incoming[p]==0 and not p.endswith(('.test.mjs','.test.ts'))]
report={'files':len(files),'source_files':len(source),'local_dependency_edges':len(edges),'exact_duplicate_groups':exact,'unresolved_relative_imports':unresolved[:100],'zero_incoming_source_candidates':orphans,'note':'Zero incoming imports do NOT establish dead code; entrypoints, workers, dynamic registration, and native references require manual review.'}
out=root+'/TECHNICAL_DEPENDENCY_AUDIT.json';open(out,'w').write(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps({k:(len(v) if isinstance(v,list) else v) for k,v in report.items() if k!='note'},indent=2));print('duplicates',exact[:8]);print('unresolved',unresolved[:10])
