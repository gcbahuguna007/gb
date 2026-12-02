/** Offline HarfBuzz adapter contract. Register only an actual WASM-backed implementation. */
export interface ShapedGlyph { id:number; cluster:number; xAdvance:number; yAdvance:number; xOffset:number; yOffset:number }
export interface ShapedRun { glyphs:ShapedGlyph[]; unitsPerEm:number; source:string }
export interface HarfBuzzPdfAdapter {
 readonly engine:'harfbuzz-wasm';
 shape(text:string,font:Uint8Array):Promise<ShapedRun>;
}
let adapter:HarfBuzzPdfAdapter|undefined;
export function registerHarfBuzzPdfAdapter(value:HarfBuzzPdfAdapter):void {
 if(value?.engine!=='harfbuzz-wasm'||typeof value.shape!=='function')throw Error('A real HarfBuzz WASM adapter is required');
 adapter=value;
}
export function isHarfBuzzPdfReady():boolean{return !!adapter;}
export async function shapePdfText(text:string,font:Uint8Array):Promise<ShapedRun> {
 if(!adapter)throw Error('HarfBuzz WASM is not installed: refusing to claim independent glyph shaping');
 if(!(font instanceof Uint8Array)||font.byteLength<12)throw Error('Invalid shaping font');
 const run=await adapter.shape(text,font);
 const glyphs=run?.glyphs;
 if(run?.source!==text||!Number.isFinite(run.unitsPerEm)||run.unitsPerEm<=0||!Array.isArray(glyphs)||
    (text.length>0&&glyphs.length===0)||glyphs.length>Math.max(128,text.length*16)||
    glyphs.some(g=>!Number.isInteger(g.id)||g.id<0||g.id>65535||!Number.isInteger(g.cluster)||g.cluster<0||g.cluster>new TextEncoder().encode(text).length||
      ![g.xAdvance,g.yAdvance,g.xOffset,g.yOffset].every(n=>Number.isFinite(n)&&Math.abs(n)<1e7)))
   throw Error('Invalid HarfBuzz shaped run');
 return run;
}
/** In strict mode do not silently produce a Canvas-shaped PDF. */
export async function requireIndependentPdfShaping():Promise<void> {
 if(!isHarfBuzzPdfReady())throw Error('Independent HarfBuzz PDF mode requires a bundled WASM runtime and glyph-outline painter; Canvas fallback is not independent shaping');
}
