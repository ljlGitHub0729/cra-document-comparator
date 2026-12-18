# -*- coding: utf-8 -*-
# @Time         : 2025/4/10 19:47
# @Author       : GeorgeZhang
# @Description  : 存放处理RED文件的函数
from global_path import global_config, doc_red_einfo
from openpyxl import load_workbook


# 该类用于处理 Einfo文件中问题，读取einfo决策树结果等
class EInfo:
    def __init__(self, efile: str):
        self.efile = efile
        if self.efile:
            # 加载Excel文件
            self.wb = load_workbook(self.efile, data_only=True)
        # 获取red的临时结果，从配置中预取，后续慢慢改
        self.tc = global_config['RED']['TC']

    def get_scope(self):
        st = "Articles & other"
        d = "Out of scope"
        e = "Out of scope"
        f = "Out of scope"
        # 获取 C3 C4 C5，作为总纲
        sheet = self.wb[st]
        if sheet["C3"].value.strip().lower() == "applicable":
            d = "In scope"
        if sheet["C4"].value.strip().lower() == "applicable":
            e = "In scope"
        if sheet["C5"].value.strip().lower() == "applicable":
            f = "In scope"
        return d, e, f

    def check_pass(self, sheet_name: str, ranges: list[str]) -> str:
        """
        # 这里通过excel原有的方式，einfo在acm-ssm这些sheet中，已经在W列统计了结果，直接获取
        通用方法：判断指定 sheet 的多个列范围是否包含 pass
        :param sheet_name: Sheet 名
        :param ranges: 列范围列表，如 ["W3:W123", "W128:W248"]
        :return: "PASS" 或 "N/A"
        """
        sheet = self.wb[sheet_name.replace('_', '-')]
        for col_range in ranges:
            if any(
                    c[0].value is not None and str(c[0].value).strip().lower() == "pass"
                    for c in sheet[col_range]
            ):
                return "PASS"
        return "N/A"

    def check_pass2(self, sheet_name: str, ranges: list[str]) -> str:
        """
        通用方法：判断指定 sheet 的多个列范围是否包含 'pass'
        """
        sheet = self.wb[sheet_name.replace('_', '-')]

        # 遍历每个列范围
        for col_range in ranges:
            # 获取单元格二维列表（每行一个 tuple）
            cells_in_range = sheet[col_range]

            # 遍历每一行
            for row_index, row_tuple in enumerate(cells_in_range, start=1):
                # 取单元格对象（单列的情况取第一个元素）
                cell = row_tuple[0]

                # 获取单元格值
                cell_value = cell.value
                # 打印调试
                # print(f"{col_range} Row {row_index}: {cell_value}")

                # 判断是否为 'pass'（忽略大小写）
                if cell_value is not None and str(cell_value).strip().lower() == "pass":
                    return "PASS"

        # 如果所有范围都没有 'pass'
        return "N/A"

    def rule_check(self, sheet_name: str, a_range="A3:A40", e_range="E3:E40") -> str:
        """
        einfo除了acm-ssm，后续没有继续统计结果，需要我们自己判断，规则和前面一样
        根据规则判断 ACM 结果：
        - A列为 N/A → 该行结果为 N/A
        - A列不为 N/A → 以 E列为主
        - 整体结果：至少有一行 PASS → PASS，否则 N/A
        """
        sheet = self.wb[sheet_name.replace('_', '-')]
        a_cells = sheet[a_range]
        e_cells = sheet[e_range]

        for a_cell, e_cell in zip(a_cells, e_cells):
            a_val = a_cell[0].value
            e_val = e_cell[0].value

            if a_val is None or str(a_val).strip().upper() != "N/A":
                if e_val is not None and str(e_val).strip().lower() == "pass":
                    return "PASS"

        return "N/A"

    # 判断规则，第一行不为N/A，最后一行不为pending，则这一行有效
    def acm_1(self):
        st = "ACM-1"
        self.tc[st + '_D'] = self.check_pass(st, ["W3:W123"])
        self.tc[st + '_E'] = self.check_pass(st, ["W128:W248"])
        self.tc[st + '_F'] = self.check_pass(st, ["W253:W373"])

    def acm_2(self):
        st = "ACM-2"
        self.tc[st + '_D'] = self.check_pass(st, ["W3:W20"])
        self.tc[st + '_E'] = self.check_pass(st, ["W25:W42"])
        self.tc[st + '_F'] = self.check_pass(st, ["W47:W64"])

    def acm_3(self):
        st = "ACM-3"
        self.tc[st + '_E'] = self.check_pass(st, ["W3:W63"])

    def acm_4(self):
        st = "ACM-4"
        self.tc[st + '_E'] = self.check_pass(st, ["W3:W62"])

    def acm_5(self):
        st = "ACM-5"
        self.tc[st + '_E'] = self.check_pass(st, ["W3:W63"])

    def acm_6(self):
        st = "ACM-6"
        self.tc[st + '_E'] = self.check_pass(st, ["W3:W63"])

    def aum_1_1(self):
        st = "AUM_1_1"
        self.tc[st + '_D'] = self.check_pass(st, ["W3:W123"])
        self.tc[st + '_E'] = self.check_pass(st, ["W128:W248"])
        self.tc[st + '_F'] = self.check_pass(st, ["W253:W373"])

    def aum_1_2(self):
        st = "AUM_1_2"
        self.tc[st + '_D'] = self.check_pass(st, ["W3:W123"])
        self.tc[st + '_E'] = self.check_pass(st, ["W128:W248"])
        self.tc[st + '_F'] = self.check_pass(st, ["W253:W373"])

    def aum_1_3(self):
        st = "AUM_1_3"
        self.tc[st + '_F'] = self.check_pass(st, ["W3:W123"])

    def aum_2_1(self):
        st = "AUM_2_1"
        self.tc["AUM_2_D"] = self.check_pass(st, ["W3:W44"])
        self.tc[st + '_E'] = self.check_pass(st, ["W49:W90"])
        self.tc[st + '_F'] = self.check_pass(st, ["W95:W136"])

    def aum_2_2(self):
        st = "AUM_2_2"
        self.tc[st + '_E'] = self.check_pass(st, ["W4:W45"])
        self.tc[st + '_F'] = self.check_pass(st, ["W50:W91"])

    def aum_3(self):
        st = "AUM_3"
        self.tc[st + '_D'] = self.check_pass(st, ["W3:W44"])
        self.tc[st + '_E'] = self.check_pass(st, ["W49:W90"])
        self.tc[st + '_F'] = self.check_pass(st, ["W95:W136"])

    def aum_4(self):
        st = "AUM_4"
        self.tc[st + '_D'] = self.check_pass(st, ["W3:W44"])
        self.tc[st + '_E'] = self.check_pass(st, ["W49:W90"])
        self.tc[st + '_F'] = self.check_pass(st, ["W95:W136"])

    def aum_5_1(self):
        st = "AUM_5_1"
        self.tc[st + '_D'] = self.check_pass(st, ["W3:W44"])
        self.tc[st + '_E'] = self.check_pass(st, ["W49:W90"])
        self.tc[st + '_F'] = self.check_pass(st, ["W95:W136"])

    def aum_5_2(self):
        st = "AUM_5_2"
        self.tc[st + '_D'] = self.check_pass(st, ["W3:W44"])
        self.tc[st + '_E'] = self.check_pass(st, ["W49:W90"])
        self.tc[st + '_F'] = self.check_pass(st, ["W95:W136"])

    def aum_6(self):
        st = "AUM_6"
        self.tc[st + '_D'] = self.check_pass(st, ["W3:W44"])
        self.tc[st + '_E'] = self.check_pass(st, ["W49:W90"])
        self.tc[st + '_F'] = self.check_pass(st, ["W95:W136"])

    def sum_1(self):
        st = "SUM_1"
        self.tc[st + '_D'] = self.check_pass(st, ["W3:W14"])
        self.tc[st + '_E'] = self.check_pass(st, ["W19:W30"])
        self.tc[st + '_F'] = self.check_pass(st, ["W35:W46"])

    def sum_2(self):
        st = "SUM_2"
        self.tc[st + '_D'] = self.check_pass(st, ["W3:W11"])
        self.tc[st + '_E'] = self.check_pass(st, ["W16:W24"])
        self.tc[st + '_F'] = self.check_pass(st, ["W29:W37"])

    def sum_3(self):
        st = "SUM_3"
        self.tc[st + '_D'] = self.check_pass(st, ["W3:W11"])
        self.tc[st + '_E'] = self.check_pass(st, ["W17:W25"])
        self.tc[st + '_F'] = self.check_pass(st, ["W30:W38"])

    def ssm_1(self):
        st = "SSM_1"
        self.tc[st + '_D'] = self.rule_check(st, "A3:A123", "G3:G123")
        self.tc[st + '_E'] = self.rule_check(st, "A128:A248", "G128:G248")
        self.tc[st + '_F'] = self.rule_check(st, "A253:A373", "G253:G373")

    def ssm_2(self):
        st = "SSM_2"
        self.tc[st + '_D'] = self.rule_check(st, "A3:A15", "F3:F15")
        self.tc[st + '_E'] = self.rule_check(st, "A20:A32", "F20:F32")
        self.tc[st + '_F'] = self.rule_check(st, "A37:A49", "F37:F49")

    def ssm_3(self):
        st = "SSM_3"
        self.tc[st + '_D'] = self.rule_check(st, "A3:A15", "F3:F15")
        self.tc[st + '_E'] = self.rule_check(st, "A20:A32", "F20:F32")
        self.tc[st + '_F'] = self.rule_check(st, "A37:A49", "F37:F49")

    def scm_1(self):
        st = "SCM_1"
        self.tc[st + '_D'] = self.rule_check(st, "E3:E52", "L3:L52")
        self.tc[st + '_E'] = self.rule_check(st, "E128:E177", "L128:L177")
        self.tc[st + '_F'] = self.rule_check(st, "E253:E302", "H253:H302")

    def scm_2(self):
        st = "SCM_2"
        self.tc[st + '_D'] = self.rule_check(st, "A3:A52", "H3:H52")
        self.tc[st + '_E'] = self.rule_check(st, "A57:A106", "H57:H106")
        self.tc[st + '_F'] = self.rule_check(st, "A111:A160", "F111:F160")

    def scm_3(self):
        st = "SCM_3"
        self.tc[st + '_D'] = self.rule_check(st, "A3:A52", "H3:H52")
        self.tc[st + '_E'] = self.rule_check(st, "A57:A106", "H57:H106")
        self.tc[st + '_F'] = self.rule_check(st, "A111:A160", "F111:F160")

    def scm_4(self):
        st = "SCM_4"
        self.tc[st + '_D'] = self.rule_check(st, "A3:A52", "J3:J52")
        self.tc[st + '_E'] = self.rule_check(st, "A57:A106", "J57:J106")
        self.tc[st + '_F'] = self.rule_check(st, "A111:A160", "J111:J160")

    def rlm_1(self):
        st = "RLM_1"
        self.tc[st + '_D'] = self.rule_check(st, "A3:A22", "J3:J22")

    def nmm_1(self):
        # todo 默认N/A
        st = "NMM_1"
        self.tc[st + '_D'] = "N/A"

    def lgm_1(self):
        st = "LGM_1"
        self.tc[st + '_E'] = self.rule_check(st, "A3:A32", "G3:G32")
        self.tc[st + '_F'] = self.rule_check(st, "A37:A66", "G37:G66")

    def lgm_2(self):
        st = "LGM_2"
        self.tc[st + '_E'] = self.rule_check(st, "A3:A32", "G3:G32")
        self.tc[st + '_F'] = self.rule_check(st, "A37:A66", "G37:G66")

    def lgm_3(self):
        st = "LGM_3"
        self.tc[st + '_E'] = self.rule_check(st, "A3:A32", "E3:E32")
        self.tc[st + '_F'] = self.rule_check(st, "A37:A66", "E37:E66")

    def lgm_4(self):
        st = "LGM_4"
        self.tc[st + '_E'] = self.rule_check(st, "A3:A32", "F3:F32")
        self.tc[st + '_F'] = self.rule_check(st, "A37:A66", "F37:F66")

    def dlm_1(self):
        st = "DLM_1"
        self.tc[st + '_E'] = self.rule_check(st, "A3:A122", "E3:E122")

    def tcm_1(self):
        # todo 默认N/A
        st = "TCM_1"
        self.tc[st + '_D'] = "N/A"

    def unm_1(self):
        st = "UNM_1"
        self.tc[st + '_E'] = self.rule_check(st, "A3:A62", "F3:F62")

    def unm_2(self):
        st = "UNM_2"
        self.tc[st + '_E'] = self.rule_check(st, "A3:A25", "E3:E25")

    def cck_1(self):
        st = "CCK_1"
        self.tc[st + '_D'] = self.rule_check(st, "A3:A32", "G3:G32")
        self.tc[st + '_E'] = self.rule_check(st, "A37:A66", "G37:G66")
        self.tc[st + '_F'] = self.rule_check(st, "A71:A100", "G71:G100")

    def cck_2(self):
        st = "CCK_2"
        self.tc[st + '_D'] = self.rule_check(st, "A3:A32", "G3:G32")
        self.tc[st + '_E'] = self.rule_check(st, "A38:A67", "G38:G67")
        self.tc[st + '_F'] = self.rule_check(st, "A73:A102", "G73:G102")

    def cck_3(self):
        st = "CCK_3"
        self.tc[st + '_D'] = self.rule_check(st, "A3:A32", "I3:I32")
        self.tc[st + '_E'] = self.rule_check(st, "A38:A67", "I38:I67")
        self.tc[st + '_F'] = self.rule_check(st, "A73:A102", "I73:I102")

    def gec_1(self):
        # todo 默认N/A
        st = "GEC_1"
        self.tc[st + '_D'] = "N/A"
        self.tc[st + '_E'] = "N/A"
        self.tc[st + '_F'] = "N/A"

    def gec_2(self):
        st = "GEC_2"
        self.tc[st + '_D'] = self.rule_check(st, "A3:A73", "I3:I73")
        self.tc[st + '_E'] = self.rule_check(st, "A79:A149", "I79:I149")
        self.tc[st + '_F'] = self.rule_check(st, "A155:A225", "I155:I225")

    def gec_3(self):
        st = "GEC_3"
        self.tc[st + '_D'] = self.rule_check(st, "A3:A73", "G3:G73")
        self.tc[st + '_E'] = self.rule_check(st, "A78:A148", "G78:G148")
        self.tc[st + '_F'] = self.rule_check(st, "A153:A223", "G153:G223")

    def gec_4(self):
        st = "GEC_4"
        self.tc[st + '_D'] = self.rule_check(st, "A3:A73", "G3:G73")
        self.tc[st + '_E'] = self.rule_check(st, "A77:A147", "G77:G147")
        self.tc[st + '_F'] = self.rule_check(st, "A151:A221", "G151:G221")

    def gec_5(self):
        st = "GEC_5"
        self.tc[st + '_D'] = self.rule_check(st, "B4:B23", "F4:F23")
        self.tc[st + '_E'] = self.rule_check(st, "B28:B47", "F28:F47")
        self.tc[st + '_F'] = self.rule_check(st, "B52:B71", "F52:F71")

    def gec_6(self):
        st = "GEC_6"
        self.tc[st + '_D'] = self.rule_check(st, "A3:A22", "G3:G22")
        self.tc[st + '_E'] = self.rule_check(st, "A27:A46", "G27:G46")
        self.tc[st + '_F'] = self.rule_check(st, "A52:A71", "G52:G71")

    def gec_7(self):
        st = "GEC_7"
        self.tc[st + '_E'] = self.rule_check(st, "A3:A22", "G3:G22")
        # todo 默认N/A
        self.tc[st + '_F'] = "N/A"

    def gec_8(self):
        st = "GEC_8"
        self.tc[st + '_F'] = self.rule_check(st, "A3:A14", "G3:G14")

    def cry_1(self):
        st = "CRY_1"
        self.tc[st + '_D'] = self.rule_check(st, "A4:A151", "G4:G151")
        self.tc[st + '_E'] = self.rule_check(st, "A157:A304", "G157:G304")
        self.tc[st + '_F'] = self.rule_check(st, "A310:A457", "G310:G457")

    def run(self):
        """
        一次性运行从 acm_1 到 cry_1 的所有函数。
        """
        # ACM 系列
        self.acm_1()
        self.acm_2()
        self.acm_3()
        self.acm_4()
        self.acm_5()
        self.acm_6()

        # AUM 系列
        self.aum_1_1()
        self.aum_1_2()
        self.aum_1_3()
        self.aum_2_1()
        self.aum_2_2()
        self.aum_3()
        self.aum_4()
        self.aum_5_1()
        self.aum_5_2()
        self.aum_6()

        # SUM 系列
        self.sum_1()
        self.sum_2()
        self.sum_3()

        # SSM 系列
        self.ssm_1()
        self.ssm_2()
        self.ssm_3()

        # SCM 系列
        self.scm_1()
        self.scm_2()
        self.scm_3()
        self.scm_4()

        # RLM 系列
        self.rlm_1()

        # NMM / LGM / DLM / TCM / UNM / CCK 系列
        self.nmm_1()
        self.lgm_1()
        self.lgm_2()
        self.lgm_3()
        self.lgm_4()
        self.dlm_1()
        self.tcm_1()
        self.unm_1()
        self.unm_2()
        self.cck_1()
        self.cck_2()
        self.cck_3()

        # GEC 系列
        self.gec_1()
        self.gec_2()
        self.gec_3()
        self.gec_4()
        self.gec_5()
        self.gec_6()
        self.gec_7()
        self.gec_8()

        # CRY 系列
        self.cry_1()


def tc_2_trf(tds_temp: dict, result_template: dict, scope_d: str, scope_e: str, scope_f: str):
    trf_d = {}
    trf_e = {}
    trf_f = {}
    tds_all = {}
    # 将red 的test case config 配置文件的的结果转化为trf d e f的结果,以及tds最终结果
    for k, v in tds_temp.items():
        trf_v = result_template[v]
        # 先写入tds
        tds_all['RE' + k] = v

        # 再写入不同的trf
        if k.endswith('_D'):
            kd = 'TRF' + k[:5] + '_D'
            # 如果没有，则增加，如果有PASS则不动，否则则替换，这里是为了AUM_1_1_D 和 AUM_1_2_D 取PASS结果

            if kd not in trf_d or trf_d.get(kd) != "P":
                trf_d[kd] = trf_v

        elif k.endswith('_E'):
            ke = 'TRF' + k[:5] + '_E'
            if ke not in trf_e or trf_e.get(ke) != "P":
                trf_e[ke] = trf_v

        elif k.endswith('_F'):
            kf = 'TRF' + k[:5] + '_F'
            if kf not in trf_f or trf_f.get(kf) != "P":
                trf_f[kf] = trf_v

    # todo 此处为了方便理解，没有在循环时直接处理，而是全部处理好后再批量修改
    # Out of scope 则把该章节全部置为 N/A
    if scope_d == "Out of scope":
        trf_d = dict.fromkeys(trf_d, 'N/A')
        for key in tds_all.keys():
            if isinstance(key, str) and key.endswith('_D'):
                tds_all[key] = 'N/A'
    if scope_e == "Out of scope":
        trf_e = dict.fromkeys(trf_e, 'N/A')
        for key in tds_all.keys():
            if isinstance(key, str) and key.endswith('_E'):
                tds_all[key] = 'N/A'
    if scope_f == "Out of scope":
        trf_f = dict.fromkeys(trf_f, 'N/A')
        for key in tds_all.keys():
            if isinstance(key, str) and key.endswith('_F'):
                tds_all[key] = 'N/A'

    return trf_d, trf_e, trf_f, tds_all


def get_red_result_by_config():

    # 获取red的临时结果，从配置中预取，后续慢慢改
    tds_temp = global_config['RED']['TC']
    result_template = global_config['TestResult']['General']
    # 读取实际的scope，全局修改
    scope_d = global_config['ParametersDetail']['Test_Scope_d']
    scope_e = global_config['ParametersDetail']['Test_Scope_e']
    scope_f = global_config['ParametersDetail']['Test_Scope_f']

    trf_d, trf_e, trf_f, tds_all = tc_2_trf(tds_temp, result_template, scope_d, scope_e, scope_f)

    tds_temp.update(trf_d)
    tds_temp.update(trf_e)
    tds_temp.update(trf_f)
    tds_temp.update(tds_all)
    return tds_temp


def get_red_result_by_einfo():

    # 通过einfo读取结果，避免手动填写
    einfo = EInfo(efile=doc_red_einfo)
    scope_d, scope_e, scope_f = einfo.get_scope()
    einfo.run()
    result_template = global_config['TestResult']['General']
    trf_d, trf_e, trf_f, tds_all = tc_2_trf(einfo.tc, result_template, scope_d, scope_e, scope_f)

    einfo.tc.update(trf_d)
    einfo.tc.update(trf_e)
    einfo.tc.update(trf_f)
    einfo.tc.update(tds_all)
    return einfo.tc


def get_red_result(einfo=False):
    #  默认使用config.yaml 文件中的参数作为入参
    if einfo:
        tds_temp = get_red_result_by_einfo()
    else:
        tds_temp = get_red_result_by_config()
    return tds_temp


# 创建 Cybersecurity Risk Assessment Review Template.xlsx 文件
def create_red_risk_excel(template_file, new_file, text):

    # 加载Excel文件
    wb = load_workbook(template_file)

    # 选择Sheet, 修改Result sheet
    sheet = wb.worksheets[2]

    # 修改单元格数据
    sheet["C13"] = text['Test_Finish']
    sheet["C14"] = text['Checked_By']

    # 保存为新文件（自动创建独立副本）
    from utils.report_marks import mark_excel
    mark_excel(wb)
    wb.save(new_file)
    print(f"新文件已生成：{new_file}")


# 创建 RED_Cybersecurity_Evaluation_of_Scope_Applicability.xlsx 文件
def create_red_scope_excel(template_file, new_file, text):

    wb = load_workbook(template_file)
    # Product info (By applicant) sheet
    sheet = wb.worksheets[1]
    sheet["B1"] = text['Client']
    sheet["B2"] = text['Client']
    sheet["B3"] = text['Model_No']
    sheet["B4"] = text['All_Model_No']
    sheet["B5"] = text['Product_Name']
    sheet["B6"] = text['Product_Description']
    sheet["B10"] = text['Communication_Interface']

    sheet["B11"] = "N/A"
    sheet["B12"] = "None"
    sheet["B13"] = 'Through the ' + text['Communication_Interface'] + ' to connect to the network'
    sheet["B14"] = text['Trade_Mark'] + ' cloud'
    sheet["B16"] = text['APP_IOS'] + ' ' + text['APP_Android']

    sheet2 = wb.worksheets[2]
    sheet2["D25"] = text['Checked_By']

    sheet3 = wb.worksheets[3]
    pn = text['Product_Name']
    _txt = """Not Applicable. 
    The DUT is a %s,  
    TL confirmed there is no ssh debug interface, 
    no password in user interface,  
    no password in the software.""" % pn
    sheet3["D5"] = _txt

    from utils.report_marks import mark_excel
    mark_excel(wb)
    wb.save(new_file)
    print(f"新文件已生成：{new_file}")


# 创建 Restrictions in OJ of RED-DA.xlsx 文件
def create_oj_excel(template_file, new_file, text):

    wb = load_workbook(template_file)
    sheet = wb.worksheets[0]
    pn = text['Product_Name']
    _txt = """Not Applicable. 
    The DUT is a %s,  
    TL confirmed there is no ssh debug interface, 
    no password in user interface,  
    no password in the software.""" % pn

    sheet["D3"] = _txt

    from utils.report_marks import mark_excel
    mark_excel(wb)
    wb.save(new_file)
    print(f"新文件已生成：{new_file}")


if __name__ == '__main__':
     a = get_red_result_by_einfo()
     print(a)