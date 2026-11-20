# v7 审核工作台更新

本包为已有项目的增量更新，不含客户报告、Python 环境或 Mac 二进制依赖。继续使用 Python 3.12，无新增 Python 依赖。请保留服务器上的 schemas、requirements.txt 和虚拟环境。

## 更新步骤

先将压缩包上传至 /tmp/cra-document-comparator-update-v7.zip，然后执行以下命令。备份目录名若已存在，请换一个新名字。

```bash
cp -a /opt/cra-tool/cra-document-comparator /opt/cra-tool/cra-document-comparator-backup-before-v7
unzip -o /tmp/cra-document-comparator-update-v7.zip -d /opt/cra-tool/cra-document-comparator
systemctl restart cra-tool
systemctl status cra-tool --no-pager
```

通过服务器网址后加 `?v=7` 打开页面。若服务名称不是 cra-tool，请改用实际名称。遇到异常可查看 `journalctl -u cra-tool -n 80 --no-pager`。回退时停止服务，将备份恢复到原项目路径，再启动服务；保留新版目录以便排查。

## 验收

分别上传风险分析和漏洞处理 TRF/TDS；Checklist 可选。检查三处 TDS 判定、基础参数、型号附表、原文位置和问题处理状态。选择基准前须由审核人确认版本、条款与委托范围。参考基准源自已有报告，不是完整标准声明。

新增六类审核：基础参数、判定理由、条款覆盖、复制残留/矛盾提示、证据引用、问题复核与版本对比。采用规则提示，不替代技术判断，不进行截图 OCR 或真实性验证。

用户可移除选中的报告和 BOM，不会删除电脑原件。上传文件在部署服务器临时处理，处理结束清理；审核状态只在当前页面内存中，关闭前请导出 JSON。导出的 JSON/HTML 包含报告摘录，应按内部资料管理。版本复核仅在项目、类型、规则和基准一致时沿用证据未变化的状态；本轮未检出不自动视为已解决。

建议在公网部署前启用 HTTPS、身份验证和上传访问限制。当前应用本身不提供账户权限系统。

回归测试：在项目目录执行 `/opt/cra-tool/.venv/bin/python -m unittest test_verdict_parser test_review_engine`。
