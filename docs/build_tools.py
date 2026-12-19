"""从 editor.html 生成带静态标题、说明和默认练习的工具页。"""
from pathlib import Path
from html import escape
import re

ROOT = Path(__file__).resolve().parent.parent
TOOLS = {
    'excel': ('words', 'Excel 批量导入', 'Excel 批量生成姓名字帖与词语描红',
              '先选姓名或词组，再点「导入表格」。选择工作表和数据列，预览后确认。',
              '支持 .xlsx 和 UTF-8 CSV、TSV。班级名单可跳过首行、去重。同名学生请保留重复项。文件仅在本机读取。'),
    'math': ('math', '口算练习', '小学口算题生成器｜加减乘除练习与答案',
             '选择 10、20、50 或 100 以内的运算，生成 10–200 道口算题。',
             '减法没有负数，除法整除。换纸张或调整列数会保留题目，点「换一组题」重新出题。只给学生打印时可关闭答案页。'),
    'pinyin': ('initials', '拼音专项练习', '汉语拼音描红字帖｜声母、韵母和整体认读音节',
               '选择 23 个声母、24 个韵母或 16 个整体认读音节，打印四线三格练习。',
               '删去已经掌握的内容，用空格分隔要练的音节。可以输入 lv4 生成 lǜ，或关闭声调练习字形。'),
    'pen': ('pen', '控笔训练', '幼儿控笔训练字帖｜直线、折线、波浪线和连环线',
            '先沿虚线练横线和竖线，熟练后再练折线、波浪线和连环线。',
            '初学可增大行高，选一种线条重复练习。综合练习按行轮换五种线条，描红颜色可在更多设置中调整。'),
    'blank': ('blank', '空白练习纸', '空白田字格、米字格、拼音格和横线纸打印',
              '选择田字格、米字格、方格、拼音田字格、四线三格或横线纸。',
              '需要整张空白作业纸时，关闭页眉和页码。调整格宽与行距，按实际尺寸 100% 打印。'),
}


def build():
    template = (ROOT / 'editor.html').read_text(encoding='utf-8')
    for slug, (start, heading, title, lead, tip) in TOOLS.items():
        page = template.replace('<!doctype html>', '<!doctype html>\n<!-- 由 docs/build_tools.py 从 editor.html 生成。 -->')
        page = page.replace('https://52zi.github.io/editor.html', f'https://52zi.github.io/{slug}.html')
        page = re.sub(r'<title>.*?</title>', f'<title>{escape(title)} · 墨格字帖</title>', page)
        page = re.sub(r'<meta name="description" .*?>', f'<meta name="description" content="{escape(lead+tip)} 免费打印，无水印。">', page)
        page = re.sub(r'<meta name="keywords" .*?>', f'<meta name="keywords" content="{escape(title)},免费字帖生成器,练习纸打印">', page)
        intro = f'''<div id="toolIntro" data-start="{start}">
        <h1>{heading}</h1>
        <p data-msg="{slug}Lead">{lead}</p>
        <details><summary>使用提示</summary><p data-msg="{slug}Tip">{tip}</p></details>
      </div>'''
        assert '<!-- TOOL_INTRO -->' in page
        (ROOT / f'{slug}.html').write_text(page.replace('<!-- TOOL_INTRO -->',intro),encoding='utf-8')


if __name__ == '__main__':
    build()
