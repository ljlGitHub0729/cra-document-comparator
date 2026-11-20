# 风险分析与 TDS 三处判定更新

把更新包中的文件覆盖到云服务器的实际项目目录（与 server.py 同级），保留原来的 schemas、static/cyclonedx.js、cyclonedx_validator.py、requirements.txt 和服务器虚拟环境。本包只包含变更文件，不含客户文档、不含 Mac 依赖。

新增 verdict_parser.py 必须一并上传。

在服务器执行：

```bash
systemctl restart cra-tool
systemctl status cra-tool
```

刷新网页（可在网址后加 ?v=6）。无需安装新依赖。

如使用其他服务名称或手动启动方式，请重启实际运行的 Python 服务。此更新不会自动修改云服务器。

主要变化：

- 可选择自动识别、CRA 漏洞处理、CRA 风险分析；不接受混合类型。
- 支持带方括号和无方括号的条款编号、编号后的标题，以及 PC / Pass on condition。
- TDS 正文右上角、观察记录底部 Verdict is、汇总表 Result 独立读取和展示。
- 同时展示 TDS 内部核对、TRF 与 TDS 汇总表核对。缺少位置不会判为完全一致。
- Word 下拉字段按已选值或默认值解析，来源中明确标注。模板中的判定条件说明不算实际判定。
- TRF/TDS 请使用 DOCX；Checklist 继续选填。

如需运行自动回归测试，在项目目录执行：

```bash
/opt/cra-tool/.venv/bin/python -m unittest test_verdict_parser.py
```
