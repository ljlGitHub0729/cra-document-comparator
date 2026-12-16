# -*- coding: utf-8 -*-
# @Time         : 2024/4/8 18:06
# @Author       : GeorgeZhang
# @Description  : doc文件处理基类
import docx


class Base:
    # 定义基类，处理doc文件, 用于读取和比较
    def __init__(self, file_path: str):
        self.file_path = file_path  # 文件地址
        self.document = None
        self.all_paragraph = []  # 所有段落 docx.Document.paragraphs
        self.result = {}  # 测试结果
        if self.file_path:
            self.document = docx.Document(self.file_path)

    def get_result_detail(self, clause):
        # 用于转换trf ics等表格的详情
        detail = {}
        for k in self.result.keys():
            # 查找config详情，将config下面的所有value转化为新字典的key，将result作为value
            n = {value: self.result[k] for value in clause[k].values()}
            detail.update(n)
        return detail

    def save(self, new_file_name):
        # 保存修改后的文档
        self.document.save(new_file_name)
        print("表格数据已修改并保存，包括格式设置。")
