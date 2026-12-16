# -*- coding: utf-8 -*-
# @Time         : 2024/4/17 17:32
# @Author       : GeorgeZhang
# @Description  : excel转字典
import yaml


def read_excel_to_dict(file_path):
    import pandas as pd
    # 读取Excel文件
    df = pd.read_excel(file_path, engine='openpyxl')
    data_dict = {}

    # 遍历DataFrame的每一行
    for index, row in df.iterrows():
        key = row['WriteParameters']
        value = row.iloc[2]

        # 如果key为空或者为，则跳过
        if pd.isna(key):
            continue

        # 如果value为None，则将其转换为字符串
        if pd.isna(value):
            value = 'None'

        # 如果key=Samples，则将value按逗号分割成列表
        if key == 'Samples':
            value = value.split(',')

        data_dict[key] = value

    return data_dict


def read_yaml_to_dict(file_path):
    # 用于读取params.yaml文件，并将他的两层dict进行转化，变为一层字典
    with open(file_path, 'r', encoding='utf-8') as file:
        load_data = yaml.safe_load(file)

    result = {}
    # 取出两层dict结构
    for _, v in load_data['WriteParameters'].items():
        for k1, v1 in v.items():
            result[k1] = v1

    return result
