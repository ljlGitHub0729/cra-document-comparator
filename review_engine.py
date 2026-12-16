"""Traceable rule-based review. Findings are review prompts, not compliance verdicts."""
import hashlib
import json
import re
import zipfile
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree as ET

from verdict_parser import W, ID, ID_START, paragraph_text

RULES_VERSION = 'review-1.0'
CATEGORIES = {'parameters': '基础参数', 'rationale': '判定与理由', 'coverage': '条款覆盖',
              'consistency': '复制残留与矛盾', 'evidence': '证据与引用', 'verdict': '判定一致性'}


def tidy(s):
    return re.sub(r'\s+', ' ', str(s)).strip(' \t:：')


def key(s):
    return re.sub(r'[^a-z0-9\u4e00-\u9fff]', '', tidy(s).casefold())


ALIASES = {
    'project_no': ('项目号', ['Report No.', 'Order No/Item No.', 'Project number', 'Project no.']),
    'client': ('客户 / 持证人', ['Client', 'Holder of Certificate', 'Applier (full name & add.)/ Customer No.']),
    'manufacturer': ('制造商', ['Manufacturer', 'Manufacturer (full name & add.)/ Customer No.']),
    'product': ('产品名称', ['Type of test object', 'ToE', 'Product', 'Name of product in PS-AUF ( E. & G.)']),
    'model': ('型号范围 / 代表型号', ['Model and/ or type reference', 'Model No.', 'Model(s)', 'Type of product']),
    'standard': ('标准及版本', ['Standard', 'Standards', 'Proper standards/ Correct parameters of the product']),
    'firmware': ('固件版本', ['Device firmware version', 'Firmware Version']),
    'pcb': ('PCB 版本', ['PCB', 'Hardware PCB Version']),
    'soc': ('SoC / MCU', ['SoC/MCU']),
    'module': ('通信模块', ['Communication Module']),
    'communication': ('通信接口', ['Communication interface']),
    'local_interface': ('本地接口', ['Local interfaces', 'Local Interface']),
    'user_interface': ('用户界面', ['Human user interfaces', 'User Interface']),
    'protocol': ('网络协议', ['Network Protocols', 'Supported protocol']),
    'os': ('操作系统', ['OS']), 'cloud': ('云平台', ['Cloud', 'Support cloud service']),
    'trademark': ('商标', ['Trademark']),
    'project_handler': ('项目负责人', ['Project handler']),
    'issue_date': ('报告签发日期', ['Date of issue']),
    'order_date': ('委托日期', ['Date of order', 'Order date']),
    'start_date': ('申请测试日期', ['Application for test date']),
    'target_date': ('预计完成日期', ['Target date finish']),
    'test_period': ('测试期间', ['Date(s) of performance of test']),
}
ALIAS_KEYS = {key(a): field for field, (_, aliases) in ALIASES.items() for a in aliases}


def match_field(label):
    """Match short labels, never arbitrary observation sentences or value strings."""
    text=tidy(label).casefold().strip(' .:：')
    exact=ALIAS_KEYS.get(key(text))
    if exact:return exact
    if len(text)>85:return None
    tokens=re.sub(r'[^a-z0-9\u4e00-\u9fff]+',' ',text).split()
    words=set(tokens)
    if 'not' in words:return None
    allowed={
        'pcb':({'pcb'}, {'mainboard','main','board','hardware','pcb','version','ver','revision','rev','no','number','id'}),
        'firmware':({'firmware'}, {'device','product','mainboard','firmware','software','version','ver','revision','rev','no','number'}),
        'model':({'model','models'}, {'model','models','name','names','no','number','numbers','type','reference','and','or','product'}),
        'soc':({'soc','mcu'}, {'soc','mcu','main','processor','type','model','no','number'}),
        'module':({'module'}, {'communication','wireless','network','module','type','model','no','number'}),
        'protocol':({'protocol','protocols'}, {'network','supported','support','communication','protocol','protocols'}),
        'local_interface':({'local'}, {'local','interface','interfaces','supported'}),
        'user_interface':({'user'}, {'human','user','interface','interfaces'}),
        'communication':({'communication'}, {'communication','network','interface','interfaces'}),
        'os':({'os','operating'}, {'os','operating','system','version','name'}),
        'cloud':({'cloud'}, {'cloud','platform','service','services','supported','support','name'}),
    }
    if key(text) in {'主板pcb编号','主板pcb版本','pcb编号','pcb版本'}:return 'pcb'
    if key(text) in {'固件版本','设备固件版本'}:return 'firmware'
    for field,(required,vocabulary) in allowed.items():
        if words & required and words <= vocabulary:return field
    return None


def model_header(rows):
    for index,row in enumerate(rows[:5]):
        fields=[match_field(c['text']) for c in row]
        # Some report templates label the product-model column "Module".
        # Only reinterpret it when a separate communication-module column exists.
        if 'model' not in fields and any(key(c['text'])=='communicationmodule' for c in row):
            for i,cell in enumerate(row):
                if key(cell['text'])=='module':fields[i]='model'
        if 'model' in fields and any(f in fields for f in ('firmware','pcb','soc','module')):
            return index,fields
    return None


def resolve_reference(doc,field,fact,representative=''):
    ref=re.search(r'(?:refer\s+to|see)\s+(?:the\s+)?(?:appended\s+)?table\s*(\d+)\b',fact.get('text',''),re.I)
    if not ref:return fact
    number=ref.group(1);tables=doc.get('numberedTables',{}).get(number,[])
    values=[]
    for rows in tables:
        header=model_header(rows)
        if header:
            index,fields=header
            for row in rows[index+1:]:
                mapping={f:row[i] for i,f in enumerate(fields) if f and i<len(row)}
                model=mapping.get('model',{}).get('text','')
                if representative and key(representative) not in {key(m) for m in model_names(model)}:continue
                if field in mapping and mapping[field]['text'].strip():values.append(mapping[field])
        else:
            for row in rows:
                for i,cell in enumerate(row[:-1]):
                    if match_field(cell['text'])==field and row[i+1]['text'].strip():values.append(row[i+1])
    unique={key(v['text']) for v in values}
    if len(unique)==1 and not re.search(r'refer\s+to|see\s+table',values[0]['text'],re.I):
        return {'text':values[0]['text'],'location':'; '.join(dict.fromkeys(v['location'] for v in values)),
                'note':f"原值：{fact['text']}；已从本文件 Table {number} 解析"+(f'，型号 {representative}' if representative else '，对应字段值唯一一致')}
    reason='未定位到带此编号的附表' if not tables else '未找到对应型号/字段' if not values else '存在多个不同值，无法唯一确定'
    return {**fact,'note':f'Table {number}：{reason}，需人工确认'}


def paragraph_lines(node):
    return [paragraph_text(p)[0].strip() for p in node.iter(W+'p')]


def load_document(path, name, role):
    doc = {'name': name, 'role': role, 'paragraphs': [], 'tables': [], 'models': {}, 'facts': {},
           'modelTables': [], 'numberedTables': {}, 'observations': {}, 'bodyCounts': Counter(), 'brokenImages': [], 'images': 0}
    if path.suffix.lower() == '.docx':
        with zipfile.ZipFile(path) as archive:
            root = ET.fromstring(archive.read('word/document.xml'))
            files = set(archive.namelist())
            rels = {}
            if 'word/_rels/document.xml.rels' in files:
                relroot = ET.fromstring(archive.read('word/_rels/document.xml.rels'))
                import posixpath
                rels = {r.get('Id'): (r.get('TargetMode'), posixpath.normpath('word/'+r.get('Target',''))) for r in relroot}
            table_nodes=list(root.iter(W+'tbl'))
            for ti, table in enumerate(table_nodes, 1):
                rows = []
                for ri, row in enumerate(table.findall(W+'tr'), 1):
                    cells = []
                    for ci, cell in enumerate(row.findall(W+'tc'), 1):
                        loc = f'表 {ti} / 行 {ri} / 列 {ci}'
                        lines = paragraph_lines(cell)
                        images = list(cell.iter('{http://schemas.openxmlformats.org/drawingml/2006/main}blip'))
                        images += list(cell.iter('{urn:schemas-microsoft-com:vml}imagedata'))
                        for im in images:
                            rid = im.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed') or im.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id')
                            relation = rels.get(rid)
                            if rid and (not relation or (relation[0] != 'External' and relation[1] not in files)):
                                doc['brokenImages'].append({'location':loc, 'text':'图片关系或图片文件缺失：'+rid})
                        span = cell.find(W+'tcPr/'+W+'gridSpan')
                        merge = cell.find(W+'tcPr/'+W+'vMerge')
                        cells.append({'text':'\n'.join(lines).strip(), 'location':loc, 'images':len(images),
                                      'colspan':max(1,int(span.get(W+'val','1'))) if span is not None else 1,
                                      'continuation':merge is not None and merge.get(W+'val')!='restart', 'rowspan':1})
                    rows.append(cells)
                # Keep merged cell geometry for the original appendix display.
                active = {}
                for row in rows:
                    column = 0
                    for cell in row:
                        if cell['continuation'] and column in active:
                            active[column]['rowspan'] += 1
                        else:
                            active[column] = cell
                        column += cell['colspan']
                doc['tables'].append(rows)
            # Bind printed Table numbers, not the XML table's ordinal position.
            lookup={id(node):rows for node,rows in zip(table_nodes,doc['tables'])}
            caption_re=re.compile(r'^\s*(?:Table\s*|表\s*)(\d+)(?!\d)',re.I)
            def bind(parent):
                pending=None
                for child in parent:
                    if child.tag==W+'p':
                        text=paragraph_text(child)[0].strip();match=caption_re.match(text)
                        if match:pending=match.group(1)
                        elif text:pending=None
                    elif child.tag==W+'tbl':
                        rows=lookup[id(child)];number=pending;pending=None
                        for row in rows[:3]:
                            if row:
                                match=caption_re.match(row[0]['text'])
                                if match:number=match.group(1);break
                        if number:doc['numberedTables'].setdefault(number,[]).append(rows)
                        for cell in child.iter(W+'tc'):bind(cell)
                    else:bind(child)
            bind(root)
            for pi,p in enumerate(root.iter(W+'p'),1):
                value=paragraph_text(p)[0].strip()
                if value: doc['paragraphs'].append({'text':value,'location':f'正文段落 {pi}'})
            # Include headers/footers for copy-paste residue checks, not field matching.
            for part in sorted(files):
                if re.fullmatch(r'word/(header|footer)\d+\.xml',part):
                    for pi,p in enumerate(ET.fromstring(archive.read(part)).iter(W+'p'),1):
                        value=paragraph_text(p)[0].strip()
                        if value:doc['paragraphs'].append({'text':value,'location':f'{Path(part).stem} / 段落 {pi}'})
        for rows in doc['tables']:
            if not rows or not rows[0]:continue
            match=ID_START.match(rows[0][0]['text'])
            if role=='TDS' and match:
                cid=match.group(1).upper();doc['bodyCounts'][cid]+=1
                candidates=[]
                for row in rows[1:]:
                    for cell in row:
                        if re.search(r'Assessment observation|Remark\s*\(additional',cell['text'],re.I):
                            body=re.split(r'(?:The\s+)?Verdict\s+is\b',cell['text'],flags=re.I)[0]
                            body=re.sub(r'^(Assessment observation\s*:?|Remark\s*\(additional.*?\)\s*:?)','',body,flags=re.I).strip()
                            candidates.append({**cell,'text':body})
                doc['observations'].setdefault(cid,[]).extend(candidates)
            header_info=model_header(rows)
            if header_info:
                header_index,header=header_info
                doc['modelTables'].append({'location':rows[0][0]['location'].split(' / ')[0], 'rows':rows})
                for row in rows[header_index+1:]:
                    mapping={header[i]:c for i,c in enumerate(row) if i<len(header)}
                    model=mapping.get('model',{}).get('text','').strip()
                    if not model:continue
                    doc['models'].setdefault(model,[]).append({field:mapping[field] for field in ('firmware','pcb','soc','module') if field in mapping})
        # Display numbered appendices even when their layout is not a model matrix.
        for number,tables in doc['numberedTables'].items():
            for rows in tables:
                existing=next((t for t in doc['modelTables'] if t['rows'] is rows),None)
                location=f"Table {number} · "+(rows[0][0]['location'].split(' / ')[0] if rows and rows[0] else '')
                if existing:existing['location']=location
                else:doc['modelTables'].append({'location':location,'rows':rows})
        # Recognize equivalent short field labels; keep their original locations.
        for rows in doc['tables']:
            if model_header(rows):continue
            for row_index,row in enumerate(rows):
                # EP places two labels above their values, not to their left.
                kinds=[match_field(c['text']) for c in row]
                if len(kinds)==2 and set(kinds)=={'project_no','client'}:
                    if row_index+1<len(rows):
                        values=rows[row_index+1]
                        if len(values)==2 and [c['colspan'] for c in row]==[c['colspan'] for c in values] and not any(c['continuation'] for c in values):
                            for field,cell in zip(kinds,values):add_fact(doc,field,cell)
                    continue
                for ci,cell in enumerate(row):
                    field=match_field(cell['text'].lstrip('-• '))
                    if field and ci+1<len(row):add_fact(doc,field,row[ci+1])
                    if ':' in cell['text'] or '：' in cell['text']:
                        label, value=re.split('[:：]',cell['text'],maxsplit=1)
                        field=match_field(label.lstrip('-• '))
                        if field and value.strip():add_fact(doc,field,{**cell,'text':value.strip().split('\n')[0]})
    else:
        from document_parser import extract_text
        for i,line in enumerate(extract_text(path).splitlines(),1):
            if line.strip():doc['paragraphs'].append({'text':line.strip(),'location':f'文本行 {i}'})
    # Split label/value paragraphs (including multi-line Supported / protocol).
    paragraphs=doc['paragraphs']
    for i,p in enumerate(paragraphs[:300]):
        text=p['text'].lstrip('-• ')
        field=match_field(text)
        skip=1
        if key(text)=='supported' and i+1<len(paragraphs) and key(paragraphs[i+1]['text'])=='protocol':
            field='protocol';skip=2
        if field and field not in doc['facts'] and i+skip<len(paragraphs):
            val=paragraphs[i+skip]
            if not match_field(val['text']) and key(val['text']) not in {'mcusoc','model','firmware','no'}:add_fact(doc,field,val)
        if ':' in text or '：' in text:
            label,value=re.split('[:：]',text,maxsplit=1)
            field=match_field(label)
            if field and field not in doc['facts'] and value.strip():add_fact(doc,field,{**p,'text':value.strip()})
    # Legacy DOC model table text fallback, limited to numbered model rows.
    if path.suffix.lower()=='.doc':
        lines=[p['text'] for p in paragraphs]
        for i,line in enumerate(lines):
            if not re.fullmatch(r'\d+',line) or i+5>=len(lines):continue
            block=[]
            for following in lines[i+1:i+14]:
                if following.isdigit():break
                block.append(following)
            if len(block)>=5 and re.search(r'\bV\d', ' '.join(block)):
                firmware=next((v for v in block if re.match(r'^V\d',v)),None)
                if firmware:doc['models'][block[0]]=[{'firmware':{'text':firmware,'location':paragraphs[i]['location']},'pcb':{'text':block[-1],'location':paragraphs[i]['location']}}]
    if 'standard' in doc['facts']:
        f=doc['facts']['standard']
        if 'based on' in f['text'].lower():
            candidates=re.findall(r'(?:pr\s*EN\s*40000[^\n,]*|PPP\s*\d+[A-Z]?\s*:\s*\d{4})',f['text'],re.I)
            if candidates:f['text']=', '.join(dict.fromkeys(candidates))
    for field in ['client','manufacturer']:
        f=doc['facts'].get(field)
        if f and 'same as above' in f['text'].lower() and field=='manufacturer' and doc['facts'].get('client'):
            f['raw']=f['text'];f['text']=doc['facts']['client']['text'];f['note']='按 Same as above 引用客户名称'
    return doc


def add_fact(doc,field,entry):
    text=entry['text'].strip()
    if text and not match_field(text) and field not in doc['facts']:
        doc['facts'][field]={'text':text,'location':entry['location']}


def model_items(text):
    # An explanatory Remark is not a comma-separated list of additional models.
    text=re.split(r'\(?\s*(?:Remark|Note)\s*[:：]',text,maxsplit=1,flags=re.I)[0]
    return [tidy(x) for x in re.split(r'[,，;；\n]',text) if tidy(x)]

def model_names(text):
    return set(model_items(text))


def compare_model_lists(docs):
    lists=[]
    for doc in docs:
        fact=doc['facts'].get('model',{})
        items=model_items(fact.get('text',''))
        # Preserve punctuation within model names; ignore only case and spacing.
        normalized=lambda v: re.sub(r'\s+','',v).casefold()
        counts=Counter(normalized(x) for x in items)
        names={normalized(x):x for x in items}
        lists.append({'document':doc['role'],'filename':doc['name'],'location':fact.get('location',''),
                      'items':items,'count':len(items),'uniqueCount':len(counts),
                      'duplicates':[{'model':names[k],'count':v} for k,v in counts.items() if v>1],
                      '_names':names})
    pairs=[]
    for i,left in enumerate(lists):
        for j in range(i+1,len(lists)):
            right=lists[j];a=left['_names'];b=right['_names']
            only_left=[a[k] for k in a if k not in b];only_right=[b[k] for k in b if k not in a]
            present=bool(a) and bool(b)
            same=present and not only_left and not only_right and left['count']==right['count'] and not left['duplicates'] and not right['duplicates']
            pairs.append({'left':i,'right':j,'same':same,'status':'same' if same else 'different' if present else 'missing',
                          'common':[a[k] for k in a if k in b],'onlyLeft':only_left,'onlyRight':only_right,
                          'representativeIncluded':present and min(len(a),len(b))==1 and len(a)!=len(b) and (set(a)<=set(b) or set(b)<=set(a))})
    for entry in lists:entry.pop('_names')
    return {'lists':lists,'pairs':pairs}


def evidence(doc,entry):
    return {'document':doc['role'],'filename':doc['name'],'location':entry.get('location','未定位'),
            'text':entry.get('text','')[:6000]}


def validate_baseline(value,report_type):
    if value is None:return None
    if not isinstance(value,dict) or value.get('reportType')!=report_type:raise ValueError('条款基准类型须与报告一致')
    if not isinstance(value.get('name'),str) or not value['name'].strip():raise ValueError('请填写条款基准名称')
    clauses=value.get('clauses')
    if not isinstance(clauses,list) or not 1<=len(clauses)<=1000:raise ValueError('基准需包含 1–1000 条条款')
    seen=set()
    for c in clauses:
        if not isinstance(c,dict) or not isinstance(c.get('id'),str) or not re.fullmatch(ID,c['id']):raise ValueError('基准条款编号格式无效')
        if c['id'] in seen:raise ValueError('基准包含重复条款：'+c['id'])
        seen.add(c['id'])
        if c.get('kind','required') not in {'required','recommended','excluded'}:raise ValueError('基准类型只支持 required/recommended/excluded')
    return {'name':value['name'][:200],'reportType':report_type,'standard':str(value.get('standard',''))[:200],
            'clauses':[{'id':c['id'],'kind':c.get('kind','required')} for c in clauses]}


def review_documents(files,result,options=None):
    options=options or {}
    if not isinstance(options,dict):raise ValueError('审核设置必须为对象')
    baseline=validate_baseline(options.get('baseline'),result['reportType'])
    docs=[load_document(p,n,['TRF','TDS','EP','Checklist'][i]) for i,(p,n) in enumerate(files)]
    findings=[]
    def issue(rule,category,title,detail,refs=(),clause='',severity='medium',identity='',suggestion='核对原始记录并确认是否需要修改。',certainty='review'):
        identity=identity or clause or title
        issue_id=hashlib.sha256(f'{rule}|{identity}'.encode()).hexdigest()[:16]
        refs=list(refs)
        fingerprint=hashlib.sha256(json.dumps([detail,refs],ensure_ascii=False,sort_keys=True).encode()).hexdigest()
        findings.append({'id':issue_id,'fingerprint':fingerprint,'rule':rule,'category':category,'title':title,'detail':detail,
                         'clause':clause,'severity':severity,'certainty':certainty,'evidence':refs,'suggestion':suggestion})
    rows=[]
    representative=docs[1]['facts'].get('model',{}).get('text','').strip()
    for field,(label,_) in ALIASES.items():
        entries=[]
        for doc in docs:
            f=dict(doc['facts'].get(field,{}))
            own_model=doc['facts'].get('model',{}).get('text','')
            selected=representative if len(model_names(representative))==1 else own_model if len(model_names(own_model))==1 else ''
            f=resolve_reference(doc,field,f,selected)
            entries.append(f)
        values=[f.get('text','') for f in entries]
        if not any(values):continue
        status='same';note='忽略大小写、空白等书写差异'
        present=[v for v in values if v]
        if len(present)<len(docs):status='missing';note='部分文件未提供或未识别该字段'
        comparable=[re.sub(r'\s*<\d+>','',v) if field in {'client','manufacturer'} else re.sub(r'^[vV](?=\d)','',v.strip()) if field=='firmware' else v for v in present]
        if field=='firmware':note='忽略大小写、空白及数字版本号前的 V 前缀；原值仍保留'
        if len({key(v) for v in comparable})>1:
            status='different';note='字段值不同，需人工确认是否为合理差异'
            if field=='model':
                scopes=[{key(x) for x in model_names(v)} for v in values]
                if representative and len(model_names(representative))==1 and scopes[1] and all(scopes[1]<=s for s in scopes if s):
                    status='compatible';note='TDS 代表型号包含于其他文件型号范围；系列列表仍另行核对'
            elif field=='standard':status='review';note='标准/测试程序编号或版本不同，不自动认定等效'
        if any(re.search(r'(?:refer\s+to|see)\s+(?:the\s+)?table',v,re.I) for v in values):
            status='unresolved';note='；'.join(f.get('note','存在未解析的附表引用') for f in entries if re.search(r'(?:refer\s+to|see)\s+(?:the\s+)?table',f.get('text',''),re.I))
        if field in {'issue_date','order_date','start_date','target_date','test_period'}:
            note='只核对相同日期含义，不比较签发日期与测试日期'
        rows.append({'key':field,'label':label,'values':values,'consistent':status in {'same','compatible'},'status':status,'note':note,
                     'sources':[({**evidence(d,f),'note':f.get('note','')} if f else None) for d,f in zip(docs,entries)]})
        if status in {'different','review','unresolved'}:
            issue('parameter.'+field,'parameters',label+'需核对',note,[evidence(d,f) for d,f in zip(docs,entries) if f],identity=field,
                  severity='high' if field in {'project_no','firmware','pcb'} else 'medium')
        elif status=='missing' and field in {'project_no','client','product','model','standard'}:
            issue('parameter.missing','parameters',label+'信息不完整',note,[evidence(d,f) for d,f in zip(docs,entries) if f],identity=field)
    model_rows=[]
    for model in sorted({m for d in docs for m in d['models']}):
        for field,label in [('firmware','固件'),('pcb','PCB'),('soc','SoC/MCU'),('module','通信模块')]:
            entries=[next((v[0].get(field,{}) for m,v in d['models'].items() if key(m)==key(model)),{}) for d in docs]
            present=[x['text'] for x in entries if x.get('text')]
            if not present:continue
            different=len({key(x) for x in present})>1
            model_rows.append({'model':model,'field':label,'values':[x.get('text','') for x in entries],'status':'different' if different else 'same' if len(present)==len(docs) else 'partial',
                               'sources':[evidence(d,x) if x else None for d,x in zip(docs,entries)]})
            if different:issue('model.'+field,'parameters',f'{model} 的{label}不同','相同型号的附表数据不一致。',[evidence(d,x) for d,x in zip(docs,entries) if x],identity=model+field,severity='high')
    model_comparison=compare_model_lists(docs)
    for pair in model_comparison['pairs']:
        i,j=pair['left'],pair['right'];left,right=model_comparison['lists'][i],model_comparison['lists'][j]
        if not pair['same']:
            detail=f"{left['document']}：{left['count']} 项（去重 {left['uniqueCount']}）；{right['document']}：{right['count']} 项（去重 {right['uniqueCount']}）。"
            detail+=f"\n仅 {left['document']} 有："+(', '.join(pair['onlyLeft']) or '无')
            detail+=f"\n仅 {right['document']} 有："+(', '.join(pair['onlyRight']) or '无')
            for side in (left,right):
                if side['duplicates']:detail+=f"\n{side['document']} 重复项："+', '.join(f"{d['model']} × {d['count']}" for d in side['duplicates'])
            if pair['representativeIncluded']:detail+='\n单个型号包含于另一方系列中，但完整列表并不相同；请确认是否为代表型号范围。'
            if pair['status']=='missing':detail+='\n一方未提取到型号，无法完整比较。'
            issue('model.scope','parameters',f"{left['document']} 与 {right['document']} 型号清单需核对",detail,
                  [evidence(docs[k],docs[k]['facts']['model']) for k in (i,j) if 'model' in docs[k]['facts']],identity=f'{i}:{j}',severity='low' if pair['representativeIncluded'] else 'medium')
    # Verdict findings are separate from absence of whole-template header cells.
    tds=docs[1]
    if result['reportType']=='red':
        for row in result['clauses']:
            if row['right']:tds['observations'][row['id']]=row['right'].get('observations',[])
    absent_headers=[r['id'] for r in result['clauses'] if r['right'] and not r['right']['sources']['header']['present']]
    if absent_headers:
        issue('verdict.header-template','verdict','TDS 部分条款无右上角判定位置',f'{len(absent_headers)} 个条款未找到该位置；可能是模板结构差异，不能判为三处完整一致。',
              [{'document':'TDS','filename':tds['name'],'location':'正文条款标题行','text':', '.join(absent_headers)}],severity='low')
    for row in result['clauses']:
        cid=row['id'];b=row['right'];a=row['left']
        refs=[]
        for doc,item in [(docs[0],a),(tds,b)]:
            if item:
                for name,source in item['sources'].items():
                    refs.extend(evidence(doc,{'text':name+' = '+e['raw']+' ('+e['method']+')','location':e['location']}) for e in source['evidence'])
        if row['status'] in {'internal_conflict','verdict_diff','missing_left','missing_right'}:
            issue('verdict.'+row['status'],'verdict',cid+' 判定冲突或条款缺失','请核对 TRF 与 TDS 三处实际判定。',refs,cid,'high',certainty='fact')
        if b:
            for assessment in b.get('assessments',[]):
                for source,s in assessment['sources'].items():
                    if s.get('labelAlias'):
                        issue('red.label-alias.'+assessment['id'],'verdict',cid+' 右上角标签需核对','原文 CC 已按 CCK-2 模板中的 FC 位置提取并比对；建议核对并统一标签为 FC。',refs,cid,severity='low')
                    if len(s['values'])!=1 or len(s['evidence'])!=1:
                        issue('red.incomplete.'+assessment['id']+'.'+assessment['dimension']+'.'+source,'verdict',cid+' 评估项未完整核对',assessment['id']+' / '+assessment['dimension']+' / '+source+' 判定缺失、重复或无法唯一识别。',refs,cid)
            for source,s in b['sources'].items():
                if s['present'] and not s['values']:
                    issue('verdict.empty.'+source,'verdict',cid+' 判定未填写或未识别',source+' 位置存在但无有效判定。',refs,cid)
                if source=='table' and len(s['evidence'])>1 and result['reportType']!='red':
                    issue('coverage.duplicate-table','coverage',cid+' 汇总表重复','同一条款在 TDS 汇总表出现多次。',refs,cid,certainty='fact')
            obs=tds['observations'].get(cid,[])
            body='\n'.join(x['text'] for x in obs)
            cleaned=re.sub(r'TÜV SÜD\s*:|^\s*(None|N/A)\s*[;.]?\s*$','',body,flags=re.M|re.I).strip()
            values=b['sources']['observation']['values'] or b['sources']['table']['values']
            for value in values:
                if value=='PENDING':issue('reason.pending','rationale',cid+' 判定仍为 Pending','最终报告中的待定判定需要确认。',refs,cid,'high')
                if value in {'PASS','N/A','FAIL','PC'} and len(cleaned)<25:
                    issue('reason.empty.'+value,'rationale',cid+' 缺少具体观察或理由',f'{value} 判定的观察说明过短或为空。',[evidence(tds,o) for o in obs] or refs,cid,'high' if value=='PASS' else 'medium')
                elif value=='PC' and not re.search(r'condition|future|implement|rectif|correct|remediat|条件|整改',body,re.I):
                    issue('reason.condition','rationale',cid+' PC 条件不明确','未识别到有条件通过的具体条件描述。',[evidence(tds,o) for o in obs],cid)
                elif value=='FAIL' and not re.search(r'not |fail|missing|unable|lack|不|缺',body,re.I):
                    issue('reason.failure','rationale',cid+' FAIL 缺少不符合描述','未识别到具体不符合项描述。',[evidence(tds,o) for o in obs],cid)
                elif value=='PASS' and cleaned and len(cleaned)<350 and not any(o['images'] for o in obs) and not re.search(r'\d|document|policy|record|log|figure|table|附件|记录|截图',body,re.I):
                    issue('reason.generic','rationale',cid+' PASS 依据可能过于笼统','观察文字较短且未识别到具体记录或证据引用，建议复核。',[evidence(tds,o) for o in obs],cid,certainty='heuristic')
            images=sum(o['images'] for o in obs)
            if re.search(r'see (?:the )?(?:screenshot|figure)|如下图|见截图|见下图',body,re.I) and not images:
                issue('evidence.screenshot','evidence',cid+' 截图引用需核对','观察中引用截图，但同一观察区域未发现嵌入图片；图片也可能位于其他位置。',[evidence(tds,o) for o in obs],cid)
        if tds['bodyCounts'][cid]>1:issue('coverage.duplicate-body','coverage',cid+' 正文条款重复','同一条款出现多个正文评估表。',refs,cid,certainty='fact')
    # Empty baseline never claims complete coverage.
    coverage=[]
    if baseline:
        expected={c['id']:c for c in baseline['clauses']}
        lookup={r['id']:r for r in result['clauses']}
        for cid,c in expected.items():
            row=lookup.get(cid,{})
            present=[bool(row.get('left')),bool(row.get('right'))]
            status='covered' if all(present) else 'missing'
            if c['kind']=='excluded':status='excluded'
            coverage.append({'id':cid,'kind':c['kind'],'trf':present[0],'tds':present[1],'status':status})
            if status=='missing':issue('coverage.baseline-missing','coverage',cid+' 未满足基准覆盖',f'基准“{baseline["name"]}”要求此项；TRF：{"有" if present[0] else "缺失"}，TDS：{"有" if present[1] else "缺失"}。',clause=cid,severity='high' if c['kind']=='required' else 'medium',certainty='fact')
            if status=='excluded' and row and any(v not in {'N/A'} for item in [row.get('left'),row.get('right')] if item for v in item['verdicts']):
                issue('coverage.excluded','coverage',cid+' 范围外条款仍有判定','基准标记为排除，但报告存在非 N/A 判定。',clause=cid)
        for cid,row in lookup.items():
            if cid not in expected:
                coverage.append({'id':cid,'kind':'extra','trf':bool(row['left']),'tds':bool(row['right']),'status':'extra'})
                issue('coverage.extra','coverage',cid+' 不在本次基准中','需确认是否为增加的测试项或标准版本差异。',clause=cid,severity='low')
    else:issue('coverage.no-baseline','coverage','尚未确认条款覆盖基准','目前只检查两份文件相互缺项和重复；两份同时遗漏的条款无法检出。请选择并确认基准或上传自己的基准。',severity='low')
    project=docs[0]['facts'].get('project_no',{}).get('text','')
    for doc in docs:
        for entry in doc['brokenImages']:issue('evidence.broken-image','evidence','嵌入图片文件缺失','文档图片关系无法解析。',[evidence(doc,entry)],identity=doc['role']+entry['location'],severity='high',certainty='fact')
        placeholders=[];foreign={};facts=doc['facts']
        for p in doc['paragraphs']:
            if re.search(r'\b(?:TODO|TBD|insert (?:text|evidence|screenshot) here|click here to enter)\b|待填写|请输入|此处插入',p['text'],re.I):placeholders.append(evidence(doc,p))
            for number in set(re.findall(r'(?<!\d)\d{12}(?!\d)',p['text'])):
                if re.fullmatch(r'\d{12}',project) and number!=project:foreign.setdefault(number,[]).append(evidence(doc,p))
        if placeholders:issue('consistency.placeholder','consistency',doc['role']+' 存在占位文字',f'发现 {len(placeholders)} 处待填写或模板占位提示。',placeholders,identity=doc['role'])
        for number,refs in foreign.items():issue('consistency.project-ref','consistency',doc['role']+' 出现其他项目号',f'主项目号为 {project}，文中还出现 {number}。可能为合法关联项目，请确认引用。',refs,identity=doc['role']+number)
        # Compare explicit positive/negative rollback claims, never infer from generic mention.
        positive=[];negative=[]
        for p in doc['paragraphs']:
            for sentence in re.split(r'(?<=[.!?。])\s+',p['text']):
                if re.search(r'(?:does not|do not|cannot|not supported|不支持).{0,35}rollback|rollback.{0,20}(?:not supported|disabled)',sentence,re.I):negative.append(evidence(doc,{**p,'text':sentence}))
                elif re.search(r'(?:supports?|provides?|implements?).{0,25}rollback|支持.{0,8}回滚',sentence,re.I):positive.append(evidence(doc,{**p,'text':sentence}))
        doc['rollback']=(positive,negative)
        # Verify numbered table references only when an explicit caption was identified.
        joined='\n'.join(p['text'] for p in doc['paragraphs'])
        captions=set(re.findall(r'^\s*Table\s+(\d+)\s*[.:：]?\s*$',joined,re.M|re.I))
        refs_by_number={}
        for p in doc['paragraphs']:
            for n in re.findall(r'(?:refer to|see)\s+(?:the\s+)?(?:appended\s+)?table\s+(\d+)',p['text'],re.I):
                if n not in captions:refs_by_number.setdefault(n,[]).append(evidence(doc,p))
        for n,refs in refs_by_number.items():issue('evidence.table-reference','evidence',doc['role']+f' 的 Table {n} 引用待确认','未找到对应编号的独立表题，可能是表题格式不同或附表缺失。',refs,identity=doc['role']+n)
        attachments=[evidence(doc,p) for p in doc['paragraphs'] if re.search(r'Attachment\s+(?:No\.?\s*)?\d+|附件\s*\d+',p['text'],re.I)]
        if attachments:issue('evidence.external-attachment','evidence',doc['role']+' 的外部附件需人工确认','已识别附件引用；本次只上传主报告，无法验证独立附件文件是否齐全。',attachments,identity=doc['role'],severity='low')
    pos=[e for d in docs for e in d['rollback'][0]];neg=[e for d in docs for e in d['rollback'][1]]
    if pos and neg:issue('consistency.rollback','consistency','回滚能力描述可能矛盾','同时发现支持与不支持回滚的描述。需确认对象、版本和上下文是否相同。',pos+neg,certainty='heuristic')
    # Same long observations reused for unrelated clauses merit review, not an automatic defect.
    fingerprints={}
    for cid,entries in tds['observations'].items():
        text=key(' '.join(e['text'] for e in entries))
        if len(text)>250:fingerprints.setdefault(text,[]).append(cid)
    for text,cids in fingerprints.items():
        if len(cids)>1:issue('consistency.reused-observation','consistency','多个条款使用完全相同的观察记录','请确认复用记录是否覆盖每个条款的实际要求：'+', '.join(cids),[evidence(tds,e) for cid in cids for e in tds['observations'][cid]],identity='|'.join(cids),certainty='heuristic')
    findings.sort(key=lambda f:({'high':0,'medium':1,'low':2}[f['severity']],f['category'],f['clause'],f['id']))
    return {'rulesVersion':RULES_VERSION,'project':project,'findings':findings,'parameters':rows,'models':model_rows,
            'baseline':baseline,'baselineHash':hashlib.sha256(json.dumps(baseline,sort_keys=True).encode()).hexdigest(),
            'coverage':coverage,'categories':CATEGORIES,'modelComparison':model_comparison,
            'modelTables':[{'document':d['role'],'filename':d['name'],'tables':d.get('modelTables',[]),
                            'note':'旧版 DOC 无法保留原表结构，请转换为 DOCX 后上传。' if Path(p).suffix.lower()=='.doc' else '未识别到型号附表。'} for d,(p,n) in zip(docs,files)],
            'limitations':['规则审核，不替代最终技术判定；语义提示均需人工复核。','图片仅检查是否嵌入，不识别图中文字、清晰度或内容真实性。','位置为文档表格行或段落序号，不是 Word 页码。','外部附件未上传时无法验证附件内容。'],
            'checks':[{'category':k,'label':v,'count':sum(f['category']==k for f in findings)} for k,v in CATEGORIES.items()]}
