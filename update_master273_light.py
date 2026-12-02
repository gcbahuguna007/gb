from artifact_tool import Blob,SpreadsheetFile
import os,time
src='/mnt/data/JGB_Master_Defect_Completion_Register_Phalit_v1.46.40.xlsx'
out='/mnt/data/JGB_Master_Defect_Completion_Register_Phalit_v1.46.41.xlsx'
t=time.monotonic();w=SpreadsheetFile.import_xlsx(Blob.load(src));print('imported',round(time.monotonic()-t,2),flush=True)
s=w.worksheets.get_item('Master_Issues')
ids=[r[0] for r in s.get_range('A2:A107').values]
for id,note in {'JGB-013':'Phase273 305 reviews, 258 advanced family gaps, 0 approved; 516/516 mjs tests.',
 'JGB-020':'Phase273 exact AND/OR/NOT literal source connector required; malicious AND-to-OR blocked.',
 'JGB-021':'Phase273 per AST leaf independent TRUE/FALSE/UNKNOWN, 9 new targeted tests.',
 'JGB-022':'Phase273 dignity/nakshatra/negative retrograde or combust literal source gate.'}.items():
 i=ids.index(id)+2
 s.get_range(f'K{i}').values=[['प्रगति में']]
 s.get_range(f'M{i}').values=[['v1.46.41 · Phase273']]
 s.get_range(f'N{i}').values=[[note]]
 print('Updated',id,flush=True)
ov=w.worksheets.get_item('Overview')
ov.get_range('A3').values=[['13-11-2026: 106 मूल मदें; 29 प्रगति में, 77 लंबित, 0 CLOSED; 516/516 .mjs सफल; Phase273 नियम-शाखा समीक्षा; 0 नए शास्त्रीय नियम सक्रिय']]
print('EXPORT START',round(time.monotonic()-t,2),flush=True)
SpreadsheetFile.export_xlsx(w).save(out)
print('DONE',os.path.getsize(out),round(time.monotonic()-t,2),flush=True)
