/// <reference types="vite/client" />
declare const __BUILD__: string
declare const __PDF_FILES__: string
interface Window {
 tokasiDesktop?: {check:()=>Promise<string>, releases:()=>Promise<void>}
}
