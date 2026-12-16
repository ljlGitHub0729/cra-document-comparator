# -*- coding: utf-8 -*-
# @Time         : 2025/5/15 13:40
# @Author       : GeorgeZhang
# @Description  : 启动项目前的相关邮件发送
import os
from jinja2 import Environment, FileSystemLoader

def get_sample_email(file_path, md_path, c):
    # 加载模板文件夹
    env = Environment(loader=FileSystemLoader(template_dir))

    # 加载 Markdown 模板
    template = env.get_template(file_path)

    # 需要替换的参数
    context = {
        'Project_No': c['Project_No'],
        'Product_Name': c['Product_Name'],
        'Model_No': c['Model_No'],
        'Client_No': c['Client_No'],
        'Client': c['Client']
    }

    # 渲染模板
    rendered_md = template.render(context)

    # 输出到文件
    with open(md_path, 'w', encoding='utf-8') as f:
        f.write(rendered_md)

    print("Markdown 渲染完成。")
