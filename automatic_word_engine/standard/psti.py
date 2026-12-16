# -*- coding: utf-8 -*-
# @Time         : 2024/4/16 13:19
# @Author       : GeorgeZhang
# @Description  : 存放处理psti文件的函数
from global_path import global_config
from standard.base import Base


def get_psti_result():

    trf = {}
    # 获取psti的tds结果，目前临时 直接从配置拿取，后续从文件中读
    tds = global_config['PSTI']['TC_TDS']
    result_template = global_config['TestResult']['General']
    # 将tds结果转化为trf结果
    for k, v in tds.items():
        _k = 'trf_' + k
        _v = result_template[v]
        trf[_k] = _v
    tds.update(trf)
    return tds


class PSTI(Base):
    pass


if __name__ == '__main__':
    aa = get_psti_result()
    print(aa)
