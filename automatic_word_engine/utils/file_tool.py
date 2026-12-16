# -*- coding: utf-8 -*-
# @Time         : 2024/5/21 16:59
# @Author       : GeorgeZhang
# @Description  : 文件操作
import os
import time
# import fitz


def dir_exist(folder_path):
    # 如果文件夹不存在，os.path.exists 会返回 False
    if not os.path.exists(folder_path):
        # 如果文件夹不存在，创建文件夹
        os.mkdir(folder_path)
        print(f"The folder {folder_path} has been created!")
    else:
        print(f"The folder {folder_path} already exists.")


def docx_page_count(doc: str):
    from docx2pdf import convert
    # 获取docx文件的总页码
    # 不同操作系统获取方法无法直接统一，采用转为PDF再读取的方法
    # todo 由于windows以及该包的老化，暂时不采用该方案
    pdf_name = str(time.time()) + 'test.pdf'
    convert(doc, pdf_name)
    # todo
    # with fitz.open(pdf_name) as pdf:
    #     page_count = pdf.page_count

    # 删除pdf文件
    os.remove(pdf_name)
    print(f"PDF文件 {pdf_name} 删除成功")

    # return page_count
    return 0
