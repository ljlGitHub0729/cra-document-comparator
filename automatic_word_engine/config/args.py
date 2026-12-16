# -*- coding: utf-8 -*-
# @Time         : 2024/4/18 15:42
# @Author       : GeorgeZhang
# @Description  : 命令行传参
import argparse
import os

# 获取当前执行的Python脚本的绝对路径
cur_file_path = os.path.abspath(__file__)
config_dir = os.path.dirname(cur_file_path)
print("配置文件根目录：", config_dir)

# todo
default_base_conf = os.path.join(config_dir, 'base_config', 'config.yaml')
default_param_conf = os.path.join(config_dir, 'base_config', 'parameters.yaml')  # 这里是具体项目的Parameter
default_photo_conf = os.path.join(config_dir, 'photo')


def get_command_args():
    # 获取命令行参数
    parser = argparse.ArgumentParser(description="命令行参数示例")

    parser.add_argument("--standard", "-s", help="引用的标准")
    # 改参数用于打包后，对于入参出参文件位置的统一
    parser.add_argument("--base_dir", "-dir", default=config_dir, help="基础配置文件夹位置")
    parser.add_argument("--params_conf", "-f", help="配置文件")
    parser.add_argument("--photo_conf", "-p", help="图片文件")
    parser.add_argument('--create_image', "-img", action='store_true', help='--image 设置为 True')
    args = parser.parse_args()
    standard = args.standard
    params_conf = args.params_conf
    photo_conf = args.photo_conf

    if args.create_image:
        os.environ['GLOBAL_CREATE_IMAGE'] = 'True'  # 是否生成图片

    if photo_conf:
        os.environ['GLOBAL_PHOTO_PATH'] = photo_conf  # 全局图片文件夹，设置到系统环境变量
        _pof = os.path.join(config_dir, photo_conf)
    else:
        _pof = default_photo_conf

    if standard and params_conf:
        # 设置用户的配置地址，否则使用默认
        _pf = os.path.join(config_dir, standard, params_conf)
        os.environ['GLOBAL_CONF_PATH'] = _pf  # 设置到系统环境变量
    else:
        _pf = default_param_conf

    return _pf, default_base_conf, _pof
