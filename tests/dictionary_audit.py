"""离线逐字检查字典实际 SVG、笔数提示、单步和降级状态。"""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_EXECUTABLE'))
    page = browser.new_page(offline=True, viewport={'width': 320, 'height': 800})
    page.goto((root / 'learn.html').as_uri() + '#dictionary')
    page.wait_for_selector('#glyph svg')
    result = page.evaluate('''async () => {
        const $ = id => document.getElementById(id);
        const chars = Object.keys(Unihan);
        // 预载全部分片，测试入口仍使用页面的查字表单。
        await Practice.load(chars.join(''));
        await Practice.loadDictionaryChar('沊');
        await Promise.all([...mogeExtraChars].map(c=>Practice.loadDictionaryChar(c)));
        const counts = {outline:0, diagram:0, code:0, missing:0};
        const differences = [], errors = [];
        for (const c of chars) {
            $('search').elements[0].value = c;
            $('search').requestSubmit();
            await new Promise(resolve=>{
                const observer = new MutationObserver(()=>{
                    observer.disconnect();
                    resolve();
                });
                observer.observe($('progress'),{childList:true});
            });
            const n = Unihan[c][1], hint = $('orderHint').textContent;
            const paths = [...$('glyph').querySelectorAll('path')];
            const m = paths.length, steps = $('orderSteps').childElementCount;
            const kind = Practice.paths[c] ? 'outline' : mogeComponents[c] || mogeOrder.triples[c] ? 'diagram' : mogeOrder.codes[c] ? 'code' : 'missing';
            counts[kind]++;
            if (kind === 'outline' && m !== n) {
                differences.push(`${c}${n}/${m}`);
                if (hint !== `字典标注 ${n} 笔，本字形演示 ${m} 笔。`) errors.push(c+' count');
            }
            if (m !== (kind==='outline' ? Practice.paths[c].length : kind==='diagram' ? n : 0)
                || steps !== (mogeOrder.codes[c] ? n : 0)
                || $('play').disabled !== (kind==='missing') || $('step').disabled !== $('play').disabled) errors.push(c+' state');
            if (!m) continue;
            $('step').click();
            if (paths[0].getAttribute('fill') !== '#be462e' || $('progress').textContent !== `1 / ${m} 笔`) errors.push(c+' step');
            const box = $('glyph').querySelector('svg').getBoundingClientRect();
            for (const [i,path] of paths.entries()) {
                const b = path.getBoundingClientRect();
                if (!(b.width>0 && b.height>0 && b.left>=box.left-.1 && b.top>=box.top-.1 && b.right<=box.right+.1 && b.bottom<=box.bottom+.1)) errors.push(c+':'+(i+1));
            }
        }
        return {counts,differences,errors};
    }''')
    browser.close()
    print(result['counts'], len(result['differences']), ' '.join(result['differences']))
    assert not result['errors'], (len(result['errors']), result['errors'][:30])
