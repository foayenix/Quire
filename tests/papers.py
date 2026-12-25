"""Find papers the writer does not have. Answers are fixed here; set PAPERS_LIVE=yes to also ask the real OpenAlex once."""
import json
from urllib.parse import urlparse,parse_qs
from browser import *
folder=Path(work.name)
READ="""async store=>{const db=await new Promise(r=>{const q=indexedDB.open('quire');q.onsuccess=()=>r(q.result)});const v=await new Promise(r=>{const q=db.transaction(store).objectStore(store).getAll();q.onsuccess=()=>r(q.result)});db.close();return v.flat()}"""
def until(p,check,what):
 for _ in range(80):
  if check():return
  p.wait_for_timeout(100)
 raise AssertionError(what)
def study(n,title,**more):
 w={'id':f'https://openalex.org/W{n}','doi':f'https://doi.org/10.1000/{n}','title':title,'type':'article','publication_year':2017,'cited_by_count':n,'is_retracted':False,
  'authorships':[{'author':{'display_name':'Anna van der Berg'}},{'author':{'display_name':'Li Wei'}}],
  'primary_location':{'source':{'display_name':'Journal of Insects','host_organization_name':'Field Press'}},'best_oa_location':None,
  'biblio':{'volume':'12','issue':'3','first_page':'10','last_page':'19'},'abstract_inverted_index':{'Traps':[0],'caught':[1],'fewer':[2],'insects':[3,5],'than':[4]}}
 return {**w,**more}
WORKS=[
 study(1,'Insect decline in <i>protected</i> areas &amp; reserves',best_oa_location={'pdf_url':'https://example.org/one.pdf'}),
 study(2,'Evidence Across Studies'),
 study(3,'No loss of insects in managed forests',is_retracted=True),
 study(4,'A preprint about moths',type='preprint',doi=None,abstract_inverted_index=None,best_oa_location={'pdf_url':'javascript:alert(1)'}),
 study(5,'Peer review of a paper',type='peer-review'),
 study(6,'Insect Decline in Protected Areas & Reserves'),
 *[study(n,'Further study number '+str(n)) for n in range(10,16)]]
A='Flying insects have become much rarer in protected areas.'
B='Medieval tax records were written on vellum by local clerks.'
createpdf()
try:
 p=start()
 outside=[];mode={'now':'ok'}
 p.context.on('request',lambda r:outside.append(r) if not r.url.startswith((url,'blob:','data:')) else None)
 p.on('dialog',lambda d:d.accept())
 HEAD={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Authorization','Access-Control-Expose-Headers':'Retry-After, X-RateLimit-Reset'}
 def answer(r):
  if r.request.method=='OPTIONS':return r.fulfill(status=204,headers=HEAD)
  m=mode['now']
  if m=='offline':return r.abort()
  if m=='busy':
   mode['now']='ok'
   return r.fulfill(status=429,headers={**HEAD,'Retry-After':'2'},json={'error':'Rate limit exceeded','message':'Please retry in 2s.'})
  if m=='spent':return r.fulfill(status=429,headers={**HEAD,'X-RateLimit-Reset':'7300'},json={'error':'Rate limit exceeded','reason':'daily_budget'})
  if m=='badkey':return r.fulfill(status=401,headers=HEAD,json={'error':'Invalid or missing API key'})
  r.fulfill(headers=HEAD,json={'results':[] if m=='none' else WORKS})
 p.context.route('https://api.openalex.org/**',answer)
 p.goto(url+'?app');click(p,'Begin empty')
 click(p,'Import source')
 p.locator('input[accept="application/pdf"]').set_input_files(folder/'tok-test.pdf')
 click(p,'Add to canvas')
 p.get_by_text('Add to canvas',exact=True).wait_for(state='hidden')
 p.get_by_text('Add block',exact=True).click()
 p.locator('.editor-layer textarea').last.fill(A+' '+B)
 p.keyboard.press('Escape')
 until(p,lambda:any(len(x['sentences'])==2 for x in p.evaluate(READ,'blocks')),'save draft')

 # In Review, one sentence at a time, and only once the writer has seen the words
 p.locator('.tk-tools').get_by_text('Review',exact=True).click()
 panel=p.locator('.missing-links .find-papers')
 panel.get_by_role('button',name='Find papers I don’t have').click()
 words=panel.get_by_label('These words will be sent to OpenAlex')
 assert words.input_value()==A and 'three months' in panel.inner_text()
 snap(p,'papers-ask')
 words.fill('insects rarer in protected areas')
 assert not outside,'Nothing may leave before the writer presses Search'
 mode['now']='offline';panel.get_by_role('button',name='Search for papers').click()
 panel.get_by_text('could not be reached',exact=False).wait_for()
 mode['now']='busy';panel.get_by_role('button',name='Search for papers').click()
 panel.get_by_text('Trying again in 2 seconds',exact=False).wait_for()
 found=panel.locator('.found-paper');found.first.wait_for(timeout=9000)
 for r in outside:
  q=parse_qs(urlparse(r.url).query)
  assert set(q)=={'search.semantic','per_page','select'} and q['search.semantic']==['insects rarer in protected areas'],r.url
  assert 'authorization' not in r.headers and not r.post_data and 'referer' not in r.headers,r.headers
 print('PASS shows the words first, sends only those, waits when OpenAlex is busy')

 text=panel.inner_text()
 assert found.count()==5 and found.first.locator('h5').inner_text()=='Insect decline in protected areas & reserves',text
 assert 'Peer review of a paper' not in text and text.count('eserves')==1,text
 assert 'Evidence Across Studies' not in panel.locator('.found-paper').all_inner_texts().__str__() and '1 more is already in your library' in text
 assert 'Retracted.' in found.nth(1).inner_text() and 'not peer reviewed' in found.nth(2).inner_text()
 assert found.nth(2).get_by_role('link').count()==1 and found.nth(2).get_by_role('link').get_attribute('href')=='https://openalex.org/W4','Only secure web links'
 assert found.first.get_by_role('link',name='Free copy ↗').get_attribute('href')=='https://example.org/one.pdf'
 found.first.get_by_text('Read the abstract').click()
 found.first.get_by_text('Traps caught fewer insects than insects').wait_for()
 snap(p,'papers-found')
 panel.get_by_role('button',name='Show more').click();assert found.count()==9
 print('PASS names, warnings, duplicates and what is already owned')

 found.nth(1).get_by_role('button',name='Not relevant').click()
 until(p,lambda:found.count()==8,'turn one down')
 found.first.get_by_role('button',name='Save to read').click()
 found.first.get_by_role('button',name='In your library · not read yet').wait_for()
 until(p,lambda:len(p.evaluate(READ,'sources'))==2,'save paper')
 s=[x for x in p.evaluate(READ,'sources') if x.get('foundFor')][0]
 assert s['unread'] and s['foundFor']==A and s['doi']=='10.1000/1' and s['citationKey']=='@vanderberg2017' and s['csl']['author'][0]=={'family':'van der Berg','given':'Anna'} and s['csl']['page']=='10-19',s
 assert not p.evaluate(READ,'stitches') and not p.evaluate(READ,'highlights'),'A saved paper is not evidence'
 panel.get_by_role('button',name='Search again').click();panel.get_by_text('Searching OpenAlex',exact=False).wait_for(state='hidden')
 until(p,lambda:'2 more are already in your library' in panel.inner_text(),'owned');assert 'No loss of insects' not in panel.inner_text()
 print('PASS saved as not read, cites nothing, declined stays declined')

 # Opening it without its PDF is not reading it. Its PDF joins it instead of making a second entry.
 panel.get_by_text('2 more are already in your library').click()
 panel.get_by_role('button',name='Insect decline in protected areas & reserves').click()
 p.get_by_text('No PDF attached',exact=False).wait_for()
 reader=p.locator('.awaiting-pdf');assert A in reader.inner_text() and 'Traps caught' in reader.inner_text()
 snap(p,'papers-saved')
 until(p,lambda:any(x.get('lastOpenedAt') and x.get('foundFor') for x in p.evaluate(READ,'sources')),'opened')
 assert [x for x in p.evaluate(READ,'sources') if x.get('foundFor')][0]['unread']
 p.keyboard.press('Escape')
 d=fitz.open();d.new_page().insert_text((60,75),'Insect decline in protected areas & reserves',fontsize=20);d.set_metadata({'title':'Insect decline in protected areas & reserves','author':'A. van der Berg'});d.save(str(folder/'one.pdf'))
 click(p,'Import source');p.locator('input[accept="application/pdf"]').set_input_files(folder/'one.pdf');click(p,'Add to canvas')
 until(p,lambda:any(x.get('foundFor') and x.get('fileId') for x in p.evaluate(READ,'sources')),'join PDF')
 assert len(p.evaluate(READ,'sources'))==2
 print('PASS stays unread until there is something to read, PDF joins the saved paper')

 # From the manuscript: choose the sentence, run out, add a key, find nothing
 p.get_by_text('Manuscript',exact=True).first.click()
 desk=p.locator('.writing-desk');panel=desk.locator('.draft .find-papers')
 if not panel.locator('.papers-panel').count():panel.get_by_role('button',name='Find papers I don’t have').click()
 panel.get_by_label('Which sentence?').select_option(label=B)
 assert panel.get_by_label('These words will be sent to OpenAlex').input_value()==B
 assert not panel.get_by_label('Your free OpenAlex key').count()
 mode['now']='spent';panel.get_by_role('button',name='Search for papers').click()
 panel.get_by_text('They return in about 2 hours.',exact=False).wait_for()
 key=panel.get_by_label('Your free OpenAlex key');key.fill(' test-key ')
 mode['now']='badkey';panel.get_by_role('button',name='Search for papers').click()
 panel.get_by_text('did not accept your key',exact=False).wait_for()
 snap(p,'papers-key')
 mode['now']='none';panel.get_by_role('button',name='Search for papers').click()
 panel.get_by_text('does not mean nobody has studied it',exact=False).wait_for()
 assert outside[-1].headers.get('authorization')=='Bearer test-key' and 'test-key' not in outside[-1].url
 key.fill('');mode['now']='ok';panel.get_by_role('button',name='Search again').click();panel.locator('.found-paper').first.wait_for()
 assert 'authorization' not in outside[-1].headers
 desk.get_by_role('button',name='Evidence').click()
 assert desk.locator('.passage .find-papers').count()==2
 print('PASS daily limit explained, own key sent only as a header, honest when nothing is found')

 p.set_viewport_size({'width':390,'height':844})
 last=desk.locator('.passage .find-papers').last;last.scroll_into_view_if_needed();last.locator('.found-paper').first.wait_for()
 snap(p,'papers-phone')
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth') and last.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
 small=[x for x in last.locator('button:visible,a:visible').evaluate_all("e=>e.map(x=>[x.innerText,x.getBoundingClientRect().height])") if x[1]<36]
 assert not small,small
 assert all(r.url.startswith('https://api.openalex.org/') for r in outside),[r.url for r in outside]
 print('PASS phone width, nothing else was contacted')

 if os.getenv('PAPERS_LIVE')=='yes':
  p.context.unroute('https://api.openalex.org/**');p.set_viewport_size({'width':1440,'height':900})
  row=desk.locator('.passage .find-papers').first
  row.get_by_label('These words will be sent to OpenAlex').fill(A)
  row.get_by_role('button',name='Search').click()
  row.get_by_text('OpenAlex',exact=False).first.wait_for();row.get_by_role('status').wait_for(state='hidden',timeout=60000)
  assert row.locator('.found-paper').count()==5 and '75 percent decline over 27 years' in row.inner_text(),row.inner_text()
  row.get_by_text('Papers you may have missed').scroll_into_view_if_needed();snap(p,'papers-live')
  print('PASS the real OpenAlex finds the known paper')
except:
 snap(p,'papers-failed')
 traceback.print_exc();print(ui(p)[:2500]);sys.exitcode=1
finally:
 if os.getenv('SHOTS'):
  import shutil;os.makedirs(os.environ['SHOTS'],exist_ok=True)
  for f in folder.glob('papers-*.png'):shutil.copy(f,os.environ['SHOTS'])
 b.close()
if getattr(sys,'exitcode',0):sys.exit(1)
