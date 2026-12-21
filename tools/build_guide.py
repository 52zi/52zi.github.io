"""将各语言 Markdown 编入一个离线可读的静态页面。依赖 markdown-it-py。"""
from pathlib import Path

from markdown_it import MarkdownIt


DOCS = Path(__file__).resolve().parents[1] / 'docs'
markdown = MarkdownIt('commonmark', {'html': False}).enable('table')


def render_guide(path):
    lang = 'zh-CN' if path.name == 'usage.md' else path.stem.split('.')[1]
    title, links, content = path.read_text(encoding='utf-8').split('\n\n', 2)
    # 网页版自带语言选择器，改用站内相对链接，以便直接从磁盘打开。
    actions = links.split(' · ', 1)[1].replace('https://moge.i-dz.com/', '').replace('../examples.pdf', 'examples.pdf')
    content = content.replace('](https://moge.i-dz.com/', '](')
    body = markdown.render(f'{title}\n\n{actions}\n\n{content}')
    hidden = '' if lang == 'zh-CN' else ' hidden'
    return f'<article lang="{lang}"{hidden}>\n{body}</article>'


template = '''<!doctype html>
<!-- 由 tools/build_guide.py 生成，请编辑 docs/usage*.md。 -->
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>使用与打印 · 墨格字帖</title>
  <meta name="description" content="学习如何用墨格字帖制作田字格描红、拼音默写、英文和数字练习纸，校正多音字，设置纸张尺寸，打印或导出 PDF、PNG 和 SVG。">
  <link rel="canonical" href="https://moge.i-dz.com/guide.html">
  <link rel="icon" href="mark.svg">
  <script src="assets/shared/preferences.js?v=8lang1"></script>
  <link rel="stylesheet" href="assets/site/home.css?v=8lang1">
  <link rel="stylesheet" href="assets/shared/preferences.css?v=8lang1">
  <style>
    .prose{max-width:800px;overflow-wrap:anywhere}
    .prose h1{font-size:clamp(28px,5vw,40px);margin-top:0}
    .prose h2{border-top:1px solid var(--line);padding-top:24px}
    .prose p,.prose li{margin:10px 0;color:var(--copy);font-size:16px}
    .prose strong{color:var(--ink)}
    .prose ul,.prose ol{padding-left:1.4em}
    .prose a{text-decoration:underline;text-underline-offset:4px}
    .prose code{font:inherit;background:var(--soft,#edf4ef);padding:1px 4px;border-radius:4px}
    .prose pre{white-space:pre-wrap;background:var(--soft,#edf4ef);padding:16px;border-radius:10px;font:inherit}
    .prose pre code{padding:0}
    table{border-collapse:collapse;font-size:15px;width:100%}
    th,td{text-align:left;vertical-align:top;border:1px solid var(--line);padding:10px}
    th{background:var(--soft,#edf4ef)}
    @media(max-width:560px){.prose{padding-top:32px}table{font-size:14px}td,th{padding:6px}td:first-child{width:24%}td:nth-child(2){width:32%}}
    @media print{header,footer{display:none}.prose{max-width:none;padding:0}tr,li,pre{break-inside:avoid}h2{break-after:avoid}}
  </style>
  <script>
    const pageMessages = {}, extraMessages = {};
    const requested = new URLSearchParams(location.search).get('lang');
    if (Object.hasOwn(Preferences.languages,requested)) document.documentElement.lang = requested;
  </script>
  <link rel="stylesheet" href="assets/shared/navigation.css?v=menu2">
  <script defer src="assets/shared/interface.js?v=split1"></script>
  <script defer src="assets/shared/navigation.js?v=split1"></script>
  <script defer src="assets/shared/analytics.js"></script>
</head>
<body>
  <header><div class="wrap top">
    <a class="brand" href="index.html"><img src="mark.svg" width="36" height="36" alt="">墨格字帖</a>
    <button type="button" class="allTools" title="全部工具">全部工具</button>
    <label class="finder"><input type="search" placeholder="搜索工具" aria-label="搜索工具" autocomplete="off"></label>
    <div class="preferences"></div>
    <a class="homeLink" href="index.html">返回首页</a>
  </div></header>
  <main class="wrap prose" translate="no">
<!-- ARTICLES -->
  </main>
  <footer><div class="wrap">
    <a href="https://github.com/52zi/52zi.github.io/issues/new" target="_blank" rel="noopener noreferrer">意见反馈</a>
    <a href="privacy.html">隐私说明</a>
  </div></footer>
  <script>
    function showGuide() {
      const lang = document.documentElement.lang;
      for (const article of document.querySelectorAll('main article')) {
        article.hidden = article.lang !== lang;
        if (!article.hidden) document.title = article.querySelector('h1').textContent + ' · Moge Zitie';
      }
      if (!Preferences.local) {
        const url = new URL(location.href);
        url.searchParams.set('lang',lang);
        history.replaceState(history.state,'',url);
      }
    }
    document.addEventListener('DOMContentLoaded',() => {
      showGuide();
      document.addEventListener('moge-language',showGuide);
    });
  </script>
</body>
</html>
'''

if __name__ == '__main__':
    paths = [DOCS / 'usage.md', *sorted(DOCS.glob('usage.*.md'))]
    articles = '\n'.join(render_guide(path) for path in paths)
    (DOCS.parent / 'guide.html').write_text(template.replace('<!-- ARTICLES -->', articles), encoding='utf-8')
