/** One JSON export path for native Android and browser downloads. */
export async function exportJsonFile(filename:string,body:string):Promise<'ANDROID_SAVED'|'DOWNLOAD_STARTED'> {
  const bridge=await import('./capacitorBridge.ts');
  if(bridge.isNativeMobilePlatform()) {
    const result=await bridge.saveJsonBackupToAndroidStorage(filename,body);
    if(!result.saved||!result.isNative)throw new Error('फ़ाइल सहेजने की पुष्टि नहीं मिली।');
    return 'ANDROID_SAVED';
  }
  const url=URL.createObjectURL(new Blob([body],{type:'application/json;charset=utf-8'}));
  try {
    const a=document.createElement('a');a.href=url;a.download=filename;
    document.body.appendChild(a);
    try {a.click();} finally {a.remove();}
  } finally {window.setTimeout(()=>URL.revokeObjectURL(url),30000);}
  return 'DOWNLOAD_STARTED';
}
