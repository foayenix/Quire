"""Check the standalone Unpick example, then real PDFs when UNPICK_PAPER_DIR is set."""
import os
import re
from pathlib import Path

from playwright.sync_api import expect

# browser.py starts the local production server and changes into dist.
papers = Path(os.environ['UNPICK_PAPER_DIR']).resolve() if os.getenv('UNPICK_PAPER_DIR') else None
screens = Path(os.environ['UNPICK_SCREEN_DIR']).resolve() if os.getenv('UNPICK_SCREEN_DIR') else None
from browser import b, p, start, ui, url

errors = []
refs = '.ub-refs .ub-slip'
passages = '.ub-text .ub-slip'
edges = 'svg.ub-lines path.ub-edge'


def watch(page):
    page.set_default_timeout(16000)
    page.on('pageerror', lambda error: errors.append(str(error)))


def button(label):
    return p.get_by_role('button', name=re.compile(re.escape(label), re.I)).first


def shot(name):
    if screens:
        screens.mkdir(parents=True, exist_ok=True)
        p.screenshot(path=str(screens / ('board-' + name + '.jpg')), quality=82)


def widths(stage):
    for width in (320, 390, 768, 821, 1200):
        p.set_viewport_size({'width': width, 'height': 850})
        p.evaluate('document.fonts.ready')
        p.evaluate('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))')
        overflow = p.evaluate("""() => [...document.querySelectorAll(
            'html,body,.up-shell,.up-head,.up-tabs,.ub-board,.ub-tools,.ub-desk,.ub-details'
        )].filter(e => e.clientWidth && e.scrollWidth > e.clientWidth + 2)
          .map(e => [e.className, e.clientWidth, e.scrollWidth])""")
        assert not overflow, (stage, width, overflow)
        offscreen = p.locator('.ub-desk .ub-slip').evaluate_all("""cards =>
            cards.filter(c => {
                const r = c.getBoundingClientRect()
                return r.width && (r.left < -2 || r.right > innerWidth + 2)
            }).map(c => c.innerText)""")
        assert not offscreen, (stage, width, offscreen)
        assert p.locator(edges).evaluate_all("""paths => paths.every(path =>
            path.getAttribute('d') && !/NaN|Infinity/.test(path.getAttribute('d')) && path.getTotalLength() > 0
        )""")
        if width in (390, 1200):
            shot(f'{stage}-{width}')


def reorder():
    # Use positions so the test also works when CSS controls column order.
    identify = """([selector, expected]) => {
        const names = Array.from(document.querySelectorAll(selector))
            .sort((a,b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
            .map(el => el.innerText.match(/Abo|Etuk|Gbolade|Soladoye/i)?.[0])
        return expected ? JSON.stringify(names) === JSON.stringify(expected) : names
    }"""
    column = p.locator(refs)
    original = p.evaluate(identify, [refs, None])
    assert all(original) and len(set(original)) == 4, original
    first = column.filter(has_text=original[0]).first
    second = column.filter(has_text=original[1]).first
    first.press('ArrowDown')
    swapped = [original[1], original[0], *original[2:]]
    p.wait_for_function(identify, arg=[refs, swapped], timeout=3500)

    # A drag back up should restore the original order and preserve all links.
    a, z = first.bounding_box(), second.bounding_box()
    p.mouse.move(a['x'] + a['width'] / 2, a['y'] + a['height'] / 2)
    p.mouse.down()
    p.mouse.move(z['x'] + z['width'] / 2, z['y'] + z['height'] / 4, steps=12)
    p.mouse.up()
    p.wait_for_function(identify, arg=[refs, original], timeout=3500)
    expect(p.locator(edges)).to_have_count(8)


def demo():
    p.goto(url + '?unpick-demo')
    p.locator('.ub-desk').wait_for()
    expect(p.locator(refs)).to_have_count(4)
    expect(p.locator(passages)).to_have_count(3)
    expect(p.locator(edges)).to_have_count(8)
    expect(p.locator(refs + '[aria-pressed=true]')).to_contain_text('Gbolade')
    expect(p.locator(edges + '.is-on')).to_have_count(3)
    widths('demo')
    reorder()
    p.locator(refs).filter(has_text='Abo').first.click()
    expect(p.locator(edges + '.is-on')).to_have_count(2)
    expect(p.locator('.ub-details')).to_contain_text('Abo')
    p.locator(passages).filter(has_text=re.compile(r'p\.\s*3\b|115|one hundred and fifteen', re.I)).first.click()
    expect(p.locator('.ub-details')).to_contain_text(re.compile(r'\b10\b|Olowokudejo'))
    shot('passage')
    button('Focus on this passage').click()
    all_refs = set()
    for group in range(3):
        labels=p.locator(refs).evaluate_all('cards => cards.map(el=>el.dataset.slip)')
        all_refs.update(labels)
        if group<2:
            button('Next sources').click()
    assert len(all_refs)==10, all_refs
    button('Whole paper').click()
    p.locator('.ub-desk').wait_for(state='hidden')
    expect(p.locator('.uo-bundle path')).to_have_count(15)
    widths('overview')
    p.get_by_label('Jump to a cited page').select_option('4')
    p.locator('.uo-entry').first.click()
    expect(p.locator(refs+'[aria-pressed=true]')).to_contain_text('Gbolade')
    button('Whole paper').click()
    button('Cards').click()
    p.locator('.ub-desk').wait_for()

    assert not p.evaluate('indexedDB.databases()'), 'The public example opened a local library'
    print('Demo, connected passages, source selection, responsive widths, reorder and isolation passed')


def imported(path, count):
    p.goto(url + '?app&unpick')
    p.locator('input[aria-label="Paper to unpick"]').set_input_files(str(path))
    button('Rebuild as new project').click(timeout=60000)
    p.locator('.ub-desk').wait_for(timeout=30000)
    expect(p.locator('.ub-total').first).to_contain_text(re.compile(rf'\b{count}\b'))
    p.locator(edges).first.wait_for(state='attached')
    widths(path.stem)
    if path.stem=='ezuruike':
        expect(p.locator(edges)).to_have_count(8)
        expect(p.locator(refs+'[aria-pressed=true]')).to_contain_text('Gbolade')
        p.locator(passages).filter(has_text='mannii').click()
        button('Trace sentence').click()
        expect(p.locator('.up-source h3')).to_contain_text('Inventory of antidiabetic plants')
        button('Board').click()
    # Board order survives a restart without reordering the manuscript.
    first=p.locator(refs).first
    moved=first.get_attribute('data-slip')
    first.press('ArrowDown')
    expect(p.locator(refs).nth(1)).to_have_attribute('data-slip',moved)
    p.wait_for_function("() => !document.querySelector('.save-status')?.innerText.includes('Saving')")
    p.reload()
    expect(p.locator(refs).nth(1)).to_have_attribute('data-slip',moved)
    p.locator(passages).first.click()
    button('Trace sentence').click()
    p.locator('.up-sentence[aria-current=true]').first.wait_for()
    p.locator('.up-tabs').get_by_role('button', name='Board', exact=True).click()
    p.locator(refs).first.click()
    button('Reverse trace').click()
    p.locator('.up-aside .up-listing').first.wait_for()
    p.locator('.up-tabs').get_by_role('button', name='Board', exact=True).click()
    button('Whole paper').click()
    p.locator('.ub-desk').wait_for(state='hidden')
    expect(p.locator('.uo-bundle path')).to_have_count(count)
    widths(path.stem + '-overview')
    p.locator('.uo-entry').first.click()
    expect(p.locator('.ub-desk')).to_be_visible()
    button('Whole paper').click()
    button('Cards').click()
    p.locator('.ub-desk').wait_for()
    print(f'{path.name} opened on Board with {count} links. Trace, reverse and overview passed')


try:
    watch(p)
    demo()
    if papers:
        fixtures = [('bransen.pdf', 12)]
        if (papers / 'ezuruike.pdf').is_file():
            fixtures.append(('ezuruike.pdf', 658))
        for filename, count in fixtures:
            p.context.close()
            p = start(1200, 850)
            watch(p)
            imported(papers / filename, count)
    assert not errors, errors
except Exception:
    print(ui(p)[:900], ui(p)[-500:])
    shot('error')
    raise
finally:
    b.close()
