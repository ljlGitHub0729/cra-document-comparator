# -*- coding: utf-8 -*-
# @Time         : 2024/4/9 09:24
# @Author       : GeorgeZhang
# @Description  : 根据指定模版生成word

from docxtpl import DocxTemplate
from jinja2 import Environment, ChainableUndefined
from standard.RED import get_red_result, create_red_risk_excel, create_red_scope_excel
from standard.psti import get_psti_result
from utils.file_tool import dir_exist, docx_page_count
from utils.images import get_photo_files
from utils.tool import copy_folder, copy_file, escape_special_chars
from global_path import *
from standard.en303645 import load_ics


def doc_render(template, file, context, images=False, page_count=False):
    # 生成word
    doc = DocxTemplate(template)

    # 防止使用传参不全的情况，默认用空白替换
    env = Environment(undefined=ChainableUndefined)
    doc.environment = env

    if images:  # 如果需要生成图片，加载图片属性
        get_photo_files(global_config['TemplateFile']['Photo'], doc, context)
    if page_count:  # 计算页码
        doc.render(context=context, autoescape=False)
        doc.save(file)
        total_page = docx_page_count(file)
        context['Total_Page'] = str(total_page)  # 加载页码数

    try:
        doc.render(context=context, autoescape=False)
    except ValueError as e:
        print(f"错误变量值：{e}\n")

    doc.render(context=context, autoescape=False)
    doc.save(file)
    print(file, '生成成功')


def create_docx(padding_d: dict, img: bool, report_mode="standard"):
    # 转义特殊字符, 避免& < > ' " 这五个符号打印不出来
    escape_context = escape_special_chars(padding_d)
    # 基础生成文件
    # 生成Declaration of Model Difference
    doc_render(model_difference_template, model_difference_file, escape_context)
    # EP 文件生成
    doc_render(ep_template, ep_file, escape_context, images=img)
    # Checklist 文件生成
    doc_render(checklist_template, checklist_file, escape_context)
    # MEQ_AoC 文件生成
    doc_render(meq_template, meq_file, escape_context, images=img)
    # Att1 PhotoDocument 文件生成
    doc_render(att1_template, att1_file, escape_context, images=img)

    # 根据协议生成不同的trf及tds
    if standard_name == 'PSTI':
        # PSTI TRF 文件生成
        doc_render(psti_trf_template, psti_trf_file, escape_context, images=img)
        # PSTI TDS 文件生成
        doc_render(psti_tds_template, psti_tds_file, escape_context, images=img)
        doc_render(psti_declaration_template, psti_declaration_file, escape_context)

    if standard_name == 'AUS_PSTI':
        # PSTI TRF 文件生成
        doc_render(aus_psti_trf_template, aus_psti_trf_file, escape_context, images=img)
        # PSTI TDS 文件生成
        doc_render(aus_psti_tds_template, aus_psti_tds_file, escape_context, images=img)
        doc_render(aus_psti_declaration_template, aus_psti_declaration_file, escape_context)

    if standard_name == 'EN303645':
        # 生成 303645 TDS
        doc_render(en303_tds_template, en303_tds_file, escape_context, images=img)
        # 303645 TRF 文件生成
        doc_render(en303_trf_template, en303_trf_file, escape_context, images=img)
        doc_render(en303_comment_template, en303_comment_file, escape_context, images=img)
        # 303645 ICS 文件生成
        doc_render(en303_ics_template, en303_ics_file, escape_context, images=img)
    if standard_name == 'RED':
        # TDS 过于复杂，根据不同范围来生成
        _d = global_config['ParametersDetail']['Test_Scope_d']
        _e = global_config['ParametersDetail']['Test_Scope_e']
        _f = global_config['ParametersDetail']['Test_Scope_f']
        if _d == "In scope" and _e == "In scope":
            print('生成red D E 范围的tds')
            doc_render(red_tds_e_template, red_tds_file, escape_context, images=img)
            pass
        elif _d == "In scope" and _e == "Out of scope":
            print('只生成red D范围的tds')
            if report_mode == "tuya":
                doc_render(red_tuya_template, red_tuya_file, escape_context, images=img)
            else:
                doc_render(red_tds_d_template, red_tds_file, escape_context, images=img, page_count=False)

            # tuya授权模式下red tds自动生成 todo
            # print('Tuya授权 -- 只生成red D范围的tds')
            # doc_render(red_tuya_template, red_tuya_file, escape_context, images=img)

            pass

        doc_render(red_trf_d_template, red_trf_d_file, escape_context, images=img)
        doc_render(red_trf_e_template, red_trf_e_file, escape_context, images=img)
        doc_render(red_trf_f_template, red_trf_f_file, escape_context, images=img)
        doc_render(red_ep_template, red_ep_file, escape_context, images=img)
        doc_render(red_gap_template, red_gap_file, escape_context, images=img)
        create_red_risk_excel(red_risk_template, red_risk_file, text)
        create_red_scope_excel(red_scope_template, red_scope_file, text)

        doc_render(red_dr_template, red_dr_file, escape_context, images=img)
        doc_render(red_authorization_template, red_authorization_file, escape_context, images=img)

    if standard_name == 'NIST8259':
        pass
    if standard_name == 'NIST8425':
        pass


def create_folder(full=False):
    # 精简代码，重复的两个复制工作进行统一, 默认生成半套
    _default_path = ''
    if full:    # 如果全套
        # 拷贝模版文件夹
        copy_folder(template_folder, copy_folder_path, _default_path)
    else:
        _default_path = nil_test_folder
        dir_exist(nil_test_folder)

    # 拷贝文件到新的文件夹
    copy_file(model_difference_file, copy_correspondence, _default_path)
    copy_file(checklist_file, copy_sundry, _default_path)
    copy_file(ep_file, copy_trf, _default_path)
    copy_file(meq_file, copy_equipment, _default_path)
    copy_file(att1_file, copy_att1, _default_path)

    # 根据协议不同的, 将trf及tds拷贝过去
    if standard_name == 'PSTI':
        copy_file(psti_trf_file, copy_trf, _default_path)
        copy_file(psti_tds_file, copy_tds, _default_path)
        copy_file(psti_declaration_file, copy_declaration, _default_path)
    if standard_name == 'AUS_PSTI':
        copy_file(aus_psti_trf_file, copy_trf, _default_path)
        copy_file(aus_psti_tds_file, copy_tds, _default_path)
        copy_file(aus_psti_declaration_file, copy_declaration, _default_path)
    if standard_name == 'EN303645':
        copy_file(en303_trf_file, copy_trf, _default_path)
        copy_file(en303_comment_file, copy_trf, _default_path)
        copy_file(en303_tds_file, copy_tds, _default_path)
        copy_file(en303_ics_file, copy_trf, _default_path)
    if standard_name == 'RED':
        copy_file(red_tds_file, copy_tds, _default_path)
        copy_file(red_trf_d_file, copy_trf, _default_path)
        copy_file(red_trf_e_file, copy_trf, _default_path)
        copy_file(red_trf_f_file, copy_trf, _default_path)
        copy_file(red_ep_file, copy_trf, _default_path)
        copy_file(red_gap_file, copy_trf, _default_path)
        copy_file(red_risk_file, copy_trf, _default_path)
        copy_file(red_scope_file, copy_trf, _default_path)
        copy_file(red_dr_file, copy_trf, _default_path)
        copy_file(red_authorization_file, copy_sundry, _default_path)
        copy_file(red_tuya_file, copy_tds, _default_path)

    if standard_name == 'NIST8259':
        pass
    if standard_name == 'NIST8425':
        pass


if __name__ == '__main__':
    # python main.py -s psti -f Mixx_Watch.yaml

    text = global_config['ParametersDetail']
    create_image = global_config['CreateImage']

    if standard_name == 'PSTI':
        psti_result = get_psti_result()  # 获取psti tds的结果
        text.update(psti_result)
    if standard_name == 'EN303645':
        load_ics(text)  # 303645 需要 加载生成word需要的元素
    if standard_name == 'RED':
        red_result = get_red_result(einfo=True)  # red 需要 加载生成word需要的元素
        text.update(red_result)
    if standard_name == 'AUS_PSTI':  # 暂时不做操作
        pass

    create_docx(text, create_image)  # 生成docx文件, 自动根据协议生成tds及trf

    # 全套
    # create_folder(full=True)    # 创建一个新的测试文件夹，里面包含正常项目所需的文件, 并将自动生成的文件放进去

    # 半套
    create_folder()  # 创建一个项目号空文件夹，把生成文件拷贝过去，并删除原文件
