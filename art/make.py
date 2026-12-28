# يرسم الأيقونات من ملف SVG واحد
import sys, pathlib
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).parent; out = here.parent; svg = (here / 'icon.svg').read_text()
with sync_playwright() as p:
    b = p.chromium.launch(); 
    def shot(name, size, body, clear=False):
        pg = b.new_page(viewport={'width': size, 'height': size}); pg.set_content(f'<style>*{{margin:0}}svg{{display:block;width:{size}px;height:{size}px}}</style>{body}'); pg.screenshot(path=str(out / name), omit_background=clear); pg.close()
    for n, s in (('icon-180.png', 180), ('icon-192.png', 192), ('icon-512.png', 512)): shot(n, s, svg)
    shot('icon-mask.png', 512, svg.replace('viewBox="0 0 512 512"', 'viewBox="-64 -64 640 640"').replace('<rect width="512" height="512" ', '<rect x="-64" y="-64" width="640" height="640" '))
    shot('badge.png', 96, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><path fill="#fff" fill-rule="evenodd" d="M26 12h44a14 14 0 0 1 14 14v44a14 14 0 0 1-14 14H26a14 14 0 0 1-14-14V26a14 14 0 0 1 14-14Zm2.5 38.500 13.500 13.500a4 4 0 0 0 5.800-.2L70 38.600a4.600 4.600 0 0 0-7-6L44.600 53.800l-9.500-9.700a4.600 4.600 0 0 0-6.600 6.400Z"/></svg>', True)
    b.close()
