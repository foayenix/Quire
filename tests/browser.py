from playwright.sync_api import sync_playwright
import http.server, threading, os, sys, traceback, zipfile, fitz, re, tempfile
from pathlib import Path
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
work=tempfile.TemporaryDirectory()
legacy=Path(os.environ.get('LEGACY_DIST','../old/dist')).resolve()
os.chdir('dist')
# The default queue of five drops connections while an update fetches every file at once
http.server.ThreadingHTTPServer.request_queue_size=128
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=srv.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{srv.server_port}/'
pw=sync_playwright().start()
b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'))
def start(w=1440,h=900):
 p=b.new_context(viewport={'width':w,'height':h}).new_page()
 p.set_default_timeout(4400)
 p.on('pageerror',lambda x:print('ERROR',str(x)[:300]))
 p.on('console',lambda x:print(x.type,x.text[:230]) if x.type=='error' else None)
 return p
def snap(p,n):
 p.evaluate('document.fonts.ready')
 p.wait_for_timeout(300)
 p.screenshot(path=str(Path(work.name)/(n+'.png')))
def click(p,t):p.get_by_text(t,exact=True).first.click()
def ui(p):return p.locator('body').inner_text()
def createpdf():
 doc=fitz.open()
 for j in [1,2]:
  a=doc.new_page()
  a.insert_text((60,75),'Evidence Across Studies',fontsize=22)
  a.insert_text((60,120),'Field surveys included three sites in 2020. Page '+str(j)+'.')
 doc.set_metadata({'title':'Evidence Across Studies','author':'A. Example'})
 doc.save(str(Path(work.name)/'tok-test.pdf'))
p=start()
