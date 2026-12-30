"""Exercise the public demo, keyboard boundaries and small-screen manuscript."""
from browser import *

def focus_within(page):
    assert page.evaluate("!!document.activeElement.closest('[role=dialog]')")

def check_screen(page):
    page.evaluate('document.fonts.ready')
    assert page.evaluate("""() => [...document.querySelectorAll(
        '.site,.tk-scroll,.section-title,.tk-top,.source-page,.demo-window,.writing-desk nav'
    )].every(e=>e.clientWidth+1>=e.scrollWidth)""")
    assert page.evaluate("""() => [...document.querySelectorAll('.section-title')].every(
        e=>e.scrollHeight<=e.clientHeight+1)""")

try:
    p.goto(url+'#workspace')
    p.locator('.demo-stage').wait_for()
    p.evaluate("document.fonts.ready")
    assert p.evaluate('document.querySelector(".site").scrollTop>200')
    quote=p.locator('.demo-quote')
    claim=p.locator('.demo-sentence')
    quote.drag_to(claim)
    p.locator('.demo-citation').wait_for()
    p.locator('.demo-citation').click()
    assert 'found' in quote.get_attribute('class')
    p.locator('.demo-guide button').click()
    assert 'clearing' in quote.inner_text()
    quote.focus()
    for selector in ('.demo-sentence','.demo-citation','.demo-quote'):
        p.keyboard.press('Enter')
        p.wait_for_function('selector=>document.activeElement.matches(selector)',arg=selector)
    assert '15' in p.locator('.demo-citation').inner_text()
    p.locator('.demo-bar button').click()
    assert not p.locator('.demo-citation').count()
    for w in [320,390,768,821,1024,1440]:
        p.set_viewport_size({'width':w,'height':844})
        check_screen(p)
    assert not p.evaluate("indexedDB.databases()")
    print('Drag, keyboard, reset, second passage, responsive widths and database isolation passed')

    q=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce').new_page()
    q.set_default_timeout(4800)
    q.goto(url)
    q.get_by_text('Try the demo',exact=False).first.tap()
    for n in ('.demo-quote','.demo-sentence','.demo-citation'):
        q.locator(n).tap()
    assert 'found' in q.locator('.demo-quote').get_attribute('class')
    assert q.locator('.demo-thread path').evaluate("el=>getComputedStyle(el).animationName")=='none'
    q.goto(url+'?app')
    click(q,'Try a sample thesis')
    q.locator('.section-title').first.wait_for()
    check_screen(q)
    click(q,'Read')
    q.locator('.read-cite').first.tap()
    q.locator('.reference button').first.tap()
    q.locator('.source-page').wait_for()
    check_screen(q)
    q.locator('.source-reader button').first.tap()
    q.get_by_label('Filter passages').wait_for()
    assert q.get_by_label('Filter passages').input_value()
    q.locator('.writing-desk').get_by_role('button',name='Manuscript',exact=True).tap()
    click(q,'+ Add section')
    text='This heading should wrap to as many lines as the phone requires to show every word.'
    q.locator('.section-title').last.fill(text)
    q.get_by_label('Manuscript text').last.fill('This is a test claim.')
    q.locator('.add-ref').last.tap()
    q.locator('.cite-picker select').last.select_option(index=1)
    click(q,'Add citation')
    q.locator('.draft').last.locator('.refs button').nth(1).wait_for()
    q.set_viewport_size({'width':320,'height':740})
    check_screen(q)
    q.wait_for_timeout(550)
    q.reload()
    q.locator('.section-title').first.wait_for()
    assert q.locator('.section-title').last.input_value()==text
    assert q.locator('.draft').last.locator('.refs button').count()==2
    print('Touch demo, reduced motion, reader round trip and mobile citation persistence passed')
    click(q,'Canvas')
    check_screen(q)
    click(q,'Backups')
    for key in ['Tab']*13+['Shift+Tab']*13:
        q.keyboard.press(key)
        focus_within(q)
        assert q.locator(".tk-dialog").evaluate("el=>el.previousElementSibling.inert")
    q.keyboard.press('Escape')
    q.locator('.tk-dialog').wait_for(state='hidden')
    assert q.evaluate('document.activeElement.textContent')=='Backups'
    print('Dialog focus loop and restoration passed')
finally:
    b.close()
