from browser import *
# Quire can store a link to a sentence that was deleted while the link menu was open.
# The first open after the upgrade must still work, leave the records alone and be able to back up.
root=Path.cwd()
dump="""async()=>{const db=await new Promise(res=>{const r=indexedDB.open('quire');r.onsuccess=()=>res(r.result)});const out={};for(const k of ['thesis','sources','blocks','stitches','regions','highlights','quoteCards'])out[k]=await new Promise(res=>{const r=db.transaction(k).objectStore(k).getAll();r.onsuccess=()=>res(r.result)});db.close();return out}"""
def orphan(p):
 """Open the link menu on a sentence, delete the sentence, then press Enter."""
 click(p,'Thread')
 p.wait_for_timeout(200)
 boxes=[c for c in (x.bounding_box() for x in p.locator('.q-source-card').all()) if c and 70<c['x']<1200 and 70<c['y']<780]
 s=p.locator('.q-sentence',has_text='An instrument is never').first
 c=s.bounding_box()
 p.mouse.move(boxes[0]['x']+25,boxes[0]['y']+20);p.mouse.down()
 p.mouse.move(c['x']+c['width']/2,c['y']+6,steps=12);p.wait_for_timeout(150);p.mouse.up()
 menu=p.get_by_role('button',name='supports',exact=True)
 menu.first.wait_for()
 click(p,'Thread')
 p.wait_for_timeout(300)
 s.dblclick(force=True)
 p.locator('[contenteditable=true]').first.wait_for()
 p.keyboard.press('Control+A');p.keyboard.press('Delete');p.keyboard.type('Different text. ')
 p.mouse.click(60,860)
 p.locator('[contenteditable=true]').first.wait_for(state='hidden')
 p.keyboard.press('Enter')
 menu.first.wait_for(state='hidden')
 p.wait_for_timeout(1300)
def broken(d):
 live={(b['id'],t['id']) for x in d['blocks'] for b in x for t in b['sentences']}
 return sum((s['blockId'],s['sentenceId']) not in live for x in d['stitches'] for s in x)
try:
 os.chdir(legacy)
 p.goto(url)
 click(p,'Try a sample thesis');click(p,'Skip tour')
 p.wait_for_timeout(1300)
 orphan(p)
 before=p.evaluate(dump)
 assert broken(before)==1
 os.chdir(root)
 p.goto(url+'?app')
 p.locator('.q-sentence+sup').first.wait_for()
 assert p.evaluate(dump)==before
 print('Quire library with an orphaned link opened, records unchanged')
 click(p,'Backups')
 with p.expect_download() as dl:click(p,'Download full backup')
 assert dl.value.path().stat().st_size>1000
 p.on('dialog',lambda d:d.accept())
 click(p,'Recover copies')
 p.wait_for_timeout(600)
 assert 'restored' in p.locator('.q-title-input').input_value()
 assert broken({k:v[-1:] for k,v in p.evaluate(dump).items()})==0
 print('Backup and recovery passed')
except:
 traceback.print_exc(limit=3);print(ui(p)[-560:]);sys.exit(1)
finally:b.close()
