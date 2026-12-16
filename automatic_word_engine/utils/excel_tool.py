# -*- coding: utf-8 -*-
# @Time         : 2024/6/28 17:01
# @Author       : GeorgeZhang
# @Description  : 增加excel工具

import pandas as pd


def read_excel_to_string(space, path: str, cols: tuple, rows: tuple):
    # 读取excel的行和列，并且把他们转化为字符串输出，可以规定用什么作为间隔符
    start_col, end_col = cols

    # 读取指定列范围的Excel文件
    df = pd.read_excel(path, usecols=f"{start_col}:{end_col}")

    # 截取指定的行范围 （读取标题行）
    df = df.iloc[rows[0]:rows[1]]
    print(df)

    # 丢弃空白单元格
    non_empty_values = df.dropna().astype(str).values.flatten()
    print(non_empty_values, len(non_empty_values))
    # 转为字符串并用逗号分隔
    result_str = space.join(non_empty_values)

    return result_str


def read_excel(file_path):
    # 读取 Excel 文件的两个工作表
    sheet1 = pd.read_excel(file_path, sheet_name=0)
    sheet2 = pd.read_excel(file_path, sheet_name=1)

    # 提取第二个 Sheet 的 model 和 PCB 列
    sheet2_expanded = (
        sheet2['model'].str.split(',', expand=True)
        .stack()
        .reset_index(level=1, drop=True)
        .reset_index(name='model')
    )
    sheet2_expanded['PCB'] = sheet2.loc[sheet2_expanded['index'], 'PCB'].values
    sheet2_expanded.drop(columns=['index'], inplace=True)

    # 创建一个映射表: model -> PCB
    model_pcb_map = dict(zip(sheet2_expanded['model'], sheet2_expanded['PCB']))

    m = {}
    str1 = ''
    for k in model_pcb_map:
        m[k.strip()] = model_pcb_map[k].strip()
        str1 = str1 + k.strip() + ', '

    print(str1)

    # 检查第一个 Sheet 中的每个 model 是否匹配
    # print(m)
    # 将字典转换为DataFrame
    df = pd.DataFrame.from_dict(m, orient='index')
    df.reset_index(inplace=True)
    df.columns = ['model', 'pcb']  # 重命名列名

    # 写入Excel文件
    excel_path = 'output_simple.xlsx'
    df.to_excel(excel_path, index=False)

# 示例用法
s = ', '
f = 'beko.xlsx'
c = ('A', 'A')  # 指定读取第1，2列
r = (0, 100)  # 指定行范围(可以稍微指定大一点，比如只有52行，可以指定55，会自动抛弃53-55的空白行)

aa = read_excel_to_string(s, f, c, r)
print(aa)

