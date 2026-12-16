# -*- coding: utf-8 -*-
# @Time         : 2025/12/10 16:43
# @Author       : GeorgeZhang
# @Description  : 厂家给的型号列表有很多错误，该脚本对型号进行筛选
# 1. 检查格式，先看是否有中文的字符，比如中文的逗号横杠句号等等
# 2. 根据逗号和回车分割，比如逗号前后是两个型号，如果回车了，下一行新的可能也是个型号
# 3. 检查型号是否前后有空格，去除无效空格
# 4. 打印所有型号
# 5. 特殊功能: 如果进行排版，比如三个型号换一行或者两个型号换一行

import re
from collections import Counter

def process_models(text, per_line=None, end_comma=True):

    print("=== 原始输入文本 ===")
    print(text)
    print("\n=== 开始检查中文字符 / 中文标点 ===")

    # 中文字符 + 中文标点全集
    chinese_pattern = re.compile(
        r'[，。、“”‘’？！：《》（）——……；·\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]'
    )

    matches = list(chinese_pattern.finditer(text))

    if matches:
        print("⚠ 检测到中文字符 / 中文标点：")
        for m in matches:
            char = m.group()
            pos = m.start()
            print(f"  字符: '{char}'   Unicode: U+{ord(char):04X}   位置: {pos}")
    else:
        print("✓ 未检测到中文字符")

    # === 2. 清理所有中文标点，替换成英文逗号 ===
    cleaned_text = re.sub(r'[，。、“”‘’？！：《》（）——……；·]', ',', text)

    # === 3. 按逗号/换行分割 ===
    raw_list = re.split(r'[,\n]+', cleaned_text)

    # === 4. 去空格与空字符串 ===
    models = [m.strip() for m in raw_list if m.strip()]

    print("\n=== 所有型号（清洗后）===  "  + str(len(models)))
    for m in models:
        print(m)

    # === 5. 检查重复 ===
    counter = Counter(models)
    duplicates = {k: v for k, v in counter.items() if v > 1}

    if duplicates:
        print("\n❗ 重复型号（重复部分）:")
        for model, count in duplicates.items():
            print(f"   - {model}  出现 {count} 次")

        # === 去重（保持原顺序） ===
        dedup_list = list(dict.fromkeys(models))

        print("\n=== 去重后的型号列表 " +str(len(dedup_list)) + "===")
        for m in dedup_list:
            print(m)

    else:
        print("\n✓ 未发现重复型号")
        dedup_list = models

    # 排版前，对所有的型号进行字符串输出
    dedup_str = (", ").join(dedup_list)
    print("\n=== 最终的字符串 ===")
    print(dedup_str)

    # === 6. 排版输出 ===
    if per_line:
        print(f"\n=== 每 {per_line} 个型号换一行（去重后列表） ===")
        for i in range(0, len(dedup_list), per_line):
            line = ", ".join(dedup_list[i:i+per_line])
            if end_comma:
                print(line + ",")
            else:
                print(line)

    return models, dedup_list, duplicates

if __name__ == '__main__':

    # 使用示例：
    raw_text = """
KLM-O11310Y3DK0CA00
KLM-O12311W3DK0CA00
KLM-O11311Y3DK0CA10
KLM-O20311Y3DM0CA00
KLM-O20311Y3DK0CA00
KLM-Z21820X3EL0CA01
X680CS-UK
KLM-Y21220Y3CLTCD01
KLM-X22120Y3CKTCA11
KLM-Y22220Y3CLTCD01
KLM-P13110Y3FKTCA00
KLM-X12000Y3FKTCA00
KLM-X12110Y3FKTCA00
KLM-X22000Y3FKTCA10
KLM-X12120Y3FKTCA00
KLM-X21121Y3FKTCA00
X580C-UK

    """

    # process_models(raw_text, per_line=2, end_comma=True)
    process_models(raw_text, per_line=2, end_comma=True)