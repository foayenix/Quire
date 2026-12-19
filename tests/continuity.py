"""Follow a passage across reading, drafting, a restart and a return from search."""
from browser import *

try:
 createpdf()
 p.goto(url+'?app')
 click(p,'Begin empty')
 for _ in range(2):
  click(p,'Import source')
  p.locator('input[accept="application/pdf"]').set_input_files(Path(work.name)/'tok-test.pdf')
  click(p,'Add to canvas')
 cards=p.locator('.q-source-card')
 cards.nth(1).wait_for()
 p.wait_for_timeout(400)
 a,c=[cards.nth(i).bounding_box() for i in range(2)]
 assert any(x['x']+x['width']<=y['x'] or x['y']+x['height']<=y['y'] for x,y in [(a,c),(c,a)])
 cards.last.dblclick()
 p.locator('.textLayer span').first.wait_for()
 p.get_by_label('Next page').click()
 p.locator('.textLayer span').filter(has_text='Page 2').last.dblclick()
 click(p,'Highlight')
 note='Check sampling at the third site.'
 p.locator('textarea').fill(note)
 click(p,'Write from passage')
 desk=p.locator('.writing-desk')
 assert note in desk.locator('.working-note').inner_text()
 snap(p,'passage')
 field=p.get_by_label('Manuscript text')
 field.fill('Three locations were surveyed. The study took place in 2020.')
 desk.locator('.add-ref').first.click()
 assert desk.locator('.cite-picker select').last.input_value()
 click(p,'Add citation')
 assert not desk.locator('.working-note').count()
 click(desk,'Plan')
 task='Compare the field sites with the pilot.'
 p.locator('#next-session').fill(task)
 snap(p,'plan')
 p.locator('.writing-desk').get_by_text('Saved ·',exact=False).first.wait_for()
 p.reload()
 click(p,'Continue')
 assert p.locator('#next-session').input_value()==task
 click(desk,'Mark done')
 click(desk,'Undo')
 assert p.locator('#next-session').input_value()==task
 click(desk,'Resume reading →')
 p.locator('.textLayer span').first.wait_for()
 assert p.get_by_label('Page',exact=True).input_value()=='2'
 click(p,'← Plan')
 click(desk,'Resume writing →')
 assert field.evaluate('el=>document.activeElement===el')
 assert 'surveyed' in field.input_value()
 click(desk,'Close')
 click(p,'Library')
 search=p.get_by_placeholder('Search your reading…')
 search.fill('sampling')
 row=p.locator('.tk-library button').filter(has_text=note)
 assert row.count()==1
 row.click()
 p.locator('.textLayer span').first.wait_for()
 assert p.get_by_label('Page',exact=True).input_value()=='2'
 click(p,'← Library')
 assert search.input_value()=='sampling'
 p.get_by_role('button',name='Back to canvas').click()
 for w in [390,320]:
  p.set_viewport_size({'width':w,'height':780})
  snap(p,'canvas'+str(w))
  click(p,'Continue')
  snap(p,'plan'+str(w))
  assert desk.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
  click(desk,'Canvas')
 print('PASS passage, search, separate imports, resume, restart, mobile')
finally:
 b.close()
