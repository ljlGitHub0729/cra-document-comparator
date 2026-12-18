# ToolBox

ToolBox 集成五类工具：CRA / RED 报告质量审核、YAML 项目资料生成、报告信息替换、CycloneDX / CSAF 格式校验，以及完整抓包分析工作区。可部署在本机或 Linux 服务器。

本说明更新于 2026-12-09，包含完整抓包工作区与 ToolBox 页面改版。历史 UPDATE 文档是对应版本记录，不代表当前全部功能。报告和 YAML 由服务器处理；抓包分析在浏览器执行，两者的数据处理方式不同。

> 报告质量审核采用规则解析，不使用大模型语义审核，不替代技术审核或认证结论。没有检出问题不等于报告没有问题。

## 1. 功能概览

v9.3 上传角色调整：A=TRF、B=TDS、C=EP，三份必填；D=Checklist 选填（取代旧版 C=Checklist）。接口 `/api/compare` 必须提交 document_a、document_b、document_c，document_d 可省略。EP 使用 DOCX，识别 Evaluation Plan，并提取上下两行布局的 Project no. / Holder of Certificate，以及 Product、Model(s)、Standards 等字段。EP 加入基础参数和完整系列型号比较，不参与 TRF/TDS 条款判定投票；未提供的 EP 字段不猜测填充。下文历史三方/两份描述以此上传规则为准。

### YAML 完整项目资料生成

v9.2 增加中文可视化表单，按客户、日期、项目基础、产品、产品参数、RED 额外参数分组。默认只展示空白字段，不公开示例客户数据。导入 YAML 自动加载表单并保留额外字段；填写表单同步生成合法 YAML，字符串保留引号（包括带前导零的客户代码），样品号每行一个。表单回写会规范化缩进和引号、不保留原注释。直接编辑 YAML 后需点击「从 YAML 更新表单」；任何编辑都会清除旧的检查结果。语法解析与业务检查分开，因此可以先填写未完成的表单，再提交资源检查。

导入 YAML 后，页面会显示完整可编辑内容，也支持直接粘贴。点击「提交修改并检查配置」及后续生成均使用编辑区当前内容，不覆盖本地原文件。编辑会使此前预览和下载链接失效，须重新检查配置；请求期间锁定编辑，避免提交内容与预览不一致。刷新页面会丢失编辑内容。文件需 UTF-8 编码，编辑后仍受 1 MB 限制。

新增独立入口，上传原 automatic_word 的 `WriteParameters` 分组 YAML，检查项目号、标准、签名及图片资源，检查通过后即可生成并下载 ZIP。支持 PSTI、AUS_PSTI、EN303645、RED 的原主生成流程：基础配套文件、标准报告及 RED 风险/范围 Excel，使用原项目图片和按姓名匹配的签名。仅生成模板中已有的图片/签名位置，不额外在每份资料新增签名栏。NIST 在原工程中为空实现，不作为可用标准。

生成资料时，PhotoDocument 支持按正面、背面、左侧、右侧、顶部、底部上传 JPG 或 PNG（每张最多 12 MB、4000 万像素）。只替换本次上传的方向，缺少的方向使用默认照片。生成结束清理临时文件。请在交付前核对默认照片是否符合实物。各标准生成的 Word 中 todo、to do 等待填文字标黄，RED 生成的 Excel 对应单元格也会标黄。

固定资源位于 `automatic_word_engine/files` 和 `automatic_word_engine/config/photo`，不通过静态网页公开。它们包含敏感客户资料及签名，默认排除 Git，部署时须通过受保护的资源包单独迁移，不能仅依赖 git pull。RED 沿用固定 E_Info_V15_42.xlsx、EN303645 沿用固定 ICS2.docx、PSTI 沿用 config.yaml 预设判定；使用者须确认适用于当前项目并获得签名授权。生成不等于本次资料已经签署人审核。页面会展示资源来源，生成时会再次检查配置。

上传 YAML 最大 1 MB，项目号禁止路径字符，拒绝重复字段及别名。任务单并发、子进程最长 180 秒，原引擎在独立临时副本执行；成功后 ZIP 留在响应/浏览器内存，临时目录（含 YAML、生成文档）清理，失败也清理。刷新页面会丢失下载链接。进程被强制终止或主机断电时可能残留临时目录，管理员应配合系统临时目录清理策略。部署到公网前必须配置身份验证和访问控制，禁止未授权访问带签名的生成功能。

生成不包含自动重算页数（原工程停用功能）、邮件发送或原项目的独立手工工具入口；Word 内仍可能包含原模板待办内容，需要人工完善。请先安装新增 requirements.txt 依赖再启动服务。

新增 CSAF：在 CycloneDX 校验区选择「CSAF 2.0 安全公告」，上传 JSON，查看 Schema 校验结果、JSON Pointer 字段路径及修改建议。使用 OASIS 官方仓库 `csaf_2.0/json_schema/csaf_json_schema.json` 和 FIRST CVSS 2.0/3.0/3.1 规则，规则打包在 schemas 中，校验时不联网。不支持的版本明确拒绝，重复 JSON 键拒绝。此功能不是完整 CSAF 合规验证器：未执行全部强制语义、Profile、产品引用和评分一致性测试。云端更新需先安装 requirements.txt 中新增的 rfc3339-validator、rfc3986-validator，否则拒绝校验，不误报通过。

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
| 报告信息替换 | 批量上传多份 DOCX，预览项目号及持证人信息，确认后下载标黄的修改报告 |

### 报告信息替换（新增）

页面上选择「报告信息替换」，上传原始 DOCX，输入新项目号、持证人名称、地址和 Client No.，点击「识别字段并预览」。逐份核对原值、新值和识别处数，勾选范围确认后生成并下载 ZIP，其中包含修改后的 Word 文件。可单独移除上传文件；更换文件或输入内容后必须重新预览。

- 当前支持 RED TRF 18031-1 / 18031-2、TDS-RED_CS，以及 EP 评价计划样例的明确标签结构，不保证任意 Word 模板可用。EP 支持上一行 `Project no.` / `Holder of Certificate`、下一行对应内容的布局，要求两行合并单元格列范围一致，缺少的地址和 Client No. 不插入。只支持 `.docx`，不限制文件份数、文件总大小最多 119 MB（服务端整个请求最多 120 MB）。文件较多时处理可能更慢，超时可分批上传。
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

### 查看 Nginx 与项目日志

以下命令在云服务器终端执行，root 可直接运行；普通账号需要相应权限时加 `sudo`。当前项目的 Nginx 配置文件是 `/etc/nginx/conf.d/cra-tool.conf`，应用服务名是 `cra-tool`。

#### 1. 确认日志实际路径

```bash
cat /etc/nginx/conf.d/cra-tool.conf
sudo nginx -T 2>&1 | grep -nE 'configuration file|server_name|listen|access_log|error_log|log_format'
ls -lh /var/log/nginx/
```

以生效配置里的 `access_log` 和 `error_log` 为准；项目配置未单独设置时，可能继承主配置。下面使用常见路径 `/var/log/nginx/access.log` 和 `/var/log/nginx/error.log`，若配置的是其他文件，请替换路径。若配置为 `access_log off`，则该范围不记录访问日志。

#### 2. 查看访问日志（谁访问了、请求了什么）

```bash
# 最近 100 条请求
tail -n 100 /var/log/nginx/access.log

# 实时观察新请求；按 Ctrl+C 退出查看，不会停止服务
tail -F /var/log/nginx/access.log

# 分页查看；输入 /关键词 搜索，按 q 退出
less /var/log/nginx/access.log

# 查询指定来源 IP（按常见格式：第一列是来源地址）
awk '$1 == "130.226.254.28"' /var/log/nginx/access.log

# 当前日志中访问次数最多的 20 个来源地址
awk '{print $1}' /var/log/nginx/access.log | sort | uniq -c | sort -nr | head -20

# 查询报告审核接口请求
grep -F ' /api/compare ' /var/log/nginx/access.log

# 查找 4xx / 5xx 响应（仅适用于常见 combined 格式，第 9 列为状态码）
awk '$9 ~ /^[45][0-9][0-9]$/' /var/log/nginx/access.log
```

常见访问记录包含来源 IP、时间、请求方法与路径、HTTP 状态码、响应字节数、Referer 和 User-Agent。来源 IP 是连接来源，不是本机目标 IP；使用 CDN 或前置代理时，是否能看到真实来源取决于可信代理配置。User-Agent 中出现 GitHub 链接只是访问者自报的标识，不能证明对方通过 GitHub 私有仓库进入网站。统计次数是请求次数，包含静态资源和扫描请求，不代表独立访客人数。

#### 3. 查看 Nginx 错误与启动情况

```bash
# 最近错误与实时错误
tail -n 100 /var/log/nginx/error.log
tail -F /var/log/nginx/error.log

# Nginx 服务状态与启动日志
systemctl status nginx --no-pager
journalctl -u nginx -n 100 --no-pager
```

页面出现 502 / 504 时，结合 Nginx 错误日志与下面的应用日志排查；出现 413 时检查上传大小限制。`journalctl -u nginx` 不等同于访问日志，访问明细仍以配置的 access log 为准。

#### 4. 查看项目后台日志

```bash
# 最近 100 条后台日志
journalctl -u cra-tool -n 100 --no-pager

# 实时查看；按 Ctrl+C 退出
journalctl -u cra-tool -f

# 今天的日志
journalctl -u cra-tool --since today --no-pager

# 指定时间范围（按服务器时区解释，请替换时间）
journalctl -u cra-tool --since "2026-12-04 09:00:00" --until "2026-12-04 10:00:00" --no-pager

# 服务状态及实际启动配置
systemctl status cra-tool --no-pager
systemctl cat cra-tool
```

排查时先打开实时日志，再在网页重试一次操作，按时间对照请求。部分校验错误直接显示在网页返回信息中，后台日志未必包含完整错误详情。

#### 5. 查看历史日志与磁盘占用

```bash
cat /etc/logrotate.d/nginx
ls -lh /var/log/nginx/
du -sh /var/log/nginx/
df -h /var/log/nginx/

# 查看压缩历史日志中的指定 IP
zgrep -h -F '130.226.254.28 ' /var/log/nginx/*.gz

# 检查轮转配置，不实际轮转文件
sudo logrotate -d /etc/logrotate.d/nginx

# 查看 systemd 日志总体占用（不限于本项目）
journalctl --disk-usage
```

你此前提供的配置为 `daily`、`rotate 10`、`compress`、`notifempty`：当前日志通常持续追加，由 logrotate 定期轮转，最多保留 10 个轮转版本并压缩历史文件；空日志不轮转。它没有指定单个文件的固定大小上限，磁盘占用取决于请求量和轮转是否正常执行，保留 10 个版本也不严格等于 10 个自然日。此规则只匹配 `/var/log/nginx/*log`，自定义到其他位置的日志需要另外配置；systemd 日志由 journald 单独管理。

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
| POST /api/compare | multipart：document_a、document_b、document_c 必填，document_d 选填；report_type 为 auto/risk/vulnerability/red | 文件、类型、统计、条款、参数及 review 问题与附表 |
| POST /api/cyclonedx/validate | 原始 JSON/XML 字节，不是 multipart | 版本、有效性、错误与组件清单 |

成功返回 JSON 和 HTTP 200，应用捕获的异常返回 HTTP 400 和 error；未知 POST 路径返回 404。review_options 是后端保留的 JSON 设置字段，当前网页提交空对象，不代表支持历史审核或完整标准覆盖。

### YAML 生成方式选择

页面支持分别选择报告模式和文件夹范围，修改任一选项后需要重新检查配置。

- **标准模式**：根据 YAML 的 Test_Standard 生成 RED、PSTI、AUS_PSTI 或 EN303645 资料。
- **Tuya 授权**：使用原工程的 Tuya RED TDS 模板替换普通 RED TDS，其余生成资料保持原流程。仅支持 RED，且 Test_Scope_d 为 In scope、Test_Scope_e 为 Out of scope；不匹配会提示错误。
- **全套文件夹**（默认）：使用随项目部署的 automatic_word_engine/files/test_folder_template，保留模板资料与空文件夹，并按类别放入生成资料。此模板已从原 automatic_word/files/test_folder_template 同步，更新原目录后需同步并重新部署。
- **部分文件夹**：ZIP 中仅含一个项目号目录及本次生成的资料，不包含固定目录模板资料。

两种方式均通过页面下载 ZIP，生成临时目录在请求完成或失败时清理。

### RED 报告质量审核

报告类型支持自动识别或手动选择“RED 网络安全”。上传 A：单个分册 TRF、B：对应 TDS、C：EP（必填）、D：Checklist（选填）。根据 TRF 的 EN 18031-1 / -2 / -3 选择 D / E / F 范围，不将其他范围误报为缺失条款；本次真实样例验证覆盖 EN 18031-1 / D。

- 独立提取 TDS 右上角 C / FC / FS、对应 Assessment observation 的 Verdict is、汇总表三列，保留下拉字段判定与原文位置。
- 条款判定页面可展开 C / FC / FS 子项明细。逐项核对后才判为一致，None 不等同 N/A；拼写不明、缺失及重复判定均不能自动认定一致。
- D 范围 AUM-1、AUM-5 的子项归并到相应 TRF 父条款。用于 TRF 对照的汇总值按 FAIL、PENDING、PC、PASS、N/A 顺序推导；该汇总是辅助规则，仍需审核人确认，不能代替技术评估。全为 None 或有缺失时不推定通过。
- TRF、TDS、EP、Checklist 共用基础参数、型号清单、附表和证据检查。型号 Remark / Note 说明不再作为额外型号拆分，但通配型号与具体代表型号仍提示人工核实。
- 当前不核验未上传的独立附件；双方同时缺失的条款仍无法仅靠相互比对检出。其他 RED 模板版式若未完整识别会保留未核对状态，需用更多样例验证。

### 抓包分析（完整 ToolBox 工作区）

首页“抓包分析”打开项目内独立标签页 packetlens/，无 iframe。保留 PacketLens 完整原生分析界面及引擎，替换 ToolBox 页头、配色和首页文案，许可与来源保留在 static/packetlens/ 文件中，页面不显示许可入口。

包括总览、态势研判、数据包协议树与十六进制、协议分层、会话/端点、TCP/UDP 流、图表、拓扑、DNS、HTTP、TLS/证书、凭据、文件提取、主机清单、威胁研判、安全诊断及报告导出。实际解析依赖协议支持、抓包完整性及引擎预算限制，界面保留完整性提示；不再使用此前每类 10000 条的自定义精简结果。

抓包由浏览器处理，可能写入上游的 IndexedDB 本地会话缓存，可通过分析器清理缓存功能删除。手动情报查询链接会打开第三方网站。TLS 解密需要匹配的会话密钥及安全上下文，云部署应使用 HTTPS。GeoLite2 数据库未随包分发，部分归属信息显示未知。不存在实时网卡抓包功能。

本次使用演示数据验证 303 个包的分析及各分类导航、报告导出页面和自定义主题，无页面脚本错误；未声称对所有协议及超大抓包逐项验证。部署时需包含 static/packetlens/ 全目录，保留 MIT LICENSE 与 NOTICE.md。旧 packet-analysis.js 和独立精简 worker 不再被入口引用。

#### 抓包分析使用步骤

1. 点击首页“抓包分析”，打开完整 ToolBox 工作区，也可访问 `/packetlens/`。若浏览器阻止新窗口，可直接访问该地址。
2. 点击选择或拖入 PCAP / PCAPNG 等文件；初次可用“载入演示抓包”熟悉界面。
3. 在左侧查看总览、协议分层、会话、应用层和诊断等分类。数据包支持协议字段树及字节查看，流页面用于追踪会话。过滤表达式请参考分析器中的“帮助”。
4. 如需解密，使用“TLS 密钥”导入匹配的 keylog；有密钥不保证所有协议、算法及不完整抓包均能解密。
5. 进入“报告导出”，选择 Markdown、HTML、JSON、数据包 CSV、过滤结果 PCAP 或指标清单等格式。报告范围与完整性以界面设置为准。文件提取在对应分类中操作。
6. 处理结束后，可通过清理本地缓存删除已保存的会话；关闭标签页不等于删除 IndexedDB 数据。

#### 本次云端更新

本次更新不增加 Python 依赖。完整更新包包含最新代码、README、抓包工作区与许可证，以及 YAML 生成所需模板、图片和签名资源。它不包含用户上传的测试报告、虚拟环境或本机依赖目录。完整包含固定业务资源，应通过现有受控渠道上传。

将更新包完整上传为 `/tmp/cra-document-comparator-update.zip`，以 root 执行：

```bash
bash /opt/cra-tool/update-cra-tool.sh
```

完成后强制刷新首页和已打开的抓包标签页。确认首页显示 ToolBox，抓包分析可打开完整侧栏和演示数据，其他功能页可以切换。若首页正常而抓包页面 404，检查 `/opt/cra-tool/cra-document-comparator/static/packetlens/index.html` 是否已部署，以及 Nginx 是否将该路径转发到现有服务。云端 HTTPS 配置由服务器管理员维护，不因本更新自动启用。

### 首页服务器监控

首页每 10 秒请求 `/api/system-status`，显示 Linux 主机内存（MemTotal − MemAvailable）、CPU 两次采样间使用率、1 分钟负载、核数及系统运行时间。页面和接口不再提供访问来源 IP。

CPU 首次请求等待下次采样；非 Linux 的内存/CPU/运行时间可能不可用。指标为主机级，不是当前 Python 进程或容器配额。接口禁止缓存，页面隐藏时暂停轮询。无需为此功能配置 Nginx 转发头或可信代理。

此前为 IP 展示添加的 CRA_TRUSTED_PROXIES 环境变量已不使用，若已配置可删除；不删除也不影响运行。现有 Nginx 日志配置不受此次修改影响。

### BIN 固件升级包分析（第一版）

新增独立“固件升级包分析”，只选择一个非空 `.bin` 文件（最大 128 MB），不需要其他材料。使用浏览器 Worker 读取及静态分析，不执行固件、不上传到服务器、不保存浏览器数据库。服务器不需要新增依赖。

当前能力：

- 整个原文件 SHA-256（依赖 HTTPS / localhost 安全上下文；不可用时记录失败并继续其余分析）。
- 分窗口 Shannon 熵曲线、可读字节比例、区段位置图；窗口最小 4096 字节，最多约 1024 个窗口。高熵定义为 ≥ 7.5，仅作为压缩/加密候选提示，不能确认 AES 或加密强度。
- gzip、ZIP、XZ、SquashFS 小端、ELF、U-Boot legacy uImage、FIT/FDT 魔数候选定位。仅匹配魔数不代表完整格式验证；除 uImage 外，不确定数据区段终点。
- uImage 64 字节包头解析、包头 CRC32（CRC 字段清零）、按声明长度计算载荷 CRC32，检测截断或校验不匹配。CRC 匹配不等于数字签名通过。
- 解析 DER/PEM CMS/PKCS#7 SignedData，要求存在 SignerInfo 和非空签名值，展示算法 OID、哈希算法、签名偏移与长度。可显示 RSA、RSA-PSS、ECDSA、Ed25519/Ed448 等算法标识；未知 OID 原样保留。不验签，也不确认签名覆盖整个升级包。
- X.509 证书与 SPKI 公钥单独分类，展示证书自身签名算法、公钥算法及曲线；仅有证书、公钥或无签名者的 CMS 不算升级包签名。无法解析的 CMS/PKCS7/PGP 文本标记只算疑似。私钥标记只记录位置与类型，不输出私钥内容。
- DER 签名偏移为原文件偏移；PEM 的签名偏移为解码后的坐标，同时列出 PEM 在原文件中的位置。识别结果包含在 JSON 和图文下载中。
- 图文 HTML 报告、含步骤日志及熵数据的 JSON 下载。部分步骤失败继续分析；取消分析保留已经传回页面的结果，可下载。浏览器崩溃或关闭后不保证保留结果。

当前未实现升级包解包、BER 不定长编码、原始无封装签名、PGP 二进制解析或私有厂商格式。ASN.1 对象最大 16 MB，PEM 最大 1 MB，最多 200 条结果、20000 次候选解析；达到上限会记录限制。数字签名有效性验证不在此功能范围内。后续需真实格式样例及公开格式规则扩展，未知格式明确标为未知，不假定没有保护机制。

已用构造的正常 uImage、篡改载荷验证 CRC 匹配/不匹配；浏览器验证 HTML 下载、取消后结果保留与移除文件。尚未用真实客户升级包验证。

服务器监控显示已缩小到顶部 ToolBox 后面，保留内存、CPU、运行时间三项；负载等细节悬停查看，每 10 秒刷新。

签名识别测试：`node tests/firmware-signatures.cjs`，需要本机 OpenSSL。覆盖 RSA、RSA-PSS、ECDSA、DER/PEM、嵌入偏移，以及证书、公钥、空签名容器不误报等场景。结构依据 [RFC 5652](https://www.rfc-editor.org/rfc/rfc5652.html) 和 [RFC 5280](https://www.rfc-editor.org/rfc/rfc5280.html)。

#### ESP 与 Realtek 升级包扩展

- ESP 扩展镜像：按段表定位 XOR 校验和与附加 SHA-256，显示存储值、计算值和覆盖范围。镜像尾部额外数据单独标出，不纳入镜像摘要。摘要字段截断、数据修改、浏览器不支持摘要计算分别报告。
- Realtek 单镜像 OTA1：解析包头长度、载荷偏移、声明长度及 32 位字节累加校验，检测短包和附加数据。
- Ameba Manifest v1：支持 `COMPRESS` / `81958711` 标记，按算法编号识别 Ed25519、ECDSA 公钥与原始签名字段（不验签），不再仅依赖 PEM/CMS。只有算法编号、空白签名区不计为已识别签名。
- 压缩 Manifest：解析 SHA-256/384/512 并按声明载荷范围比较；HMAC 仅识别。非压缩子镜像、Manifest v2、多镜像 OTA 及其他私有格式尚未全面解析；未知情况保留识别限制。
- Manifest 的载荷摘要算法和数字签名算法独立展示，Ed25519 不会被错误标为“SHA-256 签名算法”。压缩载荷的高熵也不会直接判定加密。

格式依据：[ESP 镜像格式](https://docs.espressif.com/projects/esptool/en/latest/esp32/advanced-topics/firmware-image-format.html)、[Realtek OTA](https://ameba-iot-docs.readthedocs.io/en/latest/application_note/ota/src/ota.html)、[Realtek Manifest 定义](https://github.com/Ameba-AIoT/ameba-rtos/blob/master/component/soc/amebadplus/fwlib/include/ameba_secure_boot.h)。

回归测试：`node tests/firmware-esp.cjs`、`node tests/firmware-realtek.cjs`；可追加本地对应样本路径验证。本仓库不包含用户的 BIN 测试文件。

### 管理员登录

仅一个 `admin` 账号，无注册、无数据库。密码以带随机盐的 PBKDF2-SHA256 摘要保存在服务端 `auth_local.py`（不提交 Git），前端不包含密码。登录后使用随机会话 Cookie（HttpOnly、SameSite=Strict），24 小时后过期；退出或服务重启后需重新登录。每分钟最多接受 10 次登录尝试。

所有工具页面、静态脚本、抓包分析独立页面及 API 都经过服务端登录检查。只有 `/login.html` 和登录入口允许匿名访问。无需新增 Python 依赖。已加载到浏览器的离线工具代码无法通过退出登录远程收回；后续页面请求和服务端接口会被阻止。

**云端 Nginx 必须将全部路径交给 Python 服务，不能用 `root` / `alias` / `try_files` 或静态资源正则 location 绕开登录检查。** 在现有站点 server 配置中使用以下代理，并删除冲突的静态文件直出 location：

```nginx
location / {
    proxy_pass http://127.0.0.1:8765;
    proxy_set_header Host $http_host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 300s;
    client_max_body_size 120m;
}
```

修改 `/etc/nginx/conf.d/cra-tool.conf` 后执行 `nginx -t`，通过后执行 `systemctl reload nginx`。登录密码应通过 HTTPS 传输；HTTPS 部署时在 systemd 服务环境添加 `Environment=CRA_COOKIE_SECURE=1`，然后执行 `systemctl daemon-reload` 和 `systemctl restart cra-tool`。HTTP 本地调试不要开启此选项，否则浏览器不会回传 Cookie。

登录回归测试：`python3.12 -m unittest test_auth -q`。覆盖匿名 GET/HEAD/API、编码路径、错误密码、正确登录、抓包独立页、跨来源退出请求以及退出后会话失效。

登录兼容性：若云端 Python 缺少 `hashlib.pbkdf2_hmac`，自动使用相同参数的 PBKDF2-HMAC-SHA256 兼容实现，不需要新增依赖或重置密码。密码校验异常返回 JSON 错误；登录页也能显示网关错误状态。

### 标准适用性判定（第一版）

左侧“标准适用性”选择 IEC 60335-1 Annex U 或 MR / EN 50742:2026，填写产品、版本、评价边界及条件，实时显示范围结论、理由、判断路径和下一步。规则来自用户提供的两份 Applicability Excel，保留原表条款说明、产品示例和单元格定位；来源文件名及 SHA-256 记录在 `static/applicability-data.json`。

Annex U 保留 Q1–Q6 短路分支：已命中结论后后续题目无需回答，未知输入返回待确认。MR 产品范围与 50742 技术范围分别显示；安全相关硬件或软件任一为“是”即进入相关判断，两者都为“否”才判未识别；安装日期严格早于正式发布日期才触发时间排除，同日不排除。正式发布日期由用户确认，不预填草案月份。原表依据 IEC FDIS 2020 与 prEN 50742:2025 征求意见稿，页面按要求更新显示名称，规则尚未与 2026 版逐条核对，不作现行正式标准或协调状态认定。

输入仅在页面内存，不上传、不持久化；切换标准保留各自回答，修改前面条件立即重新判断。通过现有登录保护访问。测试：`node tests/applicability.cjs`。

从 GitHub 全新部署时，在项目根目录运行以下命令设置管理员密码。已有部署请保留原 auth_local.py。旧版仅有 auth.py 的部署应在更新前将其中 SALT 和 PASSWORD_HASH 两行迁移到 auth_local.py，并确保服务用户可读。缺少配置时无法登录。

```bash
.venv/bin/python - <<'PY'
import getpass, secrets
from auth import password_digest
salt = secrets.token_bytes(16)
password = getpass.getpass("管理员密码: ")
if not password:
    raise SystemExit("密码不能为空")
with open("auth_local.py", "x") as f:
    f.write(f"SALT = {salt.hex()!r}\nPASSWORD_HASH = {password_digest(password.encode(), salt).hex()!r}\n")
PY
```
