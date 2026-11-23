# CRA 报告质量审核工作台

面向 TRF、TDS 和项目 Checklist 的内部辅助审核工具，提供条款判定核对、基础参数与系列型号比对、附表引用解析、问题处理，以及 CycloneDX BOM 格式校验。网页采用蓝白色工作台布局，可部署在本机或 Linux 服务器。

本说明按当前实现（v8，新增报告信息替换）整理。历史 UPDATE 文档是对应版本的变更记录，不代表其中所有功能仍然保留。

> 本工具采用规则解析，不使用大模型语义审核，不替代技术审核或认证结论。没有检出问题不等于报告没有问题。

## 1. 功能概览

| 功能区 | 主要用途 |
| --- | --- |
| 文件上传 | TRF、TDS 必填，Checklist 选填，可以单独移除已选文件 |
| 审核问题清单 | 按类别、优先级、处理状态筛选，查看原文与复核建议 |
| 条款判定 | 对比 TRF 和 TDS 三处实际判定，区分冲突、缺项及未完整核对 |
| 基础参数 | 对比项目、客户、型号、版本、接口等信息，解析附表引用 |
| 型号清单 | TRF / TDS / Checklist 三列对齐，显示数量、重复和双方独有型号 |
| 型号附表 | 按文件显示原附表文字、行列及合并单元格，支持搜索 |
| HTML 导出 | 导出本轮审核问题、处理说明和来源摘录 |
| CycloneDX | 按本地官方 Schema 校验 JSON/XML，展示错误与组件信息 |
| 报告信息替换 | 单独上传 1–3 份 DOCX，预览项目号及持证人信息，确认后下载标黄的修改报告 |

### 报告信息替换（新增）

页面上选择「报告信息替换」，上传原始 DOCX，输入新项目号、持证人名称、地址和 Client No.，点击「识别字段并预览」。逐份核对原值、新值和识别处数，勾选范围确认后生成并下载 ZIP，其中包含修改后的 Word 文件。可单独移除上传文件；更换文件或输入内容后必须重新预览。

- 当前针对 RED TRF 18031-1 / 18031-2 和 TDS-RED_CS 样例的明确标签结构实现，不保证任意 Word 模板可用。只支持 `.docx`，一次最多 3 份、文件总大小最多 119 MB。
- 项目号从 Report No. / Order No/Item No. 等主字段识别；替换正文和页眉页脚中相同完整编号，包括附件文件名引用；不会修改实际附件文件或其他不同编号。
- 持证人信息仅替换明确的 Client / Applicant / Certificate holder 区域，不因为名称相同而修改 Manufacturer、实验室、商标或正文其他提及。
- TDS 中没有地址或 Client No. 时，预览显示「未找到，不修改」，不新增字段。字段多义、特殊结构、修订或不支持的动态域会停止处理，不猜测替换。支持样例 TDS 的 FORMTEXT 项目号域，同时更新其默认值。
- 仅修改目标文字及黄色高亮，保留原有运行片段的字体属性、段落和表格属性；未涉及的 ZIP 内部部件保持字节一致。相同的新旧值不修改、不标黄。新文字按原字符片段分配原字体格式，不自动缩小字号；文字长度变化仍可能使 Word 自动换行或分页，不能保证页数不变。下载后应在 Word 中复核。
- 不调用外部 AI 或文档服务。请求在部署服务器处理，不长期保存上传或生成文件；浏览器负责下载，刷新页面会丢失下载链接。旧式 multipart 解析器可能使用请求期临时文件。不要把工具无鉴权暴露到公网。
- 新代码无额外 Python 依赖；更新时须一并部署 `report_replace.py`、`server.py`、`static/index.html`、`static/cyclonedx.js` 和 `static/report-replace.js`，然后重启服务并刷新页面。

测试：`python3.12 -m unittest discover -v`（包括字段定位、制造商隔离、字体与未修改部件保留、表单默认值和确认哈希校验）。

当前页面不提供覆盖基准设置、单独的“条款覆盖”页签、历史记录导入、版本复核、审核人输入或 JSON 审核记录导出。问题分类中的“条款覆盖”仍可归类文件间缺项、重复等发现。

## 2. 输入要求与使用流程

### 文件要求

| 输入 | 必填 | 格式及要求 |
| --- | --- | --- |
| A：TRF | 是 | DOCX，包含支持的条款判定表 |
| B：TDS | 是 | DOCX，与 TRF 属于同一报告类型 |
| C：Checklist | 否 | 推荐 DOCX；旧 DOC 依赖 macOS 的 textutil |
| CycloneDX BOM | 独立工具 | JSON 或 XML，不支持 ZIP、Protobuf |

报告类型支持自动识别、CRA 漏洞处理（PRE/RCP/VRF 等）及 CRA 风险分析（RMA/CLA）。混用类型、选错类型或未识别到条款时会报错，不会将零条结果算作通过。

文档上传请求总大小（多份文件和表单合计）上限为 **120 MB**；BOM 单次请求上限为 **120 MB**。反向代理可能有更小的限制。前端超过 2 分钟会中止等待，但不保证服务器同步停止处理。

Linux 上请将旧 DOC 另存为 DOCX，仅改扩展名无效。扫描图片、PDF、加密 Word 文件不属于当前文档解析支持范围。

### 操作步骤

1. 通过 HTTP 服务网址打开页面，不要直接双击 static/index.html。
2. 选择报告类型，上传 TRF 和 TDS；需要三方参数比较时再上传 Checklist。
3. 点击“开始质量审核”，先查看高优先级问题。
4. 在问题清单中查看文件名、原文摘录、表格行列或段落位置。
5. 在条款判定、基础参数和型号附表中核对明细。
6. 选择问题处理状态、填写说明，再点击“保存本项复核”。
7. 关闭页面或重新审核前，按需导出 HTML 清单留档。

移除文件只取消本次选择，不删除电脑原件。更换文件或报告类型后，页面会提示旧结果需要重跑。每次成功审核会重置人工处理状态，不继承上一轮备注。

## 3. 条款判定核对

### 四处来源

| 来源 | 位置 |
| --- | --- |
| TRF | 条款判定 / Result 列 |
| TDS 正文 | 每个条款正文右上角判定 |
| TDS 观察记录 | Assessment observation 或受支持 Remark 区域中的 Verdict is |
| TDS 汇总表 | Verdict Table 的 Result |

按条款编号对应，不比较标准正文是否逐字相同。分别展示 TDS 内部三处核对、TRF 与 TDS 汇总表核对及综合结果，支持按条款编号、判定值和状态筛选。

### 规则

- P 归一为 PASS，F 归一为 FAIL，支持 N/A、PC、Pending 等。
- Pass on condition 归一为 PC；PC 不等同于 PASS。
- 来源缺失、为空或无法识别时标记缺项/未完整核对，不推定一致。
- “The verdict PASS is assigned if …”等条件说明不算实际结论。
- 对已支持的 Word 旧式下拉字段，优先读取已选值，否则读取默认值；默认索引未指定时按首项处理，来源中标注读取方式。
- 模板缺少右上角位置时，即使 TRF 和 TDS 汇总一致，也不显示四处完整一致。

来源是解析得到的表格、行列或段落序号，**不是 Word 页码**。特殊模板、文本框及未支持的控件仍可能需要人工检查。

## 4. 基础参数与型号

### 4.1 字段提取和匹配

支持项目号、客户、制造商、产品名称、型号、标准及版本、固件、PCB、SoC/MCU、通信模块、通信接口、本地接口、用户界面、协议、操作系统、云平台、商标、项目负责人，以及不同含义的日期字段。

| 原始标签示例 | 统一字段 |
| --- | --- |
| PCB、Hardware PCB Version、Mainboard PCB No. | PCB |
| Firmware、Firmware Version、Device firmware version | 固件版本 |
| Model No.、Model Number、Model and/or type reference | 型号 |
| SoC/MCU、MCU/SOC | SoC / MCU |

匹配采用已配置别名和短标签的受限关键词规则，不是任意文本的语义模糊匹配。不会因为正文提到 PCB 就把整句当作字段，也不自动将不同板卡合并。未知标签或歧义需人工复核。

一般参数使用规范化文本比较，忽略大小写、空白及部分书写符号，应结合保留的原值复核；型号清单使用独立规则，保留内部连字符等符号。固件数字版本前的 V 前缀可以忽略，例如 02.22.08 与 V02.22.08，页面保留原值和比较说明。

标准编号或版本不同不会自动认定等效。Bluetooth 与 BLE 等可能有技术差别的参数不按宽泛语义合并。日期只比较相同含义，不把签发日期和测试日期混为同一字段。

### 4.2 Refer to Table 1 引用解析

1. 在当前文件中按真实标题查找对应 Table 编号，不将 XML 中第一个表当作 Table 1。
2. 识别附表字段及型号列，支持表头前存在标题行的常见结构。
3. 优先按 TDS 单个代表型号取值；没有单个代表型号时尝试本文件单个型号。
4. 没有型号约束时，只有候选字段值唯一一致才自动取值。
5. 保留原始引用、实际值和附表位置。找不到、无法匹配或候选值不同，仍提示人工核对。

对“No. / Module / Communication module / MCU/SOC / Firmware / PCB”这类表头，只有存在单独 Communication module 列时，才将 Module 解释为产品型号列，避免把真正的通信模块误认成型号。

### 4.3 完整型号清单

- 支持一个或几十个型号，按中英文逗号、分号和换行拆分。
- 忽略顺序、大小写及空白，保留连字符等内部符号。
- 显示条目数、去重数量、重复次数、共同型号及双方独有型号。
- TRF / TDS / Checklist 三列展示，同一型号按行对齐；缺少型号显示“—”，差异行高亮。
- Checklist 未上传时不参与比较。
- 数量相同不代表型号相同；存在重复项不会作为完整清单一致。
- 单个代表型号包含在系列中，不等于完整系列清单一致，页面明确提示范围差异。

### 4.4 原附表展示

按文件展示识别到的型号表和带编号附表的文字、行列及合并单元格，不再把每个型号拆成固件/PCB 等多行对照。搜索筛选包含关键词的附表，并保留整表查看。

这不是 Word 页面图片预览，不保证字体、分页或图片等视觉样式一致。文件未识别到附表时如实提示，不借用其他文件的表填充。

## 5. 审核问题、人工处理与导出

问题规则涉及：

- 参数差异、关键字段未识别、型号范围及附表参数差异。
- 判定冲突、未填写、Pending，以及观察理由过短、PC 条件或 FAIL 描述不明确。
- 文件间条款缺失、受支持结构中的重复条款。
- 占位文字、其他项目号、重复观察记录及部分明确能力描述矛盾。
- 图片关系缺失、截图引用、表格编号引用及外部附件待确认。

这些规则不做完整语义理解。合法项目引用、合理记录复用或模板差异也可能触发提示，应结合上下文判断。

可按类别、高/中/提示优先级、处理状态及关键词筛选。状态包括待确认、确认问题、合理差异、人工确认已解决。后两项必须填写说明；未点击保存的输入不算已保存记录。

HTML 导出包含本轮问题、处理状态、说明、时间及来源摘录，可独立打开。它不是完整 TRF/TDS，也不是全部参数和附表的全量导出；不能导回系统恢复记录。

**能力边界：** 当前网页没有完整标准基准，不能发现两份文件双方同时遗漏的条款；不做截图 OCR、清晰度及真实性鉴定；未上传的外部附件不能验证内容。最终判断由审核人负责。

## 6. CycloneDX BOM 校验

独立入口支持 JSON 1.2–1.7、XML 1.0–1.7，以 schemas/ 实际附带规则为准。自动识别版本，使用本地官方 Schema 校验，展示错误位置、原因、组件名称、版本及 Package URL。

- 错误最多展示 100 项，组件列表最多展示 500 项，计数可包含嵌套及主组件。
- 未支持版本、非 CycloneDX 内容、含 DTD 的 XML 等会报错。
- 格式 PASS 不表示 SBOM 完整或组件不存在漏洞。
- 官方工具入口是外部页面，需重新选择文件，不会自动传送当前 BOM。

规则位于 schemas/，许可证见 [schemas/LICENSE](schemas/LICENSE)。维护规则可运行 python download_schemas.py 下载公开规则，需要网络但不发送报告/BOM。实际校验使用本地规则。

## 7. 运行环境与本地启动

推荐 **Python 3.12** 和现代浏览器。服务当前使用标准库 cgi，不能直接升级至 Python 3.13 及以上。前端是原生 HTML/CSS/JavaScript，不需要 Node.js 构建；Node.js 仅供开发浏览器测试使用。

文档解析使用 Python 标准库；CycloneDX 依赖 requirements.txt 中的 jsonschema 和 lxml。首次部署需要完整工程及 schemas/，不能只使用增量更新包。

在项目目录执行：

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python server.py
```

浏览器打开 http://127.0.0.1:8765/。手动启动时，关闭运行进程后服务也会停止。

| 环境变量 | 默认值 | 用途 |
| --- | --- | --- |
| CRA_HOST | 127.0.0.1 | HTTP 监听地址 |
| CRA_PORT | 8765 | HTTP 监听端口 |

例如 CRA_PORT=8766 .venv/bin/python server.py 可更换端口。云端反向代理部署时保持回环地址监听，不应将无身份验证的应用直接公开给所有访问者。

## 8. Linux 云服务器部署

当前部署约定：

```text
/opt/cra-tool/cra-document-comparator/        项目目录
/opt/cra-tool/cra-document-comparator/.venv/  服务器本地虚拟环境
/opt/cra-tool/update-cra-tool.sh              独立更新脚本
/etc/systemd/system/cra-tool.service          服务配置
```

首次部署准备 Python 3.12、完整项目、系统账户 cra-tool、项目读取权限及可写临时目录。在项目目录创建 .venv 并安装依赖。不要上传 Mac 的 .venv、.vendor、.vendor-json；二进制扩展不能跨平台直接使用，且 .vendor 会优先进入 CycloneDX 的模块搜索路径。

服务配置示例（管理员需事先创建账户并核实路径）：

```ini
[Unit]
Description=CRA Document and CycloneDX Tool
After=network.target

[Service]
Type=simple
User=cra-tool
Group=cra-tool
WorkingDirectory=/opt/cra-tool/cra-document-comparator
Environment=CRA_HOST=127.0.0.1
Environment=CRA_PORT=8765
Environment=PYTHONUNBUFFERED=1
Environment=PYTHONDONTWRITEBYTECODE=1
ExecStart=/opt/cra-tool/cra-document-comparator/.venv/bin/python /opt/cra-tool/cra-document-comparator/server.py
Restart=on-failure
RestartSec=5
PrivateTmp=true
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
```

安装或修改配置后：

```bash
systemctl daemon-reload
systemctl enable --now cra-tool
systemctl status cra-tool --no-pager
```

公网入口需由管理员配置反向代理、HTTPS、身份验证或受限网络访问，以及上传大小、请求超时、速率和并发限制。应用使用 ThreadingHTTPServer，没有内置账户权限、任务队列或资源隔离，不是可直接无保护公开的多租户平台。代理上传限制需考虑表单开销；代理日志及请求缓存策略需独立管理。

## 9. 更新与恢复

### 一键更新

首次将 [update-cra-tool.sh](update-cra-tool.sh) 放到 /opt/cra-tool/update-cra-tool.sh。需要 Bash、unzip、flock、systemctl 等 Linux 工具及现有虚拟环境。

每次完整上传更新包为 /tmp/cra-document-comparator-update.zip，然后以 root 执行：

```bash
bash /opt/cra-tool/update-cra-tool.sh
```

包根目录必须直接含 server.py、static/index.html 等文件，不额外套项目文件夹。不要包含客户报告、环境目录、隐藏文件、缓存或符号链接。仅使用可信代码包，路径检查不等于代码安全审计。

脚本会防重复运行、复制并检查压缩包、检查目标路径、备份整个项目、停止服务、覆盖包内文件、保留包外文件和 .venv、重启并检查运行状态。不是无停机更新，请避开审核中的时段。

脚本不会自动安装新增依赖、删除旧文件、清理备份、自动回滚或验证全部业务。若在停服后失败，服务可能仍停止，请查看日志。备份和临时目录会打印在终端并保留，需自行管理磁盘空间。

更新后强制刷新浏览器并重新上传报告。网址增加 ?v=7.6 只用于刷新入口，不能替代服务器代码更新。

### 检查与回退

```bash
systemctl cat cra-tool
systemctl status cra-tool --no-pager
journalctl -u cra-tool -n 80 --no-pager
grep -n 'review.js' /opt/cra-tool/cra-document-comparator/static/index.html
```

先确认服务实际目录和 Python 路径。回退时停止服务，保留失败版本目录，将终端提示的备份 project 恢复到原项目路径，核实权限后再启动。不要在未核实路径时删除文件，也不要覆盖唯一备份。

## 10. 数据处理与隐私

- 文件上传至当前部署服务器：本地部署是本机，云端部署是云服务器，并非所有解析都在浏览器完成。
- TRF/TDS/Checklist 临时写入 TemporaryDirectory，正常请求结束或捕获异常后清理；进程被强制终止等情况不保证清理完成，不宣称安全擦除。
- BOM 在应用内存处理，应用不主动将 BOM 保存到磁盘；代理、系统层面的缓存不在此保证范围内。
- 不自动向第三方发送报告/BOM，不调用远程 AI API。官方链接、规则下载和安装依赖是独立外网操作。
- 状态和备注只保存在当前页面内存，无数据库、用户账户或跨会话恢复。刷新、关闭或重跑可能丢失记录。
- HTML 导出包含客户文件名、项目号及原文摘录，应按内部敏感资料管理。
- 应用日志记录请求路径和状态；服务器、代理日志、备份及导出文件权限与保留周期由部署方管理。

## 11. 常见问题

| 现象 | 排查方式 |
| --- | --- |
| 云端页面没变 | 确认包解压到实际服务目录，查看 review.js 引用，重启并强制刷新。本地改动不会自动同步云端 |
| 双击 HTML 无法审核 | 启动服务并通过 HTTP 网址访问，不用 file:// |
| sudo 找不到 python3.12 | sudo 与账户 PATH 可能不同，核实 command -v python3.12 并使用绝对路径；已有部署优先使用 .venv/bin/python |
| No module named rpds.rpds | 检查虚拟环境和误带的 Mac .vendor；移开错误平台依赖后在服务器环境重新安装 requirements，不复制本机环境 |
| Linux 无法读取 DOC | 旧 DOC 转换依赖 macOS textutil，先另存为 DOCX |
| Table 1 仍未解析 | 检查标题、字段列、型号和多个候选值；图片表格不能作为文本解析。保留样本扩展规则 |
| 未完整核对 | 某处判定缺失或未识别，不等于冲突，也不应直接算 PASS |
| 型号数量相同仍有差异 | 查看三列对齐表、独有型号和重复项，数量相等不代表集合相同 |
| 超时或 413 | 查看请求总大小、日志和代理大小/超时限制；前端等待上限 2 分钟 |
| BOM 缺少规则 | 首次部署带齐 schemas/，增量包通常不包含规则目录 |
| 下次打开没有备注 | 不提供历史恢复，关闭前导出 HTML 留档 |

## 12. 工程结构与测试

```text
server.py                  HTTP 服务、上传及临时文件处理
report_replace.py          DOCX 定位、最小范围替换、格式保留及黄色标记
document_parser.py         文本提取、报告类型及分析入口
verdict_parser.py          条款和实际判定来源解析
review_engine.py           参数、型号、附表及问题规则
cyclonedx_validator.py      BOM 校验
download_schemas.py        公开 Schema 下载
requirements.txt           Python 依赖
schemas/                   本地规则及许可证
static/index.html          页面结构
static/app.js              上传及判定显示
static/review.js            问题处理、参数、附表、HTML 导出
static/cyclonedx.js         BOM 页面交互
static/report-replace.js    报告替换、字段预览、确认与下载
static/workbench.css       当前样式（引用 styles.css）
update-cra-tool.sh          Linux 更新脚本
test_verdict_parser.py      判定单元测试
test_review_engine.py       参数、型号、附表规则测试
```

在项目目录执行：

```bash
.venv/bin/python -m unittest test_verdict_parser test_review_engine -v
bash -n update-cra-tool.sh
```

单元测试覆盖独立判定来源、PC/PASS 区分、下拉字段、模板说明排除、字段别名、编号附表解析、Module 表头上下文识别、型号集合/重复和后端基准校验等。后端保留部分基准接口与测试，不代表网页仍提供基准功能。

test_browser.cjs 和 test_roborock_browser.cjs 是开发用浏览器验收脚本，含本机 Playwright 和样本路径，不能直接作为云服务器通用测试。使用前调整环境与路径；生产更新无需包含这些脚本，也不要打包客户源文件。

每次更新还应验证：两类报告可处理、Checklist 可选、文件可移除、四处判定来源正确、三列型号与原附表正常、HTML 可导出、CycloneDX 可校验。通过测试只覆盖已验证样本，不保证所有 Word 模板兼容。

### 接口概要（维护用）

| 路径 | 请求 | 返回 |
| --- | --- | --- |
| POST /api/compare | multipart：document_a、document_b，可选 document_c；report_type 为 auto/risk/vulnerability | 文件、类型、统计、条款、参数及 review 问题与附表 |
| POST /api/cyclonedx/validate | 原始 JSON/XML 字节，不是 multipart | 版本、有效性、错误与组件清单 |

成功返回 JSON 和 HTTP 200，应用捕获的异常返回 HTTP 400 和 error；未知 POST 路径返回 404。review_options 是后端保留的 JSON 设置字段，当前网页提交空对象，不代表支持历史审核或完整标准覆盖。
