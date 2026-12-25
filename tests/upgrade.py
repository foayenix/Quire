from browser import *
root=Path.cwd()
try:
 os.chdir(legacy)
 p.goto(url)
 click(p,'Try a sample thesis');click(p,'Skip tour')
 p.locator('.q-title-input').fill('Original Quire data')
 p.wait_for_timeout(1450)
 assert p.locator('.q-sentence+sup').count()==10
 dump="""async()=>{const db=await new Promise(res=>{const r=indexedDB.open('quire');r.onsuccess=()=>res(r.result)});const out={};for(const k of ['thesis','sources','blocks','stitches','regions','highlights','quoteCards'])out[k]=await new Promise(res=>{const r=db.transaction(k).objectStore(k).getAll();r.onsuccess=()=>res(r.result)});db.close();return out}"""
 before=p.evaluate(dump)
 os.chdir(root)
 p.goto(url+'?app')
 p.locator('.q-sentence+sup').first.wait_for()
 after=p.evaluate(dump)
 print('Quire data preserved',before==after,len(after['stitches'][0]),len(after['highlights'][0]),[k for k in before if before[k]!=after[k]])
 assert before==after
 p.evaluate("navigator.serviceWorker.ready.then(()=>true)")
 q=p.context.new_page()
 q.goto(url+'?app')
 q.get_by_text('This workspace is already open',exact=False).wait_for(timeout=4000)
 print('second tab refused')
 q.close()
 click(p,'Backups')
 print(ui(p)[-820:])
 assert 'Before updating from Quire' in ui(p)
 p.on('dialog',lambda d:d.accept())
 click(p,'Recover copies')
 p.wait_for_timeout(400)
 print('Recovered',p.locator('.q-title-input').input_value())
 assert p.locator('.q-sentence+sup').count()==10
 assert 'restored' in p.locator('.q-title-input').input_value()
 click(p,'Import source')
 p.locator('[accept=".bib,.ris,.json"]').set_input_files({'name':'zotero.bib','mimeType':'text/plain','buffer':b'@article{abc, author={Example, Henry},title={A study in methods}, year={2016},journal={Test Journal}}'})
 p.get_by_text('A study in methods').first.wait_for()
 print('Zotero BibTeX import passed')
 click(p,'Backups')
 with p.expect_download() as dl:click(p,'Download full backup')
 print('two-thesis backup bytes',dl.value.path().stat().st_size)
 import shutil,tempfile
 with tempfile.TemporaryDirectory() as test:
  shutil.copytree(root,test,dirs_exist_ok=True)
  os.chdir(test)
  sw=Path('sw.js')
  sw.write_text(sw.read_text().replace('const cache="tokasi-ui-','const cache="tokasi-ui-2-'))
  for js in Path('assets').glob('*.js'):
   js.write_text(js.read_text().replace('0.2.0-','0.2.1-'))
  before=p.evaluate(dump)
  # One file drops out: nothing is half installed, the writer is told, and trying again works
  import browser
  serve=browser.Handler.do_GET;dropped=[]
  def flaky(self):
   if self.path.startswith('/assets/') and not dropped:
    dropped.append(self.path);self.send_error(503);return
   serve(self)
  browser.Handler.do_GET=flaky
  click(p,'Check for updates')
  p.get_by_text('Could not download the complete update.',exact=False).wait_for(timeout=20000)
  assert dropped and p.evaluate(dump)==before and not p.get_by_text('Save & restart',exact=True).count()
  print('Failed download reported, library untouched')
  click(p,'Check for updates')
  p.get_by_text('Save & restart',exact=True).click(timeout=20000)
  p.wait_for_event('load')
  p.locator('.q-sentence+sup').first.wait_for()
  after=p.evaluate(dump)
  print('SW upgrade records identical',before==after)
  assert before==after
  click(p,'Backups')
  assert '0.2.1-' in ui(p)
  print('second version loaded successfully')
  os.chdir(root)
except:
 print('BACKUPS SAYS',[x for x in ui(p).splitlines() if 'update' in x.lower()],p.evaluate('navigator.serviceWorker.getRegistration().then(r=>[r?.installing?.state,r?.waiting?.state,r?.active?.state])'))
 traceback.print_exc(limit=3);print(ui(p)[-560:]);sys.exit(1)
finally:b.close()
