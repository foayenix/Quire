"""Scanned pages and fonts that need PDF.js's own decoders and tables, online and then offline."""
from browser import *
fixture=Path(__file__).resolve().parent/'fixtures'/'scans.pdf'
KINDS=['JPEG 2000 scan','Fax scan','JBIG2 scan','Chinese text']
def pages(p,when):
 for n,kind in enumerate(KINDS,1):
  p.get_by_label('Page',exact=True).select_option(str(n))
  # The scans all show the same bars, which ink three tenths of the page. Blank and solid black both fail.
  low,high=(.0005,.02) if kind=='Chinese text' else (.28,.33)
  p.wait_for_function("([low,high])=>{const c=document.querySelector('.pdf-reader canvas');if(!c)return false;const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]<200)n++;const ink=n/c.width/c.height;return ink>low&&ink<high}",arg=[low,high],timeout=6000)
  if kind=='Chinese text':assert '中文研究方法与证据' in p.locator('.textLayer').inner_text()
  if kind=='JBIG2 scan':snap(p,'scan')
  print('PASS',when,kind)
try:
 p=start()
 p.on('console',lambda m:print('  ',m.text[:160]) if m.type=='warning' and 'system font' not in m.text else None)
 p.goto(url+'?app')
 p.evaluate("navigator.serviceWorker.ready.then(()=>true)")
 # The service worker takes charge of the page from the next visit
 p.reload()
 click(p,'Begin empty');click(p,'Import source')
 p.locator('input[accept="application/pdf"]').set_input_files(fixture)
 click(p,'Add to canvas')
 p.locator('.q-source-card').dblclick()
 pages(p,'online')
 p.wait_for_timeout(1000)
 srv.shutdown();srv.server_close()
 p.reload()
 p.locator('.q-source-card').dblclick()
 pages(p,'offline')
finally:
 if os.getenv('SHOTS'):
  import shutil;os.makedirs(os.environ['SHOTS'],exist_ok=True)
  for f in Path(work.name).glob('*.png'):shutil.copy(f,os.environ['SHOTS'])
 b.close()
