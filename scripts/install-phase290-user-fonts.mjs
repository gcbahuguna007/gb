/**
 * Phase290: install user-supplied OFL Vesper Libre / Sumana into an offline app.
 * Input: original ZIPs, obtained legally by the owner; no npm packages required.
 * Never silently download from the network or overwrite unrelated font assets.
 */
import { readFileSync, writeFileSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { validateFontBuffer } from './verify-phase285-fonts.mjs';

export const FONT_GROUPS = Object.freeze({
  vesper: { family: 'Vesper Libre', zipName: 'vesper-libre.zip', files: [
    'VesperLibre-Regular.ttf', 'VesperLibre-Medium.ttf', 'VesperLibre-Bold.ttf', 'VesperLibre-Heavy.ttf'
  ] },
  sumana: { family: 'Sumana', zipName: 'sumana.zip', files: [
    'Sumana-Regular.ttf', 'Sumana-Bold.ttf'
  ] }
});
const MAX_ARCHIVE = 12 * 1024 * 1024;
const MAX_FILE = 4 * 1024 * 1024;
const read16 = (b,p) => b.readUInt16LE(p);
const read32 = (b,p) => b.readUInt32LE(p);

function crc32(bytes) {
  let crc = 0xFFFFFFFF;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i=0; i<8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xEDB88320 : 0);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

/** Parse only explicitly allowed ZIP members from central directory. */
export function readSelectedZip(path, expectedNames) {
  const zip = readFileSync(path);
  if (zip.length > MAX_ARCHIVE) throw new Error('फ़ॉन्ट ZIP असामान्य रूप से बड़ा है');
  let eocd=-1;
  for (let i=zip.length-22; i>=Math.max(0,zip.length-65557); i--) {
    if (read32(zip,i)===0x06054b50 && i+22+read16(zip,i+20)===zip.length) { eocd=i; break; }
  }
  if (eocd<0) throw new Error('ZIP central directory नहीं मिला');
  if (read16(zip,eocd+4)!==0 || read16(zip,eocd+6)!==0) throw new Error('Multi-disk ZIP अनुमत नहीं');
  const count=read16(zip,eocd+10), offset=read32(zip,eocd+16), size=read32(zip,eocd+12);
  if (count > 100 || offset + size > eocd) throw new Error('ZIP directory आकार गलत है');
  const output = new Map(), expected = new Set(expectedNames);
  let p=offset;
  for(let i=0;i<count;i++) {
    if(p+46>zip.length || read32(zip,p)!==0x02014b50) throw new Error('ZIP में खराब file entry है');
    const flags=read16(zip,p+8), method=read16(zip,p+10), crc=read32(zip,p+16);
    const compressedSize=read32(zip,p+20), uncompressedSize=read32(zip,p+24);
    const nameLength=read16(zip,p+28), extraLength=read16(zip,p+30), commentLength=read16(zip,p+32);
    const localOffset=read32(zip,p+42);
    const next=p+46+nameLength+extraLength+commentLength;
    if(next>zip.length || next>offset+size) throw new Error('ZIP file entry सीमा से बाहर है');
    const name=zip.toString('utf8',p+46,p+46+nameLength);
    p=next;
    if(!expected.has(name)) continue;
    if(output.has(name)) throw new Error(`ZIP में duplicate: ${name}`);
    if(flags & 1 || (method!==0 && method!==8)) throw new Error(`${name}: unsupported encryption/compression`);
    if(compressedSize>MAX_FILE || uncompressedSize>MAX_FILE || compressedSize===0) throw new Error(`${name}: असंगत आकार`);
    if(localOffset+30>zip.length || read32(zip,localOffset)!==0x04034b50) throw new Error(`${name}: local header गलत`);
    const localNameLength=read16(zip,localOffset+26), localExtraLength=read16(zip,localOffset+28);
    const localName=zip.toString('utf8',localOffset+30,localOffset+30+localNameLength);
    if(name!==localName) throw new Error(`${name}: ZIP header filename mismatch`);
    const start=localOffset+30+localNameLength+localExtraLength;
    if(start+compressedSize>zip.length) throw new Error(`${name}: payload सीमा गलत`);
    const body=zip.subarray(start,start+compressedSize);
    const bytes=method===0 ? body : inflateRawSync(body,{maxOutputLength:MAX_FILE+1});
    if(bytes.length!==uncompressedSize || crc32(bytes)!==crc) throw new Error(`${name}: CRC/length mismatch`);
    output.set(name,Buffer.from(bytes));
  }
  for(const name of expected) if(!output.has(name)) throw new Error(`${basename(path)} में ${name} नहीं मिला`);
  return output;
}

/** Parse family name from the SFNT name table; reject renamed unrelated files. */
export function getFontFamily(bytes) {
  if(bytes.length<12) throw new Error('फ़ॉन्ट अधूरा है');
  const n=bytes.readUInt16BE(4);
  let nameTable = -1, nameLength=0;
  for(let i=0;i<n;i++) {
    const t=12+16*i;
    if(t+16>bytes.length) throw new Error('खराब SFNT table directory');
    if(bytes.toString('ascii',t,t+4)==='name') {
      nameTable=bytes.readUInt32BE(t+8); nameLength=bytes.readUInt32BE(t+12);
      break;
    }
  }
  if(nameTable<0 || nameTable+nameLength>bytes.length || nameLength<6) throw new Error('फ़ॉन्ट name table गलत है');
  const records=bytes.readUInt16BE(nameTable+2), storage=nameTable+bytes.readUInt16BE(nameTable+4);
  const names=[];
  for(let i=0;i<records;i++) {
    const t=nameTable+6+i*12;
    if(t+12>nameTable+nameLength) break;
    const platform=bytes.readUInt16BE(t), id=bytes.readUInt16BE(t+6);
    if(id!==1 && id!==16) continue;
    const length=bytes.readUInt16BE(t+8), offset=bytes.readUInt16BE(t+10), start=storage+offset;
    if(start+length>nameTable+nameLength) continue;
    let value='';
    if(platform===0 || platform===3) {
      if(length%2) continue;
      const chars=[];
      for(let at=start;at<start+length;at+=2) chars.push(bytes.readUInt16BE(at));
      value=String.fromCharCode(...chars);
    } else if(platform===1) value=bytes.toString('latin1',start,start+length);
    else continue;
    // Some original Vesper font Windows nameID=1 records append a style;
    // prefer typographic family or Macintosh family name when present.
    const rank=id===16 ? 0 : platform===1 ? 1 : platform===0 ? 2 : 3;
    if(value) names.push({rank,value});
  }
  names.sort((a,b)=>a.rank-b.rank);
  if(names.length) return names[0].value;
  throw new Error('Font family metadata अनुपस्थित');
}

export function inspectFontArchives(vesperZip, sumanaZip) {
  const jobs=[['vesper',vesperZip],['sumana',sumanaZip]];
  const assets=[];
  for(const [key,zipPath] of jobs) {
    const spec=FONT_GROUPS[key];
    const zip=readSelectedZip(zipPath,[...spec.files,'OFL.txt']);
    const license=zip.get('OFL.txt').toString('utf8');
    if(!license.includes('SIL OPEN FONT LICENSE Version 1.1')) throw new Error(`${spec.family}: OFL लाइसेंस अनुपस्थित`);
    for(const name of spec.files) {
      const bytes=zip.get(name);
      const issue=validateFontBuffer(name,bytes);
      if(issue) throw new Error(issue);
      const family=getFontFamily(bytes);
      if(family!==spec.family) throw new Error(`${name}: परिवार ${family}, अपेक्षित ${spec.family}`);
      assets.push({ name, bytes, sha256:createHash('sha256').update(bytes).digest('hex') });
    }
  }
  return assets;
}

export function installUserFonts(projectRoot, vesperZip, sumanaZip) {
  const assets=inspectFontArchives(vesperZip,sumanaZip); // validate all before copying any
  const out=resolve(projectRoot,'public/assets/fonts');
  mkdirSync(out,{recursive:true});
  for(const asset of assets) {
    const target=resolve(out,asset.name), temp=target+'.phase290-tmp';
    try { writeFileSync(temp,asset.bytes,{flag:'w'}); renameSync(temp,target); }
    catch(err) { rmSync(temp,{force:true}); throw err; }
  }
  return assets.map(({name,sha256})=>({name,sha256}));
}

if(process.argv[1] && resolve(process.argv[1])===resolve(fileURLToPath(import.meta.url))) {
  const [vesperZip,sumanaZip]=process.argv.slice(2);
  if(!vesperZip || !sumanaZip) {
    console.error('उपयोग: npm run install:user-fonts -- "C:\\fonts\\vesper-libre.zip" "C:\\fonts\\sumana.zip"');
    process.exitCode=2;
  } else {
    try {
      const installed=installUserFonts(process.cwd(),resolve(vesperZip),resolve(sumanaZip));
      console.log(`${installed.length} सत्यापित फ़ॉन्ट लोकल ऐप assets में जोड़े गए।`);
      for(const item of installed) console.log(` ${item.name} SHA-256 ${item.sha256}`);
    } catch(err) { console.error(`फ़ॉन्ट इंस्टॉलेशन असफल: ${err.message}`); process.exitCode=1; }
  }
}
