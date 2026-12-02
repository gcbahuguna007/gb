from artifact_tool import Blob,SpreadsheetFile
import json,os,time
src='/mnt/data/JGB_Master_Defect_Completion_Register_Phalit_v1.46.40.xlsx'
out='/mnt/data/JGB_Master_Defect_Completion_Register_Phalit_v1.46.41.xlsx'
plan=json.load(open('/mnt/data/jgb_phase273_work/validation/PHASE273_305_LOGIC_SCOPE_PLAN.json',encoding='utf8'))
t=time.monotonic()
w=SpreadsheetFile.import_xlsx(Blob.load(src))
print('Imported',round(time.monotonic()-t,2),flush=True)
s=w.worksheets.get_item('Master_Issues')
ids=[item[0] for item in s.get_range('A2:A107').values]
assert len(ids)==106 and len(set(ids))==106
updates={
 'JGB-013':('v1.46.41 Phase273: 305 source-locked reviews; 258 clauses have additional advanced calculation-family markers, 0 new approved. 516/516 standalone tests.','305 मूल अंशों के पूरे शास्त्रीय अर्थ तथा बाकी 2,849 की स्वतंत्र समीक्षा लंबित।'),
 'JGB-020':('Phase273 requires literal source connector proof and exact anchor; original SHA remains pinned. Example AND-to-OR forgery rejected.','अर्थ-सटीक स्वतंत्र विशेषज्ञ स्वीकृति एवं वास्तविक कुंडली प्रमाण लंबित।'),
 'JGB-021':('Phase273 tests each AST leaf independently for true/false/unknown (3 per leaf); explicit AND/OR/NOT source word required; 9 targeted tests passed.','इन्हें शास्त्रीय अर्थ की अंतिम पुष्टि न मानें; भावेश/दृष्टि/दशा/वर्ग का उन्नत rule AST बाकी।'),
 'JGB-022':('Phase273 forbids unsupported negative combust/retrograde or dignity/nakshatra source claims; exceptions remain separate source proof; no new active rules.','व्याख्या और योगभंग के वास्तविक अपवादों का दो मानव समीक्षक व स्वतंत्र कुंडली प्रमाण अपेक्षित।'),
}
for id,(evidence,blocker) in updates.items():
 row=ids.index(id)+2
 old=s.get_range(f'N{row}').values[0][0] or ''
 s.get_range(f'K{row}').values=[['प्रगति में']]
 s.get_range(f'M{row}').values=[['v1.46.41 · Phase273 formal logic coverage review']]
 s.get_range(f'N{row}').values=[[(str(old)+' | '+evidence)[-2200:]]]
 s.get_range(f'Q{row}').values=[[blocker]]
 print('Updated',id,flush=True)
sh=w.worksheets.add('Phase273_Gaps')
rows=[['Source Clause','पृष्ठ','मूल SHA-256','उन्नत गणना शेष','मूल शब्द प्रमाण','हर शर्त T/F/?','वास्तविक कुंडली','स्वतंत्र शास्त्रीय अर्थ','स्वीकृत','सक्रिय']]
for row in plan['rows']:
 rows.append([row['clauseId'],row['page'],row['sourceTextSha256'],
  ', '.join(row['advancedScopeGaps']) or 'स्पष्ट उन्नत संकेत नहीं; पूर्ण अर्थ शेष',
  'PENDING','PENDING','PENDING','PENDING','नहीं','नहीं'])
assert len(rows)==306
sh.get_range('A1:J306').values=rows
sh.freeze_panes.freeze_rows(1)
sh.get_range('A1:J1').format={'fill':'#164E63','font':{'bold':True,'color':'#FFFFFF'},'row_height':28}
for col,width in [('A',31),('B',10),('C',59),('D',52),('E',24),('F',21),('G',22),('H',28),('I',15),('J',15)]:
 sh.get_range(f'{col}:{col}').format.column_width=width
sh.get_range('B2:B306').set_number_format('0')
ov=w.worksheets.get_item('Overview')
ov.get_range('A1').values=[['मास्टर कमी एवं सुधार रजिस्टर | JGB v1.46.41 — Phase273 गणनात्मक प्रमाण समीक्षा']]
ov.get_range('A3').values=[['13-11-2026: मूल 106 मदें · 29 प्रगति में · 77 लंबित · 0 पूर्ण-सत्यापित · 516/516 .mjs सफल · 305 सूत्र समीक्षा · 258 उन्नत गणना-संकेत · 0 नए स्वीकृत/सक्रिय']]
print('Exporting',round(time.monotonic()-t,2),flush=True)
SpreadsheetFile.export_xlsx(w).save(out)
print('EXPORTED',out,os.path.getsize(out),'seconds',round(time.monotonic()-t,2),flush=True)
