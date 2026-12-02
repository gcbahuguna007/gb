/** Read-only readiness checks. Does not mutate user data or load GeoNames packs. */
export type Diagnostic = {name:string;ok:boolean;detail:string};
export function getOfflineDiagnostics(): Diagnostic[] {
  return [
    {name:'local-storage',ok:typeof localStorage!=='undefined',detail:'स्थानीय सेटिंग्स उपलब्ध'},
    {name:'secure-backup',ok:typeof crypto!=='undefined'&&Boolean(crypto.subtle),detail:'WebCrypto AES-GCM उपलब्ध'},
    {name:'offline-network',ok:typeof navigator!=='undefined',detail:'नेटवर्क स्थिति पढ़ी जा सकती है'},
    {name:'timezone',ok:typeof Intl!=='undefined'&&Boolean(Intl.DateTimeFormat().resolvedOptions().timeZone),detail:'IANA टाइमज़ोन समर्थन'}
  ];
}
