# -*- coding: utf-8 -*-
# @Time         : 2024/4/9 15:03
# @Author       : GeorgeZhang
# @Description  : 将yaml转化为字典或者列表, 赋值给config

import yaml
import os

from config.args import get_command_args
from utils.config2dict import read_excel_to_dict, read_yaml_to_dict

pf, bf, pof = get_command_args()  # 获取命令行参数


def singleton(cls):
    # 实现单例模式，防止多次调用
    instances = {}

    def wrapper(*args, **kwargs):
        if cls not in instances:
            instances[cls] = cls(*args, **kwargs)
        return instances[cls]

    return wrapper


def get_photo_detail(photo_path):
    # 获取照片文件夹下的详情照片
    att1_photo_path = os.path.join(photo_path, 'ATT1')
    tds_trf_photo_path = os.path.join(photo_path, 'TDS_TRF')
    signature_photo_path = os.path.join(photo_path, 'Signature')
    return att1_photo_path, tds_trf_photo_path, signature_photo_path


@singleton
def get_config(base_conf=bf, param_conf=pf, photo_conf=pof):
    # 从YAML文件中读取内容并转换为字典
    # 基础的配置默认为config.yaml
    # 写入文件的config默认是parameters.yaml
    with open(base_conf, 'r', encoding='utf-8') as file:
        data = yaml.safe_load(file)

    data['CreateImage'] = os.getenv('GLOBAL_CREATE_IMAGE') == 'True'

    # 配置图片文件夹位置
    env_args_pof = os.getenv('GLOBAL_PHOTO_PATH')
    if env_args_pof:
        photo_conf = env_args_pof
    _att1, _tds_trf, _signature = get_photo_detail(photo_conf)
    data['TemplateFile']['Photo'] = {}
    data['TemplateFile']['Photo']['ATT1'] = _att1
    data['TemplateFile']['Photo']['TDS_TRF'] = _tds_trf
    data['TemplateFile']['Photo']['Signature'] = _signature

    # 优先读取系统变量，其次则是手动文件地址
    env_arg = os.getenv('GLOBAL_CONF_PATH')
    if env_arg:
        print(f"已将环境变量 {env_arg} 设置为配置路径")
        param_conf = env_arg

    # 分为使用xlsx和yaml文件进行处理
    if param_conf.endswith('.xlsx'):
        excel_dict = read_excel_to_dict(param_conf)
    else:
        excel_dict = read_yaml_to_dict(param_conf)

    data.update({'ParametersDetail': excel_dict})
    return data
