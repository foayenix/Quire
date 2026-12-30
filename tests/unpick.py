"""Production build. Supply the local Bransen and Decroos fixtures documented in unpick-papers.md."""
from pathlib import Path
import os

papers = Path(os.environ["UNPICK_PAPER_DIR"]).resolve()
from browser import *

p.set_default_timeout(16000)
errors = []
p.on('pageerror', lambda e: errors.append(str(e)))
def button(text):
    return p.get_by_role('button', name=text, exact=True).first

def enter_trace():
    nav=p.locator('.up-tabs')
    nav.wait_for()
    if nav.get_by_role('button', name='Board', exact=True).get_attribute('aria-pressed')=='true':
        button('Trace').click()

def trace_reference():
    enter_trace()
    p.get_by_label('Search paper').fill('We convert our match')
    p.locator('.up-sentence').first.click()
    p.locator('.up-source h3').filter(has_text='Actions Speak Louder').wait_for()

def widths():
    for w in [320,390,768,821,1200]:
        p.set_viewport_size({'width':w,'height':850})
        p.evaluate("document.fonts.ready")
        wide = p.evaluate("""() => [...document.querySelectorAll(
        '.up-shell,.up-head,.up-grid,.up-tools,.up-read,.up-tabs,.up-aside,.up-map,.up-source,.up-main,.up-load,.up-pages'
        )].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.clientWidth,e.scrollWidth])""")
        assert not wide, (w,wide)

def snapshot(name):
    if os.getenv('UNPICK_SCREEN_DIR'):
        p.screenshot(path=str(Path(os.environ['UNPICK_SCREEN_DIR'])/(name+'.jpg')),quality=76)

try:
    p.goto(url+'?app')
    click(p,'Begin empty')
    p.locator('.q-title-input').fill('Existing work')
    button('Unpick').click()
    paper=p.locator('input[aria-label="Paper to unpick"]')
    paper.set_input_files({'name':'bad.pdf','mimeType':'application/pdf','buffer':b'invalid'})
    p.get_by_role('alert').first.wait_for()
    paper.set_input_files(str(papers/'bransen.pdf'))
    button('Rebuild as new project').wait_for()
    assert '10 references' in ui(p) and '12 of 12' in ui(p), ui(p)
    p.get_by_label('Project title',exact=True).fill('Rebuilt paper')
    widths()
    snapshot('import')
    button('Rebuild as new project').click()
    p.locator('.ub-desk').wait_for()
    enter_trace()
    p.locator('.up-sentence').first.wait_for()
    widths()
    snapshot('explorer')
    p.locator('.up-sentence[aria-current=true] .up-marker').nth(2).click()
    assert '[3]' in p.locator('.up-source .up-eyebrow').inner_text()
    button('Edit source').click()
    p.locator('dialog[open]').wait_for()
    p.keyboard.press('Escape')
    p.locator('dialog[open]').wait_for(state='hidden')
    p.locator('.up-shell').wait_for()
    p.set_viewport_size({'width':390,'height':844})
    p.locator('.up-back').click()
    p.get_by_label('Search paper').fill('We convert our match')
    p.locator('.up-sentence').first.click()
    snapshot('phone')
    p.locator('.up-source button').filter(has_text='Reverse trace').click()
    p.locator('.up-aside .up-listing').first.click()
    p.locator('.up-back').click()
    p.set_viewport_size({'width':1200,'height':850})
    print('Import, invalid file and responsive checks passed')
    trace_reference()
    p.locator('.up-source button').filter(has_text='Reverse trace').click()
    assert p.locator('.up-aside .up-listing').count()==2
    p.locator('.up-aside .up-listing').first.click()
    p.locator('.up-aside button').filter(has_text='Open PDF').click()
    p.locator('.pdf-reader .textLayer span').first.wait_for()
    button('Back to Unpick').click()
    p.locator('.up-source h3').filter(has_text='Actions Speak Louder').wait_for()
    p.locator('input[aria-label="Reference PDF"]').set_input_files(str(papers/'decroos.pdf'))
    button('Attach this PDF').click()
    button('Search PDF').click()
    p.get_by_label('Find phrase in reference').fill('SPADL')
    p.locator('.tk-evidence blockquote').filter(has_text='SPADL').wait_for()
    button('Supports').click()
    p.locator('.te-verdict').wait_for()
    snapshot('evidence')
    widths()
    print('Reverse trace, original PDF navigation and human evidence check passed')
    button('Argument map').click()
    p.locator('.up-timeline button').nth(1).click()
    widths()
    snapshot('map')
    button('Read from here →').click()
    p.locator('.up-marker').first.click()
    button('Canvas').click()
    p.locator('.q-source-card').first.wait_for()
    assert p.locator('.q-source-card').count()==11
    p.locator('.q-sentence + sup').first.wait_for()
    p.locator('.react-flow__viewport svg path[stroke-linecap="round"]').first.wait_for(state='attached')
    snapshot('canvas')
    button('Backups').click()
    with p.expect_download() as dl:click(p,'Download full backup')
    f=Path(work.name)/'unpick.tokasi'
    dl.value.save_as(f)
    assert f.read_bytes()[:8]==b"TOKASI02"
    p.locator('input[accept=".tokasi"]').set_input_files(f)
    click(p,'Restore as copies')
    p.locator('.up-shell').wait_for()
    assert '(restored)' in ui(p)
    trace_reference()
    p.locator('.te-verdict').wait_for()
    p.context.set_offline(True)
    p.reload()
    p.locator('.up-shell').wait_for()
    trace_reference()
    p.locator('.te-verdict').wait_for()
    print('Restored and reopened offline with both PDF files and saved decision')
    button('Edit block').click()
    editor=p.locator('textarea[aria-label="Manuscript text"]').evaluate_all(
        "items=>items.findIndex(i=>i.value.includes('We convert our match'))")
    assert editor>=0
    field=p.locator('textarea[aria-label="Manuscript text"]').nth(editor)
    field.fill(field.input_value().replace('We convert our match','We updated our match'))
    p.locator('.writing-desk').get_by_text('Unpick',exact=True).click()
    enter_trace()
    p.get_by_label('Search paper').fill('We updated our match')
    p.locator('.up-sentence').first.click()
    assert p.locator('.te-verdict').count()==0
    assert 'edited' in ui(p).lower()
    button('Confirm link').click()
    button('Manuscript').click()
    while button('Confirm link').count(): button('Confirm link').click()
    click(p,'Spine & export')
    click(p,'Export…')
    with p.expect_download(timeout=25000) as dl:click(p,'Export manuscript')
    doc=zipfile.ZipFile(dl.value.path())
    xml=doc.read('word/document.xml').decode()
    assert 'We updated our match' in xml and 'actions speak louder' in xml.lower()
    assert xml.count('<w:footnoteReference')>=8
    assert xml.count('1. Introduction')==1
    assert xml.index('soccer (e.g.,') < xml.index('<w:footnoteReference') < xml.index('basketball (e.g.,')
    print('Edit invalidated old decision, DOCX export included references')
    p.context.set_offline(False)
    click(p,'Close ✕')
    button('Unpick').click()
    button('New paper').click()
    p.locator('input[aria-label="Paper to unpick"]').set_input_files(str(papers/'decroos.pdf'))
    button('Rebuild as new project').wait_for()
    assert '29 references' in ui(p)
    button('Close').click()
    assert '(restored)' in ui(p)
    enter_trace()
    p.locator('.up-sentence').first.click()
    p.locator('.up-aside summary').filter(has_text='Link a reference manually').click()
    p.get_by_label('Reference to link').select_option(index=1)
    button('Link to sentence').click()
    button('Unlink this reference').click()
    button('Confirm unlink').click()
    # Process a second PDF offline in a clean phone viewport.
    p.set_viewport_size({'width':390,'height':844})
    button('New paper').click()
    p.context.set_offline(True)
    p.locator('input[aria-label="Paper to unpick"]').set_input_files(str(papers/'decroos.pdf'))
    button('Rebuild as new project').click()
    p.locator('.ub-desk').wait_for()
    enter_trace()
    p.locator('.up-sentence').first.wait_for()
    p.locator('.up-sentence').first.click()
    p.locator('.up-back').click()
    assert '29' in p.locator('.up-tabs').inner_text()
    assert not errors, errors
    print('Second paper and cancellation passed')
except Exception:
    print(ui(p)[:740],ui(p)[-490:]);traceback.print_exc(limit=3);snapshot('error');sys.exit(1)
finally: b.close()
