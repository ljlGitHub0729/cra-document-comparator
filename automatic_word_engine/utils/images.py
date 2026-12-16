# -*- coding: utf-8 -*-
# @Time         : 2024/4/22 17:20
# @Author       : GeorgeZhang
# @Description  : 对生成文档的图片进行处理
import os
from docx.shared import Mm
from docxtpl import InlineImage

# 支持的图片文件扩展名
image_extensions = ['jpg', 'jpeg', 'png']
image_prefix = ['Front View', 'Back View', 'Left View', 'Right View', 'Top View', 'Bottom View',
                'PCB Front View', 'PCB Back View', 'WiFi Module',
                'Image Checked By Signature', 'Image Product Network Diagram',
                'Image Product View', 'Image Tested By Signature',
                'Image Vulnerability Policy', 'Image Contact Information', 'Image Support Period']

# 根据位置和类型来自动识别图片
image_att1_location = ['Front', 'Back', 'Left', 'Right', 'Top', 'Bottom']
image_att1_type = ['PCB', 'WiFi', 'SoC', 'MCU', 'Component']
image_report = ['']


def singleton(cls):
    # 实现单例模式，防止多次调用
    instances = {}

    def wrapper(*args, **kwargs):
        if cls not in instances:
            instances[cls] = cls(*args, **kwargs)
        return instances[cls]

    return wrapper


def is_substring(a: str, b: list):
    # 判断a在不在b中
    for i in b:
        if i.lower() in a.lower():
            return i
    return ''


def get_photo_name_in_dir(dir_path):
    d = {}
    # 获取文件夹下面的照片名字,根据支持的文件来
    for filename in os.listdir(dir_path):
        _ext = filename.split('.')[1]
        _pre = filename.split('.')[0]
        if _ext in image_extensions:
            if _pre in image_prefix:
                k = _pre.replace(' ', '_')
                d[k] = os.path.join(dir_path, filename)
    return d


def get_att1photo_name_in_dir_fuzz(dir_path):
    d = {}
    # 获取att1文件夹下面的照片名字, 模糊查找
    for filename in os.listdir(dir_path):
        loc = is_substring(filename, image_att1_location)  # 判断是否包含location信息
        if not loc:
            continue

        t = is_substring(filename, image_att1_type)  # 判断是否包含 type 信息
        if t:
            s = f"{t}_{loc}_View"  #
        else:
            s = f"Product_{loc}_View"  # 如果只有front等信息，则判断为是产品图
        d[s] = os.path.join(dir_path, filename)
    return d


def get_signature_photo(dir_path, context):
    d = {}
    # 获取TDS_TRF文件夹下面的签字图片, 根据名字查找
    checked_by = context['Checked_By']
    tested_by = context['Tested_By']
    tc_by = context['TC_By']
    approved_by = context['Approved_By']
    for filename in os.listdir(dir_path):
        _p = os.path.join(dir_path, filename)
        if tested_by in filename:
            d['Image_Tested_By_Signature'] = _p
        if checked_by in filename:
            d['Image_Checked_By_Signature'] = _p
        if tc_by in filename:
            d['Image_TC_By_Signature'] = _p
        if approved_by in filename:
            d['Image_Approved_By_Signature'] = _p

    return d


# @singleton
def get_photo_files(photo_dir, tpl, context):
    # 读取文件夹下的图片文件，加载进context

    image_files = {}
    image_files.update(get_att1photo_name_in_dir_fuzz(photo_dir['ATT1']))

    # 填充ATT1图片文件夹
    height = 85  # 统一设置高度8.5cm
    for k, v in image_files.items():
        context[k] = InlineImage(tpl, v, height=Mm(height))

    # 填充签名
    image_files.update(get_signature_photo(photo_dir['Signature'], context))
    context['Image_Checked_By_Signature'] = InlineImage(tpl, image_files['Image_Checked_By_Signature'], height=Mm(20))
    context['Image_Tested_By_Signature'] = InlineImage(tpl, image_files['Image_Tested_By_Signature'], height=Mm(20))
    context['Image_TC_By_Signature'] = InlineImage(tpl, image_files['Image_TC_By_Signature'], height=Mm(20))
    context['Image_Approved_By_Signature'] = InlineImage(tpl, image_files['Image_Approved_By_Signature'], height=Mm(20))

    # 填充TDS及TRF
    image_files.update(get_photo_name_in_dir(photo_dir['TDS_TRF']))
    context['Image_Product_Network_Diagram'] = InlineImage(tpl, image_files['Image_Product_Network_Diagram'], height=Mm(80))
    context['Image_Product_View'] = InlineImage(tpl, image_files['Image_Product_View'], height=Mm(80))
    context['Image_Vulnerability_Policy'] = InlineImage(tpl, image_files['Image_Vulnerability_Policy'], height=Mm(90))
    context['Image_Contact_Information'] = InlineImage(tpl, image_files['Image_Contact_Information'], height=Mm(90))
    context['Image_Support_Period'] = InlineImage(tpl, image_files['Image_Support_Period'], height=Mm(90))

    return image_files
