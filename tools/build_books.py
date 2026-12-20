"""从本地统编版 PDF 生成二至六年级写字索引。依赖 PyMuPDF，参数为教材目录。"""
import json
from pathlib import Path
import re
import sys

import fitz

# PDF 页索引（从零起）、写字表总字数、按单元分隔的写字课。空单元保留原编号。
volumes = {
    '二上': (119,250,'小蝌蚪找妈妈 我是什么 植物妈妈有办法|场景歌 树之歌 拍手歌 田家四季歌|曹冲称象 玲玲的画 一封信 妈妈睡了|古诗二首 黄山奇石 日月潭 葡萄沟|坐井观天 寒号鸟 我要的是葫芦|八角楼上 朱德的扁担 难忘的泼水节 刘胡兰|古诗二首 雾在哪里 雪孩子|狐假虎威 纸船和风筝 风娃娃'),
    '二下': (123,250,'古诗二首 找春天 开满鲜花的小路 邓小平爷爷植树|雷锋叔叔，你在哪里 千人糕 一匹出色的马|神州谣 传统节日 “贝”的故事 中国美食|彩色的梦 枫树上的喜鹊 沙滩上的童话 我是一只小虫子|寓言二则 画杨桃 小马过河|古诗二首 雷雨 要是你在野外迷了路 太空生活趣事多|大象的耳朵 蜘蛛开店 青蛙卖泥塘 小毛虫|祖先的摇篮 当世界年纪还小的时候 羿射九日'),
    '三上': (121,250,'大青树下的小学 花的学校|古诗三首 铺满金色巴掌的水泥道 秋天的雨|卖火柴的小女孩 在牛肚子里旅行|总也倒不了的老屋|搭船的鸟 金色的草地|古诗三首 富饶的西沙群岛 海滨小城 美丽的小兴安岭|大自然的声音 读不完的大书 父亲、树林和鸟|司马光 灰雀 手术台就是阵地'),
    '三下': (123,250,'古诗三首 燕子 荷花|守株待兔 陶罐和铁罐 鹿角和鹿腿|古诗三首 纸的发明 赵州桥|花钟 蜜蜂|宇宙的另一边 我变成了一棵树|童年的水墨画 剃头大师 肥皂泡|我们奇妙的世界 海底世界 火烧云|慢性子裁缝和急性子顾客 漏'),
    '四上': (130,250,'观潮 走月亮|一个豆荚里的五粒豆 夜间飞行的秘密 呼风唤雨的世纪|古诗三首 爬山虎的脚 蟋蟀的住宅|盘古开天地 精卫填海 普罗米修斯|麻雀 爬天都峰|牛和鹅 一只窝囊的大老虎 陀螺|古诗三首 为中华之崛起而读书|王戎不取道旁李 西门豹治邺'),
    '四下': (144,250,'古诗词三首 乡下人家 天窗|琥珀 飞向蓝天的恐龙 纳米技术就在我们身边|短诗三首 绿 白桦|猫 母鸡 白鹅|海上日出 记金华的双龙洞|文言文二则 小英雄雨来（节选）|古诗三首 “诺曼底号”遇难记|宝葫芦的秘密（节选） 巨人的花园'),
    '五上': (126,220,'白鹭 落花生 桂花雨|搭石 将相和 什么比猎豹的速度更快 冀中的地道战|猎人海力布 牛郎织女（一）|古诗三首 少年中国说（节选） 圆明园的毁灭|太阳 松鼠|慈母情深 父爱之舟|古诗词三首 四季之美 鸟的天堂|古人谈读书 忆读书'),
    '五下': (125,180,'古诗三首 祖父的园子|草船借箭 景阳冈||古诗三首 青山处处埋忠骨 军神|人物描写一组 刷子李|自相矛盾 田忌赛马 跳水|威尼斯的小艇 牧场之国|杨氏之子 手指'),
    '六上': (134,180,'草原 丁香结 古诗词三首|七律·长征 狼牙山五壮士 开国大典|竹节人 宇宙生命之谜|桥 穷人|夏天里的成长 盼|古诗三首 只有一个地球|文言文二则 月光曲|少年闰土 好的故事'),
    '六下': (125,120,'北京的春节 腊八粥 古诗三首|鲁滨逊漂流记（节选）|匆匆 那个星期天|古诗三首 十六年前的回忆 为人民服务|文言文二则 真理诞生于一百个问号之后 表里的生物'),
}


def extract(folder, key, start, total, units):
    grade, term = key
    file = folder / f'义务教育教科书·语文{grade}年级{term}册.pdf'
    if not file.exists():
        file = folder / f'{key}.pdf'
    with fitz.open(file) as doc:
        toc = re.sub(r'\s|\u200b', '', ''.join(doc[i].get_text() for i in range(3,7)))
        pages = 3 if grade == '二' else 1 if key == '六下' else 2
        raw = ''.join(re.sub(r'\d{3}(统编版)?$', '', re.sub(r'\s','',doc[i].get_text()))
                      for i in range(start,start+pages))
    if not raw.endswith(f'（共{total}个字）'):
        raise ValueError((key,raw[-20:]))
    data = re.sub('写字表|课文|识字|[a-zA-Z]', '', raw.split('（共')[0])
    rows = re.findall(r'(\d+)([一-鿿]+)',data)
    titles = [(n,title) for n,unit in enumerate(units.split('|'),1) for title in unit.split()]
    result = []
    for (num,chars),(n,title) in zip(rows,titles,strict=True):
        if num+title not in toc:
            raise ValueError((key,num,title))
        result.append([n,title,chars])
    letters = ''.join(row[2] for row in result)
    if len(letters) != total or len(set(letters)) != total:
        raise ValueError((key,len(letters),len(set(letters))))
    return result


if __name__ == '__main__':
    data = {k:extract(Path(sys.argv[1]),k,*v) for k,v in volumes.items()}
    out = Path(__file__).resolve().parents[1]/'assets/editor/writing-lists.js'
    lines = ['// 由 tools/build_books.py 生成：[单元，课名，写字表用字]。','const WritingLists = {']
    for key,rows in data.items():
        lines.append(f'  "{key}": [')
        lines.extend('    '+json.dumps(row,ensure_ascii=False)+',' for row in rows)
        lines.append('  ],')
    out.write_text('\n'.join(lines+['};','']),encoding='utf8')
    print(sum(map(len,data.values())), 'lessons')
