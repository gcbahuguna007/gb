import test from 'node:test';
import assert from 'node:assert/strict';
import { parseIndiaGeoNames } from '../engine/indiaCityImport.ts';
const line=(id,name,cls='P',code='PPL',country='IN',lat='31.2',lon='75.5')=>[id,name,name,'',lat,lon,cls,code,country,'','23','01','','','50000','','Asia/Kolkata','2026-01-01',''].join('\t');
test('populated places parsed and country-filtered',()=>{const r=parseIndiaGeoNames([line('1','Nakodar'),line('2','Lahore','P','PPL','PK'),line('3','Punjab','A','ADM1')].join('\n'));assert.equal(r.length,1);assert.equal(r[0].name,'Nakodar');});
test('invalid coordinates rejected',()=>assert.equal(parseIndiaGeoNames([line('1','A'),line('2','B','P','PPL','IN','999','75')].join('\n')).length,1));
test('empty invalid file rejected',()=>assert.throws(()=>parseIndiaGeoNames('wrong')));
