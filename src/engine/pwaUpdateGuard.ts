/**
 * Web/PWA update reload loop protection. Android APK updates never use this.
 * sessionStorage lives only in the current browser tab; no user data is read
 * or erased. The guard lets later deliberate updates happen as normal.
 */
export const PWA_UPDATE_RELOAD_KEY = 'jyotish_pwa_update_reload_at_v72';
export const PWA_UPDATE_RELOAD_WINDOW_MS = 30_000;

export interface UpdateSessionStorage {
  getItem(key:string):string|null;
  setItem(key:string,value:string):void;
}

/** False means this tab recently reloaded for an update; don't loop again. */
export function claimPwaUpdateReload(storage:UpdateSessionStorage|undefined,now=Date.now()):boolean{
  if(!storage)return true;
  try{
    const previous=Number(storage.getItem(PWA_UPDATE_RELOAD_KEY));
    if(Number.isFinite(previous)&&previous>0&&now>=previous&&now-previous<PWA_UPDATE_RELOAD_WINDOW_MS){
      return false;
    }
    storage.setItem(PWA_UPDATE_RELOAD_KEY,String(now));
  }catch{
    // A restricted browser might disable sessionStorage. One regular reload
    // is still allowed; service-worker activation itself has its own timeout.
  }
  return true;
}
