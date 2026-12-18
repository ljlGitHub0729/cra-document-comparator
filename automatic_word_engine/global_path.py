# -*- coding: utf-8 -*-
# @Time         : 2024/4/16 14:25
# @Author       : GeorgeZhang
# @Description  : 全局的文件配置路径，统一放在此处，由绝对路径管理, 方便mac与windows一起使用
import os
from config.configuration import get_config

global_config = get_config()

# 获取当前执行的Python脚本的绝对路径
current_file_path = os.path.abspath(__file__)
# 获取该路径的目录部分，即文件夹路径 /tuv_automic
current_directory = os.path.dirname(current_file_path)
# 模版文件夹
template_dir = os.path.join(current_directory, 'files', 'template')
# 生成文件文件夹
generation_dir = os.path.join(current_directory, 'files', 'generation')
# copy文件夹路径
template_folder = os.path.join(current_directory, 'files', 'test_folder_template')
# files/doc 文件目录
doc_dir = os.path.join(current_directory, 'files', 'doc')
# 项目名 + 标准名
project_no = global_config['ParametersDetail'].get('Project_No')
standard_name = global_config['ParametersDetail'].get('Test_Standard')

# copy 生成的文件夹 创建一个新的测试文件夹, 名称由项目号和标准名生成
copy_folder_name = project_no + ' ' + standard_name
copy_folder_path = os.path.join(generation_dir, copy_folder_name)
copy_correspondence = os.path.join(copy_folder_path, '03 Correspondence')
copy_sundry = os.path.join(copy_folder_path, '10 Sundry')
copy_test_protocol = os.path.join(copy_folder_path, '04 Test Protocol')
copy_equipment = os.path.join(copy_test_protocol, '04 Equipment')
copy_trf = os.path.join(copy_test_protocol, '02 TRF')
copy_declaration = os.path.join(copy_test_protocol, '02 TRF')
copy_tds = os.path.join(copy_test_protocol, '03 Testdata')
copy_att1 = os.path.join(copy_test_protocol, '02 TRF')

# nil folder 空文件夹地址
nil_test_folder = os.path.join(generation_dir, project_no)

# email 文件相关地址
email_dir = os.path.join(template_dir, 'email')
email_sample_template = os.path.join(email_dir, 'Sample Email Template.md')

email_sample_file = os.path.join(generation_dir, project_no + ' Sample Email.md')


# base 基础部分文件生成路径
base_dir = os.path.join(template_dir, 'base')
model_difference_template = os.path.join(base_dir, 'Declaration letter for model difference Template.docx')
ep_template = os.path.join(base_dir, 'EP Template.docx')
checklist_template = os.path.join(base_dir, 'Check list for D10 Template.docx')
meq_template = os.path.join(base_dir, 'MEQ_AoC Template.docx')
att1_template = os.path.join(base_dir, 'TRF Att1 PhotoDocument Template.docx')

model_difference_file = os.path.join(generation_dir, project_no + ' Declaration letter for model difference.docx')
ep_file = os.path.join(generation_dir, project_no + ' EP.docx')
checklist_file = os.path.join(generation_dir, project_no + ' Check list for D10.docx')
meq_file = os.path.join(generation_dir, project_no + ' MEQ_AoC.docx')
att1_file = os.path.join(generation_dir, project_no + ' TRF Att1 PhotoDocument.docx')


# psti 模版文件 及 生成文件
psti_dir = os.path.join(template_dir, 'psti')
psti_trf_template = os.path.join(psti_dir, 'PSTI TRF Template.docx')
psti_tds_template = os.path.join(psti_dir, 'TDS for UK PSTI Template.docx')
psti_declaration_template = os.path.join(psti_dir, 'Self-declaration for UK PSTI Template.docx')

psti_trf_file = os.path.join(generation_dir, project_no + ' TRF PSTI.docx')
psti_tds_file = os.path.join(generation_dir, project_no + ' TDS PSTI.docx')
psti_declaration_file = os.path.join(generation_dir, project_no + ' Self-declaration for UK PSTI.docx')


# Australia psti 模版文件 及 生成文件
aus_psti_dir = os.path.join(template_dir, 'aus_psti')
aus_psti_trf_template = os.path.join(aus_psti_dir, 'TRF Australia Cybersecurity Template.docx')
aus_psti_tds_template = os.path.join(aus_psti_dir, 'TDS Australia Cybersecurity Template.docx')
aus_psti_declaration_template = os.path.join(aus_psti_dir, 'Self-declaration Australia Cybersecurity Template.docx')

aus_psti_trf_file = os.path.join(generation_dir, project_no + ' TRF Australia Cybersecurity.docx')
aus_psti_tds_file = os.path.join(generation_dir, project_no + ' TDS Australia Cybersecurity.docx')
aus_psti_declaration_file = os.path.join(generation_dir, project_no + ' Self-declaration Australia Cybersecurity.docx')

# en303645 模版文件 及 生成文件
en303_dir = os.path.join(template_dir, 'EN303645')
en303_tds_template = os.path.join(en303_dir, 'EN303645 TDS Template.docx')
en303_trf_template = os.path.join(en303_dir, 'EN303645 TRF New Template.docx')
en303_comment_template = os.path.join(en303_dir, 'EN303645 TRF 2025 Comment Template.docx')
en303_ics_template = os.path.join(en303_dir, 'EN303645 ICS Template.docx')

en303_trf_file = os.path.join(generation_dir, project_no + ' TRF New.docx')
en303_comment_file = os.path.join(generation_dir, project_no + ' TRF.docx')
en303_tds_file = os.path.join(generation_dir, project_no + ' TDS 303645.docx')
en303_ics_file = os.path.join(generation_dir, project_no + ' ICS 303645.docx')

# red 模版文件 及 生成文件
red_dir = os.path.join(template_dir, 'RED')
red_tds_d_template = os.path.join(red_dir, 'RED TDS D Template.docx')
red_tds_e_template = os.path.join(red_dir, 'RED TDS E Template.docx')
red_trf_template = os.path.join(red_dir, 'RED TRF Template.docx')
red_trf_d_template = os.path.join(red_dir, 'RED TRF 18031-1 Template.docx')
red_trf_e_template = os.path.join(red_dir, 'RED TRF 18031-2 Template.docx')
red_trf_f_template = os.path.join(red_dir, 'RED TRF 18031-3 Template.docx')
red_ep_template = os.path.join(red_dir, 'RED EP Template.docx')
red_gap_template = os.path.join(red_dir, 'Gap Analysis Template.docx')
red_risk_template = os.path.join(red_dir, 'Cybersecurity Risk Assessment Review Template.xlsx')
red_scope_template = os.path.join(red_dir, 'RED_Cybersecurity_Evaluation_of_Scope_Applicability Template.xlsx')
red_oj_template = os.path.join(red_dir, 'Restrictions in OJ of RED-DA Template.xlsx')
red_dr_template = os.path.join(red_dir, 'RED DR - evaluation report Template.docx')
red_authorization_template = os.path.join(red_dir, 'E.Info addtional form for RED-DA Template.docx')
red_tuya_template = os.path.join(red_dir, 'Tuya RED TDS Template.docx')


red_tds_file = os.path.join(generation_dir, project_no + ' RED TDS.docx')
red_trf_file = os.path.join(generation_dir, project_no + ' RED TRF.docx')
red_trf_d_file = os.path.join(generation_dir, project_no + ' RED TRF 18031-1.docx')
red_trf_e_file = os.path.join(generation_dir, project_no + ' RED TRF 18031-2.docx')
red_trf_f_file = os.path.join(generation_dir, project_no + ' RED TRF 18031-3.docx')
red_ep_file = os.path.join(generation_dir, project_no + ' RED EP.docx')
red_gap_file = os.path.join(generation_dir, project_no + ' Gap Analysis.docx')
red_risk_file = os.path.join(generation_dir, project_no + ' Cybersecurity Risk Assessment Review.xlsx')
red_scope_file = os.path.join(generation_dir, project_no + ' RED_Cybersecurity_Evaluation_of_Scope_Applicability.xlsx')
red_oj_file = os.path.join(generation_dir, project_no + ' Restrictions in OJ of RED-DA.xlsx')
red_dr_file = os.path.join(generation_dir, project_no + ' RED DR - evaluation report.docx')
red_authorization_file = os.path.join(generation_dir, project_no + ' E.Info addtional form for RED-DA.docx')
red_tuya_file = os.path.join(generation_dir, project_no + ' Tuya RED TDS.docx')


# doc 文件 读取使用
doc_en303_ics = os.path.join(doc_dir, 'ICS2.docx')
doc_en303_aoc = os.path.join(doc_dir, 'AoC.docx')
doc_en303_tds = os.path.join(doc_dir, 'TDS.docx')
doc_red_einfo = os.path.join(doc_dir, 'E_Info_V15_42.xlsx')