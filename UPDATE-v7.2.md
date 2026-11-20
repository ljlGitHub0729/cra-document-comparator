# v7.2 页面精简更新

- 移除覆盖基准与审核记录设置区、审核人输入。
- 移除版本复核及 JSON 记录导出；每次审核重新开始，不继承上一轮状态。
- 保留本次问题处理说明及 HTML 审核清单导出。
- 型号附表按文件展示原表文字、行列及合并单元格，不再拆为字段对比表。不是 Word 页面的图片预览。旧 DOC 请转 DOCX 以展示原表结构。
- 不自动启用覆盖基准：可以检查文件间缺项，但不能发现双方同时漏项。

将更新包上传服务器，备份项目目录，然后解压到 `/opt/cra-tool/cra-document-comparator`，重启 `cra-tool` 服务。使用 Python 3.12，无新增依赖。本包为增量包，不含用户报告、虚拟环境和 schemas，请保留服务器现有这些文件。

```bash
cp -a /opt/cra-tool/cra-document-comparator /opt/cra-tool/cra-document-comparator-backup-before-v7.2
unzip -o /tmp/cra-document-comparator-update-v7.2.zip -d /opt/cra-tool/cra-document-comparator
systemctl restart cra-tool
systemctl status cra-tool --no-pager
```

刷新网址 `?v=7.2`。上传文件在服务器临时处理；本次备注仅保存在页面内存，关闭前可导出 HTML 留档。
