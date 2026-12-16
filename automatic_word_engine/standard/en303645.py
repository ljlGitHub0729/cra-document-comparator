from docx.shared import Pt, RGBColor
from docx.enum.text import WD_PARAGRAPH_ALIGNMENT
from global_path import global_config, doc_en303_ics
from standard.base import Base
from utils.tool import get_content, print_table

"""
1、判断TDS的每项testcase结果是否和第一页的Verdict Table一致

2、同时可以判断，TDS --- 5.6.1.2 Test case 5.6-1-2 (functional)	PASS
            这一行的结果和测试内容中结尾的 Test Pass 等是否相同

3、TRF, ICS 也可以进行判断
"""

# 所有TDS中测试的标题和对应的testcase
tc_template = [value for value in global_config['EN303645']['TDS-TC'].values()]


# 生成word时的字体颜色
color_rgb = {
    "N/A": RGBColor(0, 176, 80),
    "PASS": RGBColor(112, 48, 160),
    "Black": RGBColor(255, 255, 255),
}

# 报告中的结果（对应的测试内容的最后一行），当标题中的PASS判断不出来时，可用tds详情判断
tds_test_result = global_config['TestResult']['TDS']
trf_test_result = global_config['TestResult']['TRF']
ics_test_result = global_config['TestResult']['ICS']


def ics_check(file):
    _ics = ICS(file)
    # 获取ics对应的结果表
    txt = _ics.get_table()

    # 将结果进行详细输出
    ics_clause = global_config['EN303645']['ICS-Clause']
    r = _ics.get_result_detail(ics_clause)
    print("ics 结果：     \t", r)
    # 返回一个详细结果，一个粗略结果
    return r, txt


def load_ics(doc_conf: dict):
    # 303645 将ics的结果和转化为trf的结果，一起加载到config里面，用于后续的写入
    # 303645 此处先查找ics所有的结果，将所有的标题换成ax5_0_1_1,因为模版不允许使用.作为变量
    ics, ics_simple = ics_check(doc_en303_ics)
    new_ics = {}
    new_trf = {}
    for _k in ics.keys():
        j = 'ax' + _k.replace('.', '_')
        new_ics[j] = ics[_k]
    # 根据ics加载303645 TRF 所需的结果
    for _i in ics_simple.keys():
        j = 'ax' + _i.replace("Provision ", '').replace('.', '_').replace('-', '_')
        new_trf[j] = global_config['TestResult']['General'].get(ics_simple[_i])
    doc_conf.update(new_ics)
    doc_conf.update(new_trf)


class TDS(Base):

    def __init__(self, file_path: str, test_case: list, verdict_table_paragraph: str):
        super().__init__(file_path)
        self.verdict_table_paragraph = verdict_table_paragraph if verdict_table_paragraph else 'Verdict Table'
        self.test_case = test_case if test_case else tc_template
        self.test_case_paragraph = []  # testcase 段落 docx.Document.paragraphs

    def set_test_case(self, test_case):
        self.test_case = test_case  # 需要被校验的段落标题

    def set_verdict_table_paragraph(self, verdict_table_paragraph):
        self.verdict_table_paragraph = verdict_table_paragraph  # 需要被校验的表格标题

    def get_paragraphs(self):
        # 段落读取
        _index = 0
        for paragraph in self.document.paragraphs:
            self.all_paragraph.append(paragraph)
            content = get_content(paragraph.text)
            if content == "":
                continue
            # print("序号:\t %d, 段落标题:\t %s" % (_index, content))

            _index += 1
            self.test_case_paragraph.append(paragraph)
        return self.test_case_paragraph

    def _get_table_under_paragraphs(self, paragraph):
        # 获取段落下的第一个表格
        _table = None
        for _table_index, _table in enumerate(self.document.tables):
            if _table._element is paragraph._element.getnext():
                # print("找到表格，索引为:", table_index)
                return _table
        return _table

    def get_test_case_result(self):
        # 查找所有详细内容test_case 下面的 title和Result, 根据每个表格的结果判断
        for _p in self.test_case_paragraph:
            if _p.text not in self.test_case:
                continue
            # 如果是需要进行校验的testcase段落，则查找段落后面的表格
            table = self._get_table_under_paragraphs(_p)
            # 获取目标表格对象
            if table:
                # print_table(table)
                # 获取表格的第一行数据，即"5.14.4.1 Test case 6-4-1" 和 "PASS 还是 N/A 还是 FAIL"
                cell0 = table.rows[0].cells[0].text
                # TODO 第二个数据可能是个下拉框，暂不支持下拉框选项
                cell1 = table.rows[0].cells[1].text

                # 截取"5.0.1.1 Test case 4-1-1"的前部分"5.0.1.1"
                key = cell0.split()[0]
                self.result[get_content(key)] = get_content(cell1)
        return self.result

    def get_test_case_result_by_detail(self):
        tds_result_by_detail = {}
        # 查找所有详细内容test_case 下面的 title和Result
        # 根据每个表格的详细测试信息，文档末尾的 Test Pass，Test Not Applicable, Test Fail
        for _p in self.test_case_paragraph:
            if _p.text not in self.test_case:
                continue
            table = self._get_table_under_paragraphs(_p)
            if table:
                # 获取表格的第一行数据，即"5.14.4.1 Test case 6-4-1"
                cell0 = get_content(table.rows[0].cells[0].text)
                # 获取表格的第三行数据，即"Remark (additional info or observation during the test):"
                # 找到最后一个结论
                cell20 = get_content(table.cell(2, 0).paragraphs[-1].text)

                # 截取"5.0.1.1 Test case 4-1-1"的前部分"5.0.1.1"
                key = cell0.split()[0]
                value = tds_test_result.get(cell20)
                # 如果能找到结果，则转化为字典对应的值，如果找到的数据不对，则直接返回找到的数据
                tds_result_by_detail[key] = value if value else cell20

        return tds_result_by_detail

    def get_verdict_table(self):
        # 读取Verdict Table的表格
        table = None
        for _p in self.all_paragraph:
            if _p.text == self.verdict_table_paragraph:
                table = self._get_table_under_paragraphs(_p)
                if table:
                    break
        res = {}
        # Verdict Table内容
        for row in table.rows:
            res_key = row.cells[1].text
            res_value = row.cells[0].text
            if res_value in ["PASS", "N/A", "FAIL", "N/T"]:
                # 去除前后空字符串
                res[get_content(res_key)] = get_content(res_value)

        return res

    def generate_docx_table(self, table, result, detail):
        # 基于模版，修改指定表格的值，生成一份新的docx
        # 生成判决 PASS N/A FAIL
        cell01 = table.cell(0, 1)
        cell01.text = result  # PASS N/A FAIL
        cell01.paragraphs[0].alignment = WD_PARAGRAPH_ALIGNMENT.JUSTIFY  # 两端对齐
        run = cell01.paragraphs[0].runs[0]
        run.bold = True
        run.font.name = 'Arial'  # 设置字体为 Arial
        run.font.size = Pt(10)  # 设置字体大小
        run.font.color.rgb = color_rgb["Black"]  # 设置字体颜色为蓝色

        # 具体内容 Arial 10pt
        cell20 = table.cell(2, 0)
        cell20_color = color_rgb[result]
        cell20.paragraphs[0].add_run(detail, bold=True, font_size=Pt(10), font_color=cell20_color)
        cell20.paragraphs[0].alignment = WD_PARAGRAPH_ALIGNMENT.JUSTIFY  # 两端对齐


class TRF(Base):
    def get_table(self):
        # 因为trf只有一个表格，所以直接读取表格,结果表再第三张, 如果出现问题，请使用word视图模式查看表格在第几张
        table = self.document.tables[2]
        for row in table.rows:
            k = get_content(row.cells[0].text)
            v = get_content(row.cells[-1].text)
            # 只获取在配置中配置过的结果模型
            v = trf_test_result.get(v)
            if v:
                self.result[k] = v
        return self.result


class ICS(Base):
    def get_table(self):
        # 因为trf只有一个表格，所以直接读取表格,结果表在第2张, 如果出现问题，请使用word视图模式查看表格在第几张
        # ICS文件5.12-3 与5.13-1 中间有断层，记得手动修复word，否者程序会卡在5.12-3
        table = self.document.tables[1]
        # print_table(table)
        for row in table.rows:
            try:
                k = get_content(row.cells[0].text)
                v = get_content(row.cells[-1].text)
                # 只获取在配置中配置过的结果模型
                v = ics_test_result.get(v)
                if v:
                    self.result[k] = v
            except Exception as e:
                print(e)
        return self.result
