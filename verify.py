"""Local end-to-end checks using the installed Chrome and a simulated camera."""
import argparse
import base64
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
from threading import Thread

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'artifacts'
SAMPLES = [
    'Laughing_Cat_Meme_Download.mp4',
    'Narendra_Modi_Ji_Dancing_Meme_Download.mp4',
    'Salman_Khan_And_Modi_Meme_Template_Video_Download.mp4',
    'Mr_Fresh_Cat_Meme_Funny_Memes_Download.mp4',
    'Salman_Khan_Mai_Aajau_Kya_Apni_Par_Meme_Download.mp4',
]


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if not self.path.startswith('/ascii/'):
            return self.send_error(404)
        self.path = self.path.removeprefix('/ascii')
        super().do_GET()

    def log_message(self, *args):
        pass


def run(browser, url, files, photos):
    errors = []
    page = browser.new_page(viewport=dict(width=1366, height=850))
    page.set_default_timeout(6500)
    # Keep Chrome's native chooser interception active across reloads and keyboard shortcuts.
    page.on('filechooser', lambda _: None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.on('request', lambda r: errors.append(r.url) if not r.url.startswith((url, 'blob:', 'data:')) else None)
    page.add_init_script("""{
      const devices = navigator.mediaDevices;
      const get = devices.getUserMedia.bind(devices);
      window.tracks = [];
      devices.getUserMedia = async options => {
        const stream = await get(options);
        tracks.push(...stream.getTracks());
        return stream;
      };
    }""")
    page.add_init_script("document.addEventListener('change', e => { if(e.target.id==='file') window.sourceClip=e.target.files[0] }, true)")
    page.goto(url)
    page.evaluate('document.fonts.ready')
    loc = page.locator
    key = page.keyboard.press
    button = lambda name: page.get_by_role('button', name=name, exact=True)

    def shot(name):
        page.wait_for_timeout(200)
        assert page.evaluate("document.body.scrollWidth <= innerWidth")
        page.screenshot(path=OUT / (name + '.png'))

    def upload(path):
        with page.expect_file_chooser() as chooser:
            key('u')
        chooser.value.set_files(path)
        expect(loc('#title')).to_contain_text(path.name)
        expect(loc('#output')).to_be_visible()

    def snapshot():
        return loc('#output').evaluate('canvas => canvas.toDataURL()')

    def preset(number):
        key('p')
        expect(loc('#menu button')).to_have_count(2)
        key(str(number))
        expect(loc('#panel')).to_be_hidden()

    def download(name):
        with page.expect_download(timeout=60000) as event:
            button(name).click()
        dest = OUT / event.value.suggested_filename
        event.value.save_as(dest)
        assert dest.stat().st_size > 20
        return dest

    def replay():
        duration, audio = loc('#menu a').evaluate("""async a => {
          const v = document.createElement("video");
          v.src = a.href;
          v.muted = true;
          await v.play();
          const audio = v.captureStream().getAudioTracks().length;
          v.pause();
          return [v.duration, audio];
        }""")
        assert duration > .2 and audio == 0
        return duration

    shot('desktop')
    assert loc('#expand').count() == 0
    background = loc('#background').evaluate('c=>c.toDataURL()')
    tree = loc('#tree').evaluate('c=>c.toDataURL()')
    page.wait_for_timeout(300)
    assert tree != loc('#tree').evaluate('c=>c.toDataURL()')
    assert background != loc('#background').evaluate('c=>c.toDataURL()')
    key('m')
    expect(loc('#restore')).to_be_visible()
    key('m')
    key('f')
    assert loc('#terminal').bounding_box()['width'] == 1366
    key('f')
    old = loc('#terminal').bounding_box()
    page.mouse.move(old['x']+220, old['y']+20)
    page.mouse.down()
    page.mouse.move(50, 20)
    page.mouse.up()
    assert loc('#terminal').bounding_box()['x'] == 0
    key('Alt+ArrowLeft')
    assert loc('#terminal').bounding_box()['width'] < old['width']
    page.reload()
    page.wait_for_function("document.querySelector('#tree').width === document.querySelector('#tree').clientWidth")
    page.evaluate("document.fonts.ready")
    for w, h in [(390,844),(844,390),(320,568)]:
        page.set_viewport_size(dict(width=w, height=h))
        shot('home-' + str(w))
    page.set_viewport_size(dict(width=1366, height=850))
    print('Window, animation, keyboard and viewport checks passed')

    for path in files:
        upload(path)
        page.wait_for_function("Number(document.querySelector('#timeline').value) > .25")
        key('Space')
        expect(loc('#play')).to_contain_text('Play')
        t = float(loc('#timeline').input_value())
        key('ArrowRight')
        page.wait_for_function("t => +document.querySelector('#timeline').value > t", arg=t)
        assert snapshot().startswith("data:image/png")
        if 'And_Modi' in path.name:
            shot('ultrawide')
        print('Played and sought', path.name)

    duration = float(loc('#timeline').get_attribute('max'))
    key('e')
    button('Export full video').click()
    expect(loc('#export')).to_contain_text('Cancel')
    key('Escape')
    key('e')
    download('Export full video')
    assert abs(replay() - duration) < 1
    key('Escape')
    print('Silent export, cancellation and replay passed')

    upload(files[-2] if len(files)>1 else files[0])
    page.wait_for_timeout(800)
    key('Space')
    shot('original-video')
    expect(loc('#status')).to_contain_text('192')
    key('s')
    shot('controls')
    loc('#setting-resolution_columns').fill('140')
    expect(loc('#status')).to_contain_text('140')
    for section in loc('summary').all()[1:]:
        section.click()
    for name, value in [('gamma','1.3'), ('contrast','1.2'), ('brightness','5'),
                        ('line_height','1.1'), ('letter_spacing_px','0.4'),
                        ('font_size_px','12'), ('r','0.4'), ('aspect_ratio_correction','0.55')]:
        loc('#setting-'+name).fill(value)
    loc('#setting-invert').check()
    loc('#setting-enabled').check()
    assert loc('#setting-blend_weight').input_value() == '0.7'
    loc('#setting-character_ramp').fill('Xo. ')
    loc('#setting-dithering').select_option('floyd_steinberg')
    button('Reset to preset').click()
    expect(loc('#setting-resolution_columns')).to_have_value('192')
    key('Escape')
    print('Control edits and reset passed')

    # Decode a source still, then exercise the same file picker as for an original photo.
    still = loc('#file').evaluate("""async input => {
      const video = document.createElement('video');
      video.src = URL.createObjectURL(input.files[0] || window.sourceClip);
      await new Promise(resolve => { video.onloadeddata = resolve; });
      await new Promise(resolve => {
        video.onseeked = resolve;
        video.currentTime = Math.min(1,video.duration/2);
      });
      const c = document.createElement('canvas');
      c.width = video.videoWidth; c.height = video.videoHeight;
      c.getContext('2d').drawImage(video, 0, 0);
      URL.revokeObjectURL(video.src);
      return c.toDataURL().split(',')[1];
    }""")
    sample = OUT/'source-frame.png'
    sample.write_bytes(base64.b64decode(still))
    for photo in [*photos, sample]:
        upload(photo)
        expect(loc('#timeline')).to_be_hidden()
    for i in (1,2):
        preset(i)
        is_gray, shades = loc('#output').evaluate("""c => {
          const p = c.getContext('2d').getImageData(0,0,c.width,c.height).data;
          const values = new Set();
          let gray = true;
          for(let i=0;i<p.length;i+=4) {
            if(p[i]!==p[i+1] || p[i+1]!==p[i+2]) gray=false;
            values.add(p[i]);
          }
          return [gray,values.size];
        }""")
        assert is_gray == (i == 1) and shades >= 64, (i, is_gray, shades)
        expect(loc('#message')).to_be_hidden(timeout=5500)
        shot('original' if i == 1 else 'colored')
    print('Still upload, grayscale, color and shading passed')

    key('e')
    text = download('Save TXT').read_text(encoding='utf-8')
    assert len(set(text)) >= 4, 'Insufficient character detail in test image'
    ansi = download('Save ANSI').read_text(encoding='utf-8')
    assert re.sub(r'\x1b\[[\d;]+m', '', ansi) == text
    assert all(len(line) == 192 for line in text.splitlines())
    assert download('Save PNG').read_bytes() == base64.b64decode(snapshot().split(',')[1])
    key('Escape')
    print('TXT, ANSI and PNG parity passed')
    key('s')
    loc('summary').nth(2).click()
    loc('#setting-color_mode').select_option('ansi_256')
    loc('#setting-fps').fill('0')
    key('Escape')
    upload(files[0])
    old = snapshot()
    page.wait_for_timeout(350)
    assert old == snapshot()
    expect(loc('#play')).to_be_hidden()
    page.set_viewport_size(dict(width=390,height=844))
    loc('footer button[data-key=s]').click()
    shot('phone-settings')
    loc('#back').click()
    key('Escape')
    preset(1)
    loc('#prompt button[data-key=c]').click()
    expect(loc('#camera')).to_be_visible()
    page.wait_for_timeout(600)
    shot('camera-simulated')
    key('c')
    expect(loc('#menu button').nth(2)).to_be_visible()
    loc('#menu button').nth(2).click()
    page.wait_for_function('tracks.length === 2 && tracks[0].readyState === "ended"')
    expect(loc('#camera')).to_be_visible()
    key('e')
    button('Record camera').click()
    page.wait_for_timeout(1300)
    with page.expect_download():
        key('e')
    replay()
    key('Escape')
    key('Escape')
    assert page.evaluate("tracks.every(t=> t.kind === 'video' && t.readyState === 'ended')")
    page.evaluate("""() => {
        navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Denied','NotAllowedError'));
    }""")
    key('c')
    expect(loc('#message')).to_contain_text('denied')
    loc('#file').set_input_files(dict(name='bad.png', mimeType='image/png', buffer=b'bad'))
    expect(loc('#message')).to_contain_text('Cannot decode')
    assert not errors, errors
    print('Camera switch, stop, recording, permission denial, bad input and subpath checks passed')
    phone = browser.new_page(viewport=dict(width=390, height=844), device_scale_factor=2,
                             is_mobile=True, has_touch=True)
    phone.on('pageerror', lambda e: errors.append(str(e)))
    phone.on('filechooser', lambda _: None)
    phone.goto(url)
    phone.evaluate('document.fonts.ready')
    phone.wait_for_timeout(350)
    phone.screenshot(path=OUT/'phone.png')
    with phone.expect_file_chooser() as event:
        phone.locator('#prompt button[data-key=u]').tap()
    event.value.set_files(sample)
    phone.wait_for_selector('#output')
    phone.locator('footer button[data-key=s]').tap()
    phone.locator('#menu button').first.tap()
    phone.locator('#menu button').nth(1).tap()
    expect(phone.locator('#message')).to_contain_text('Colored')
    phone.set_viewport_size(dict(width=844, height=390))
    phone.locator('#export').tap()
    expect(phone.get_by_text('Save PNG')).to_be_visible()
    phone.locator('#back').tap()
    phone.wait_for_timeout(1500)
    phone.screenshot(path=OUT/'phone-landscape.png')
    assert not errors, errors
    print('Mobile touch emulation passed')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--clips', type=Path, nargs='+')
    parser.add_argument('--photos', type=Path, nargs='*', default=[])
    args = parser.parse_args()
    clips = args.clips or [Path.home()/'Downloads'/f for f in SAMPLES]
    OUT.mkdir(exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1', 0), lambda *a: Handler(*a, directory=str(ROOT/'docs'))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(channel='chrome', args=[
            '--use-fake-device-for-media-stream=device-count=2', '--use-fake-ui-for-media-stream'])
        try:
            run(browser, f'http://127.0.0.1:{server.server_port}/ascii/', clips, args.photos)
        finally:
            browser.close()
            server.shutdown()

