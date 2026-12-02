import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx';
import { isNativeMobilePlatform, hideAndroidStartupStatusBar, restoreCriticalStorageFromNativePreferences } from './engine/capacitorBridge.ts';
import './index.css';

const root=createRoot(document.getElementById('root')!);

async function launchApp():Promise<void>{
  if(isNativeMobilePlatform()){
    // Immediately hide the OS clock/battery while the logo-only launch view is up.
    void hideAndroidStartupStatusBar();
    // Restore missing native-saved Kundlis BEFORE views initialize auth/user
    // keys. On a hung plugin, fail CLOSED with a retry screen: rendering the
    // app with empty localStorage could overwrite an intact native backup.
    // Preserve the image-only bootstrap screen while sensitive data is restored.
    // Rendering a text panel here caused a bright flash and interrupted the logo.
    let timeoutId=0;
    const outcome=await Promise.race([
      restoreCriticalStorageFromNativePreferences({throwOnFailure:true}).then(()=>true).catch(()=>false),
      new Promise<boolean>(resolve=>{timeoutId=window.setTimeout(()=>resolve(false),15000);})
    ]);
    window.clearTimeout(timeoutId);
    if(!outcome){
      root.render(<div role="alert" className="p-6 text-center space-y-4 bg-white rounded-xl">
        <h1 className="font-bold">सुरक्षित डेटा जाँचा जा रहा है</h1>
        <p>पुरानी कुंडली और प्रोफ़ाइल की पुनर्प्राप्ति में अपेक्षा से अधिक समय लग रहा है। डेटा मिटाया नहीं गया है।</p>
        <button className="px-4 py-2 rounded bg-teal-700 text-white" onClick={()=>window.location.reload()}>फिर खोलें</button>
      </div>);
      return;
    }
  }
  root.render(
    <AppErrorBoundary><App /></AppErrorBoundary>
  );
}

void launchApp();
