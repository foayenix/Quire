"""Suggest links from the writer's own papers. Set LINK_MODEL to 'yes' to run the real matching model from Hugging Face, or to a folder holding its files."""
import wave
from browser import *
model=os.getenv('LINK_MODEL')
READ="""async store=>{const db=await new Promise(r=>{const q=indexedDB.open('quire');q.onsuccess=()=>r(q.result)});const v=await new Promise(r=>{const q=db.transaction(store).objectStore(store).getAll();q.onsuccess=()=>r(q.result)});db.close();return v.flat()}"""
def until(p,check,what):
 for _ in range(80):
  if check():return
  p.wait_for_timeout(100)
 raise AssertionError(what)
def paper(name,title,author,paras):
 d=fitz.open()
 for n,text in enumerate(paras,1):
  g=d.new_page()
  g.insert_text((60,40),title+' '+str(n),fontsize=8)
  g.insert_text((60,75),'Section '+str(n),fontsize=18)
  assert g.insert_textbox((60,100,420,700),text,fontsize=11)>0
 d.set_metadata({'title':title,'author':author})
 d.save(str(Path(work.name)/name))
paper('insects.pdf','Insect decline in reserves','C. Hallmann',[
 'We placed traps in sixty three nature reserves over many years. The methods were kept the same throughout. Weather stations recorded temperature and rain.',
 'Our analysis estimates a seasonal decline of 76 percent in flying insect biomass over 27 years of study. This decline is apparent regardless of habitat type, while changes in weather and land use cannot explain it.',
 'The loss of insects is expected to provoke cascading effects on food webs and to put ecosystem services such as pollination at risk.',
 'References. Bosch U, Hock W, Schwan H. Naturkundliche Untersuchungen. Natur am Niederrhein. 1994; 9(1):40-52. Schmidt C, Robert B. Insect biomass decline over many years. 1996; 3(2):11-19.'])
paper('sleep.pdf','Sleep and memory','R. Stickgold',[
 'Participants who slept after learning remembered more word pairs than participants who stayed awake. The benefit was largest after a full night of sleep.',
 'A short nap did not improve recall in our sample, which challenges the claim that any amount of sleep strengthens memory.'])
scan=fitz.open()
scan.new_page().insert_textbox((60,60,400,300),'Please do not send automated queries of any sort to our system. Contact us if you need access to large files.')
for _ in range(3):scan.new_page().draw_rect((80,80,300,300),fill=(.2,.3,.6))
scan.set_metadata({'title':'Scanned chapter','author':'Old Press'});scan.save(str(Path(work.name)/'scan.pdf'))
wav=Path(work.name)/'thought.wav'
with wave.open(str(wav),'wb') as w:
 w.setnchannels(1);w.setsampwidth(2);w.setframerate(16000);w.writeframes(b'\x10\x10'*16000)
A='Flying insects have become much rarer in protected areas.'
B='Even a brief nap helps people remember what they learned.'
C='Medieval tax records were written on vellum by local clerks.'
def add(p,f):
 click(p,'Import source')
 p.locator('input[accept="application/pdf"]').set_input_files(Path(work.name)/f)
 click(p,'Add to canvas')
 p.get_by_text('Add to canvas',exact=True).wait_for(state='hidden')
def serve(p,on):
 p.context.unroute('**/*huggingface.co/**')
 if not on:p.context.route('**/*huggingface.co/**',lambda r:r.abort())
 elif model!='yes':
  def file(r):
   f=Path(model)/r.request.url.split('/resolve/')[1].split('/',1)[1].split('?')[0]
   r.fulfill(path=str(f)) if f.is_file() else r.fulfill(status=404)
  p.context.route('**/*huggingface.co/**',file)
def review(p):p.locator('.tk-tools').get_by_text('Review',exact=True).click()
def desk(p):return p.locator('.writing-desk')
try:
 p=start()
 outside=[]
 p.context.on('request',lambda r:outside.append(r) if not r.url.startswith((url,'blob:','data:')) else None)
 p.on('dialog',lambda d:d.accept())
 p.goto(url+'?app')
 serve(p,False)
 click(p,'Begin empty')
 for f in ['insects.pdf','sleep.pdf','scan.pdf']:add(p,f)
 p.get_by_text('Add block',exact=True).click()
 p.locator('.editor-layer textarea').last.fill(' '.join([A,B,C]))
 p.keyboard.press('Escape')
 until(p,lambda:any(len(x['sentences'])==3 for x in p.evaluate(READ,'blocks')),'save draft')
 review(p)
 panel=p.locator('.missing-links')
 assert '3 sentences have no citation' in panel.inner_text(),panel.inner_text()
 assert not outside,'Nothing may be fetched before the writer agrees'
 panel.get_by_role('button',name='Look through my papers').click()
 assert not outside
 panel.get_by_text('not sent anywhere',exact=False).wait_for()
 snap(p,'links-ask')
 panel.get_by_role('button',name='Download and search').click()
 panel.get_by_role('alert').wait_for(timeout=20000)
 assert 'could not be loaded' in panel.inner_text()
 print('PASS asks first, explains an unreachable model')
 if model:
  serve(p,True)
  panel.get_by_role('button',name='Look through my papers').click()
  panel.locator('.suggestion').first.wait_for(timeout=60000)
  groups=panel.locator('.suggested')
  text=panel.inner_text()
  assert groups.count()==2 and C not in text,text
  assert '76 percent' in groups.nth(0).locator('.suggestion').first.inner_text(),text
  assert 'short nap did not improve' in groups.nth(1).inner_text(),text
  assert 'Bosch' not in text,'Reference lists are not evidence'
  assert '1 source has little or no text to search' in text
  assert not p.evaluate(READ,'stitches') and not p.evaluate(READ,'highlights'),'Suggestions must change nothing'
  assert p.locator('[data-suggested]').count()>=2
  snap(p,'links-found')
  print('PASS finds support and challenge, stays silent when nothing is close, changes nothing')

  # A link is only offered with the passage open in its paper
  assert not p.get_by_text('It contradicts this').count()
  groups.nth(1).locator('.suggestion',has_text='short nap').get_by_role('button',name='Read it in the paper →').click()
  p.locator('.suggested-mark').first.wait_for()
  judge=p.locator('.judge')
  assert B in judge.inner_text() and p.get_by_label('Page',exact=True).input_value()=='2'
  box=p.locator('.suggested-mark').first.bounding_box();word=p.locator('.textLayer span').filter(has_text='A short nap').bounding_box()
  assert abs(box['y']-word['y'])<6,(box,word)
  snap(p,'links-read')
  judge.get_by_role('button',name='It contradicts this').click()
  panel.wait_for()
  st=p.evaluate(READ,'stitches');until(p,lambda:len(p.evaluate(READ,'stitches'))==1,'save link')
  st=p.evaluate(READ,'stitches')[0];h=p.evaluate(READ,'highlights')[0]
  assert st['type']=='contradicts' and st['highlightId']==h['id'] and h['page']==2 and h['rects'] and 'short nap' in h['text'],(st,h)
  assert B not in panel.inner_text()
  print('PASS read in place, then judged, returns to Review')

  # Turn one down, and it stays down
  before=panel.locator('.suggestion').count()
  first=panel.locator('.suggestion').first;gone=first.locator('blockquote').inner_text()
  first.get_by_role('button',name='Not relevant').click()
  until(p,lambda:panel.locator('.suggestion').count()==before-1,'decline')
  n=len(outside)
  p.reload();serve(p,False)
  review(p)
  panel.get_by_role('button',name='Look through my papers').click()
  panel.get_by_role('button',name='Look again').wait_for(timeout=30000)
  assert gone not in panel.inner_text()
  assert not [r for r in outside[n:] if not r.failure],'Works offline once fetched'
  assert not panel.get_by_role('alert').count()
  print('PASS declined stays declined, works offline after restart')

  # From the manuscript, back to the manuscript. The writer's own selection wins over the suggestion.
  p.keyboard.press('Escape')
  p.keyboard.press('Escape')
  p.evaluate("()=>indexedDB.deleteDatabase('tokasi-links')")
  p.reload();serve(p,False)
  p.get_by_text('Manuscript',exact=True).first.click()
  desk(p).get_by_role('button',name='Evidence').click()
  row=desk(p).locator('.passage').first
  row.get_by_role('button',name='Find passages').click()
  row.locator('.suggestion',has_text='76 percent').get_by_role('button',name='Read it in the paper →').click(timeout=30000)
  p.locator('.suggested-mark').first.wait_for()
  p.locator('.textLayer span').filter(has_text='76').first.dblclick()
  p.locator('.judge').get_by_role('button',name='It supports this').click()
  row.locator('.reference').wait_for()
  until(p,lambda:len(p.evaluate(READ,'stitches'))==2,'second link')
  mine=p.evaluate(READ,'highlights')[-1]
  assert len(mine['text'])<30,mine
  # Editing the sentence retires suggestions made for the old words
  desk(p).get_by_role('button',name='Manuscript').click()
  field=desk(p).get_by_label('Manuscript text').first
  desk(p).get_by_role('button',name='Find passages').first.click()
  desk(p).locator('.suggestion').first.wait_for(timeout=30000)
  field.fill('Something else entirely is being argued in this new sentence.')
  until(p,lambda:desk(p).locator('.suggestion').count()==0,'stale suggestions')
  print('PASS manuscript round trip, own selection, stale suggestions retire')
  # A spoken thought finds its passage too, and is attached rather than cited
  desk(p).get_by_role('button',name='Close').click()
  p.locator('.tk-tools').get_by_text('Voice',exact=True).click()
  notes=p.locator('.voice-panel')
  notes.locator('input[type=file]').set_input_files(str(wav))
  notes.get_by_label('What you said').fill('I wonder whether napping really helps memory at all.')
  notes.get_by_role('button',name='Find passages about this').click()
  notes.locator('.suggestion',has_text='short nap').get_by_role('button',name='Read it in the paper →').click(timeout=30000)
  p.set_viewport_size({'width':320,'height':640});p.wait_for_timeout(500);snap(p,'links-phone-read')
  assert p.evaluate('document.documentElement.scrollWidth')<=320
  p.set_viewport_size({'width':1440,'height':900})
  p.locator('.judge').get_by_role('button',name='Attach my note here').click()
  notes.locator('blockquote',has_text='short nap').wait_for()
  until(p,lambda:p.evaluate(READ,'voiceNotes')[0].get('page')==2,'attach note')
  assert len(p.evaluate(READ,'stitches'))==2 and len(p.evaluate(READ,'highlights'))==2,'An existing highlight is reused'
  print('PASS voice note finds and joins its passage')
  p.set_viewport_size({'width':320,'height':700});snap(p,'links-phone')
  assert p.evaluate('document.documentElement.scrollWidth')<=320
  hosts={r.url.split('/')[2] for r in outside}
  assert all(h.endswith(('huggingface.co','hf.co')) for h in hosts) and all(r.method=='GET' for r in outside),hosts
  print('PASS phone width, only model files were ever requested')
except BaseException:
 snap(p,'links-fail');raise
finally:
 if os.getenv('SHOTS'):
  import shutil;os.makedirs(os.environ['SHOTS'],exist_ok=True)
  for f in Path(work.name).glob('*.png'):shutil.copy(f,os.environ['SHOTS'])
 b.close()
