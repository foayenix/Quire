/// <reference types="vite/client" />
declare const __BUILD__: string
interface Window {
 tokasiDesktop?: {check:()=>Promise<string>, releases:()=>Promise<void>}
}
