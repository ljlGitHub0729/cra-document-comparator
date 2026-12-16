# -*- coding: utf-8 -*-
# @Time         : 2024/4/7 16:35
# @Author       : GeorgeZhang
# @Description  : 及其他一些转化比对工具

from tabulate import tabulate
import shutil
import os


def compare_three_dicts(verdict, tds, trf, title):
    # 比较三个字典的key和value title是输出表格的表头
    all_keys = sorted(set(verdict.keys()) | set(tds.keys()) | set(trf.keys()))
    table_data = []

    for key in all_keys:
        values = [verdict.get(key), tds.get(key), trf.get(key)]
        if None in values or len(set(values)) > 1:
            table_data.append([key] + values)

    if not table_data:
        print(title, "All keys and values are the same.")
    else:
        headers = ['Key', title[0], title[1], title[2]]
        table = tabulate(table_data, headers, tablefmt='pretty', numalign='center')
        print(table)


def compare_dict(dict1, dict2, title):
    # 使用排序，方便打印的时候观看
    all_keys = sorted(set(dict1.keys()) | set(dict2.keys()))
    table_data = []

    for key in all_keys:
        values = [dict1.get(key), dict2.get(key)]
        if None in values or len(set(values)) > 1:
            table_data.append([key] + values)

    if not table_data:
        print(title, "All keys and values are the same.")
    else:
        headers = ['Key', title[0], title[1]]
        table = tabulate(table_data, headers, tablefmt='pretty', numalign='center')
        print(table)


def get_content(content):
    # 格式化段落，去除前后空字符，末尾回车
    content = content.strip(" ").replace("\n", "").replace("\r", "")
    return content


def print_table(table):
    # table 为doc.Document.table对象
    # 打印表格数据, 构建二维列表，用于tabulate格式化打印
    table_data = []
    for row in table.rows:
        row_data = [cell.text for cell in row.cells]
        table_data.append(row_data)
    # 格式化打印表格
    print(tabulate(table_data, tablefmt="grid"))


def copy_folder(source_folder, destination_folder, default_folder=''):

    # 方便前端代码统一，增加一个默认文件夹，如果传了，用默认的
    if default_folder:
        destination_folder = default_folder

    # 文件夹拷贝
    try:
        shutil.copytree(source_folder, destination_folder)
        print("文件夹拷贝成功")
    except shutil.Error as e:
        print(f"文件夹拷贝失败：{e}")
    except Exception as e:
        print(f"发生了其他错误：{e}")


def copy_file(source_file, destination_folder, default_folder='', rm=True):
    # 方便前端代码统一，增加一个默认文件夹，如果传了，用默认的
    if default_folder:
        destination_folder = default_folder
    # 文件拷贝
    try:
        shutil.copy(source_file, destination_folder)
        print(f"文件 {source_file} 拷贝成功到 {destination_folder}")

        # 拷贝成功后删除源文件
        if rm:
            os.remove(source_file)
            print(f"源文件 {source_file} 删除成功")

    except FileNotFoundError:
        print("复制文件失败，源文件不存在")
    except PermissionError:
        print("权限错误，无法拷贝文件")
    except Exception as e:
        print(f"发生了其他错误：{e}")


def escape_special_chars(d: dict):
    # 生成word之前，转义特殊字符
    # 需要转义的字符及对应方式
    replacements = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;"
    }
    new_d = {}
    for _k, v in d.items():
        if isinstance(v, str):
            v = (v.replace("&", "&amp;").replace("<", "&lt;")
                 .replace(">", "&gt;").replace('"', "&quot;")
                 .replace("'", "&apos;"))
        new_d[_k] = v
    return new_d
