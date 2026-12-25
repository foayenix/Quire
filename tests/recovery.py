from browser import *
try:
 p.goto(url)
 p.evaluate("""async()=>{
  const db=await new Promise((res,rej)=>{
    const req=indexedDB.open('quire',2)
    req.onupgradeneeded=()=>{for(const key of ['thesis','blocks','sources','stitches','files','quoteCards','regions','highlights'])req.result.createObjectStore(key)}
    req.onsuccess=()=>res(req.result);req.onerror=()=>rej(req.error)
  })
  const tx=db.transaction(['thesis','blocks'],'readwrite')
  tx.objectStore('thesis').put({id:'legacy',title:'Original title',appearance:'light',viewport:{x:0,y:0,zoom:1},onboarded:true,citationStyle:'apa',lastSavedAt:null},'thesis')
  tx.objectStore('blocks').put([{id:'b1',sentences:[{id:'s1',text:'Original findings.'}],position:{x:200,y:180},width:300,spineIndex:0,kicker:'Results'}],'all')
  await new Promise(res=>tx.oncomplete=res)
  db.close()
 }""")
 p.goto(url+'?app')
 p.get_by_text('Original findings.',exact=True).wait_for()
 assert p.locator('.q-title-input').input_value()=='Original title'
 print('Legacy v2 project opened')
 p.evaluate("""()=>{
 const original=IDBDatabase.prototype.transaction
 window.releaseStorage=()=>{IDBDatabase.prototype.transaction=original}
 IDBDatabase.prototype.transaction=function(stores,mode,...args){
   if(mode==='readwrite')throw new DOMException('Synthetic full disk','QuotaExceededError')
   return original.call(this,stores,mode,...args)
 }
 }""")
 p.locator('.q-title-input').fill('Protected changes')
 p.get_by_text('Changes could not be saved.',exact=False).wait_for()
 p.evaluate("releaseStorage()")
 click(p,'Retry')
 p.locator('.save-error').wait_for(state='hidden')
 p.get_by_text('Saved · just now').first.wait_for()
 p.reload()
 p.get_by_text('Original findings.',exact=True).wait_for()
 assert p.locator('.q-title-input').input_value()=='Protected changes'
 print('Storage failure surfaced and retry persisted')
 # A window from an older release holds the library open at its own version
 q=start()
 q.goto(url)
 q.evaluate("""async()=>{window.old=await new Promise(res=>{const r=indexedDB.open('quire',3);r.onupgradeneeded=()=>{for(const k of ['thesis','sources','highlights','blocks','stitches','regions','quoteCards','files','meta'])r.result.createObjectStore(k)};r.onsuccess=()=>res(r.result)})}""")
 n=q.context.new_page()
 n.set_default_timeout(4400)
 n.goto(url+'?app')
 n.get_by_text('older Tokasi or Quire window is still open',exact=False).wait_for()
 q.close()
 click(n,'Try again')
 click(n,'Begin empty')
 print('Older open window explained, then upgraded')
finally:b.close()
