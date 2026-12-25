"""Record, keep, edit, link, back up and delete voice notes. Set SPEECH_WAV to a spoken WAV (with SPEECH_EXPECT, a word in it) to also run the real speech model, which needs a connection."""
import browser, wave, math, struct, json, hashlib
from browser import *

wav=Path(work.name)/'tone.wav'
def tone(path,seconds=3):
 with wave.open(str(path),'wb') as w:
  w.setnchannels(1);w.setsampwidth(2);w.setframerate(16000)
  w.writeframes(b''.join(struct.pack('<h',int(9000*math.sin(i*.17))) for i in range(16000*seconds)))
tone(wav)
spoken=os.getenv('SPEECH_WAV')
b.close()
b=browser.b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+(spoken or str(wav))])
READ="""async store=>{const db=await new Promise(r=>{const q=indexedDB.open('quire');q.onsuccess=()=>r(q.result)});const all=k=>new Promise(r=>{const q=db.transaction(store).objectStore(store)[k]();q.onsuccess=()=>r(q.result)});const [keys,values]=await Promise.all([all('getAllKeys'),all('getAll')]);db.close();return Promise.all(values.map(async(v,i)=>[keys[i],v instanceof Blob?{type:v.type,size:v.size}:v]))}"""
def notes(p):return [n for _,v in p.evaluate(READ,'voiceNotes') for n in v]
def sounds(p):return {k:v for k,v in p.evaluate(READ,'files') if v['type'].startswith('audio/')}
def until(p,check,what):
 for _ in range(60):
  if check():return
  p.wait_for_timeout(100)
 raise AssertionError(what)
def record(p,button,ms=1500):
 button.click()
 p.locator('.recording-bar i[data-live]').wait_for()
 p.wait_for_timeout(ms)
 p.get_by_role('button',name='Stop & save').click()
 p.locator('.recording-bar').wait_for(state='hidden')
def panel(p):return p.locator('.voice-panel')
def voice(p):p.locator('.tk-tools').get_by_text('Voice',exact=True).click()

try:
 createpdf()
 p=start()
 # The speech model is unreachable: recordings must be kept anyway.
 p.context.grant_permissions(['microphone'],origin=url.rstrip('/'))
 p.context.route('**/*huggingface.co/**',lambda r:r.abort())
 p.on('dialog',lambda d:d.accept())
 p.goto(url+'?app')
 click(p,'Begin empty')
 click(p,'Import source')
 p.locator('input[accept="application/pdf"]').set_input_files(Path(work.name)/'tok-test.pdf')
 click(p,'Add to canvas')
 p.locator('.q-source-card').dblclick()
 p.locator('.textLayer span').filter(has_text='Field').dblclick()
 click(p,'Highlight')
 record(p,p.get_by_role('button',name='Talk about this passage'))
 p.locator('.voice-line').first.wait_for()
 n=notes(p)[0]
 assert n['highlightId'] and n['sourceId'] and n['page']==1 and 'position' not in n,n
 assert sounds(p)[n['fileId']]['size']>500
 # Keep reading while recording
 p.get_by_role('button',name='Record a thought on this page').click()
 p.locator('.recording-bar i[data-live]').wait_for()
 p.get_by_label('Next page').click()
 snap(p,'reading')
 p.get_by_role('button',name='Stop & save').click()
 p.locator('.recording-bar').wait_for(state='hidden')
 assert notes(p)[1]['page']==1 and 'highlightId' not in notes(p)[1]
 print('PASS record beside a passage and a page')

 p.locator('article .voice-line').first.click()
 card=panel(p).locator('.voice-note[data-focused]')
 words='Three sites are too few. The pilot had nine, so the claim needs softening.'
 card.get_by_label('What you said').fill(words)
 card.get_by_role('button',name='Listen').click()
 until(p,lambda:card.locator('audio').evaluate('a=>a.readyState>=2&&!a.error'),'playback')
 panel(p).get_by_role('button',name='Download and transcribe').click()
 panel(p).get_by_text('could not be loaded',exact=False).first.wait_for(timeout=20000)
 assert card.get_by_label('What you said').input_value()==words
 snap(p,'panel')
 card.get_by_role('button',name='Start a section with these words').click()
 desk=p.locator('.writing-desk')
 assert desk.get_by_label('Manuscript text').input_value()==words
 assert desk.locator('.working-note').count()==1
 desk.locator('.add-ref').first.click()
 click(p,'Add citation')
 desk.locator('.spoken-origin').click()
 panel(p).get_by_role('button',name='Open its section').wait_for()
 click(p,'Done')
 p.get_by_text('Saved',exact=False).first.wait_for()
 print('PASS unreachable model, edit, listen, draft, cite, trace back')

 voice(p)
 record(p,panel(p).get_by_role('button',name='Record a thought'))
 p.locator('.voice-card').wait_for()
 box=p.locator('.voice-card').bounding_box()
 p.mouse.move(box['x']+40,box['y']+15);p.mouse.down();p.mouse.move(box['x']+140,box['y']+95,steps=6);p.mouse.up()
 until(p,lambda:len(notes(p))==3,'canvas note')
 place=notes(p)[2]['position']
 p.reload()
 p.locator('.voice-card').wait_for()
 assert notes(p)[2]['position']==place and notes(p)[0]['text']==words
 snap(p,'canvas')
 voice(p)
 panel(p).locator('input[type=file]').set_input_files({'name':'interview.txt','mimeType':'text/plain','buffer':b'no'})
 panel(p).get_by_text('Choose an audio file',exact=False).wait_for()
 panel(p).locator('input[type=file]').set_input_files({'name':'broken.mp3','mimeType':'audio/mpeg','buffer':b'not sound'})
 panel(p).get_by_text('could not be read',exact=False).wait_for()
 panel(p).locator('input[type=file]').set_input_files(wav)
 panel(p).get_by_text('tone.wav').wait_for()
 until(p,lambda:len(notes(p))==4,'upload')
 assert notes(p)[3]['seconds']==3
 panel(p).locator('.voice-note').filter(has_text='tone.wav').get_by_label('About a passage?').select_option(index=1)
 until(p,lambda:notes(p)[3].get('highlightId'),'link')
 click(p,'Done')
 p.keyboard.press('Control+k')
 p.keyboard.type('softening')
 p.keyboard.press('ArrowDown');p.keyboard.press('Enter')
 panel(p).locator('.voice-note[data-focused]').wait_for()
 click(p,'Done')
 print('PASS canvas card, restart, upload, link, search')

 click(p,'Backups')
 with p.expect_download() as dl:click(p,'Download full backup')
 p.get_by_text('1 PDF(s) and 4 voice recording(s)',exact=False).wait_for()
 raw=dl.value.path().read_bytes()
 assert raw[:8]==b'TOKASI02'
 size=int(raw[8:16]);manifest=json.loads(raw[80:80+size])
 # An archive from the previous release: version 1, PDFs only, no voice notes
 old=dict(manifest,version=1,files=[f for f in manifest['files'] if 'type' not in f])
 for x in old['projects']:x.pop('voiceNotes')
 body=json.dumps(old).encode()
 pdf=raw[80+size:80+size+old['files'][0]['size']]
 first=Path(work.name)/'v1.tokasi'
 first.write_bytes(b'TOKASI01'+str(len(body)).zfill(8).encode()+hashlib.sha256(body).hexdigest().encode()+body+pdf)
 damaged=bytearray(raw);damaged[-5]^=1
 later=b'TOKASI09'+raw[8:]
 for data,message in [(bytes(damaged),'Damaged or missing'),(later,'newer Tokasi'),(b'x'*200,'Choose a .tokasi')]:
  p.locator('input[accept=".tokasi"]').set_input_files({'name':'x.tokasi','mimeType':'application/octet-stream','buffer':data})
  p.get_by_text(message,exact=False).first.wait_for()
 before=notes(p);held=sounds(p)
 p.locator('input[accept=".tokasi"]').set_input_files(first)
 click(p,'Restore as copies')
 p.get_by_text('restored as separate copies',exact=False).wait_for()
 assert len(p.evaluate(READ,'thesis'))==2 and len(notes(p))==4
 click(p,'Backups')
 p.locator('input[accept=".tokasi"]').set_input_files(dl.value.path())
 click(p,'Restore as copies')
 until(p,lambda:len(p.evaluate(READ,'thesis'))==3,'restore')
 assert len(notes(p))==8 and len(sounds(p))==8
 assert sorted(v['size'] for v in sounds(p).values())==sorted([v['size'] for v in held.values()]*2)
 print('PASS version 2 backup, version 1 restore, damage and newer versions refused')

 # Deleting erases this copy's recording and leaves the other project's alone.
 p.locator('.voice-card').first.wait_for()
 voice(p)
 panel(p).locator('.voice-note').first.get_by_role('button',name='Delete',exact=True).click()
 until(p,lambda:len(sounds(p))==7 and len(notes(p))==7,'delete')
 click(p,'Done')
 # Begin in one thesis, stop in another
 voice(p)
 panel(p).get_by_role('button',name='Record a thought').click()
 p.locator('.recording-bar i[data-live]').wait_for()
 origin=[k for k,v in p.evaluate(READ,'meta') if k=='activeThesisId'] and dict(p.evaluate(READ,'meta'))['activeThesisId']
 click(p,'Library')
 p.get_by_text('New thesis',exact=False).first.click()
 p.wait_for_timeout(600)
 assert dict(p.evaluate(READ,'meta'))['activeThesisId']!=origin
 p.get_by_role('button',name='Stop & save').click()
 p.locator('.recording-bar').wait_for(state='hidden')
 assert len(dict(p.evaluate(READ,'voiceNotes'))[origin])==4
 # Removing a thesis erases its recordings too
 click(p,'Library')
 held=len(sounds(p))
 row=p.get_by_text('Untitled (restored)',exact=True).last
 row.hover()
 p.get_by_role('button',name='Remove Untitled (restored)').click()
 p.get_by_role('button',name='Remove',exact=True).click()
 until(p,lambda:len(p.evaluate(READ,'thesis'))==3,'remove thesis')
 until(p,lambda:len(sounds(p))==len(notes(p))<held,'erase recordings')
 print('PASS delete, note filed where it was begun')

 q=start(390,780)
 q.goto(url+'?app')
 q.evaluate("()=>{navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('no','NotAllowedError'))}")
 click(q,'Begin empty')
 q.locator('.writing-desk').get_by_text('Canvas',exact=True).click()
 voice(q)
 for w in [390,320]:
  q.set_viewport_size({'width':w,'height':780})
  assert panel(q).evaluate('e=>e.scrollWidth<=e.clientWidth+1')
  snap(q,'phone'+str(w))
 panel(q).get_by_role('button',name='Record a thought').click()
 q.get_by_text('needs permission to use the microphone',exact=False).wait_for()
 assert not notes(q)
 snap(q,'phonecanvas')
 print('PASS phone layout, refused microphone')

 if spoken:
  p=start()
  p.context.grant_permissions(['microphone'],origin=url.rstrip('/'))
  p.goto(url+'?app')
  click(p,'Begin empty')
  voice(p)
  click(p,'Download and transcribe · 140 MB')
  record(p,panel(p).get_by_role('button',name='Record a thought'),12000)
  until_text=lambda:notes(p) and notes(p)[0].get('heard')
  for _ in range(1200):
   if until_text():break
   p.wait_for_timeout(200)
  print('HEARD',until_text())
  assert os.getenv('SPEECH_EXPECT','').lower() in until_text().lower()
  hosts=p.evaluate("performance.getEntriesByType('resource').map(r=>new URL(r.name).host)")
  assert set(hosts)=={url.split('/')[2]},hosts
  snap(p,'heard')
  p.context.set_offline(True)
  p.reload()
  voice(p)
  panel(p).locator('input[type=file]').set_input_files(spoken)
  for _ in range(600):
   if len(notes(p))==2 and notes(p)[1].get('heard'):break
   p.wait_for_timeout(200)
  assert notes(p)[1].get('heard')
  print('PASS speech model, then again offline')
finally:
 out=os.getenv('SHOTS')
 if out:
  import shutil
  for f in Path(work.name).glob('*.png'):shutil.copy(f,out)
 b.close()
