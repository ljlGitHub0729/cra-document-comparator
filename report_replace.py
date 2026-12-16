"""Conservative DOCX patching: only approved text runs, no package reserialization."""
import hashlib
import io
import re
import zipfile
from dataclasses import dataclass, field
from html import unescape, escape
from xml.parsers import expat

W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
OPEN_TAG = re.compile(rb'<(?:[^>"\x27]|"[^"]*"|\x27[^\x27]*\x27)*>')
LABELS = {'project': {'reportno', 'projectno', 'ordernoitemno', 'projectnumber'},
          'name': {'client', 'applicant', 'certificateholder', 'holderofcertificate', 'holder'},
          'client_no': {'clientnumber', 'clientno', 'customerno', 'customernumber'},
          'address': {'address', 'clientaddress', 'applicantaddress', 'holderaddress'}}

@dataclass(eq=False)
class Node:
    tag: str
    start: int
    open_end: int
    end: int = 0
    parent: object = None
    children: list = field(default_factory=list)

    def all(self, tag):
        for child in self.children:
            if child.tag == tag:yield child
            yield from child.all(tag)

def parse(raw):
    parser=expat.ParserCreate();stack=[];root=None
    def start(tag, attrs):
        nonlocal root
        offset=parser.CurrentByteIndex
        opening=OPEN_TAG.match(raw,offset)
        if opening is None:raise ValueError('XML 起始标签无效')
        node=Node(tag,offset,opening.end(),parent=stack[-1] if stack else None)
        if not stack:
            root=node
            if attrs.get('xmlns:w')!=W:raise ValueError('仅支持标准 w 命名空间的 DOCX 模板')
        else:stack[-1].children.append(node)
        stack.append(node)
    def end(tag):
        node=stack.pop()
        node.end=node.open_end if raw[node.open_end-2:node.open_end]==b'/>' else raw.index(b'>',parser.CurrentByteIndex)+1
    def doctype(*args):raise ValueError('不支持含 DTD 的模板')
    parser.StartElementHandler=start;parser.EndElementHandler=end;parser.StartDoctypeDeclHandler=doctype
    parser.Parse(raw,True)
    return root

def text(node,raw):
    return ''.join(unescape(raw[t.open_end:raw.rfind(b'</',t.open_end,t.end)].decode('utf-8')) for t in node.all('w:t') if t.end>t.open_end)

def label(value):return re.sub(r'[^a-z0-9]','',value.lower())

def cell_grid(row, raw):
    """Return exact column spans; don't guess across vertical merges or nested tables."""
    if list(row.all('w:gridBefore')) or list(row.all('w:gridAfter')):
        raise ValueError('上下排列字段的表格存在偏移，无法安全定位')
    result=[];column=0
    for cell in (c for c in row.children if c.tag=='w:tc'):
        if list(cell.all('w:vMerge')) or list(cell.all('w:hMerge')) or list(cell.all('w:tbl')):
            raise ValueError('上下排列字段含不支持的合并或嵌套结构，未修改')
        spans=list(cell.all('w:gridSpan'));width=1
        if spans:
            fragment=raw[spans[0].start:spans[0].end]
            match=re.search(rb'w:val=[\"\x27](\d+)[\"\x27]',fragment)
            if len(spans)!=1 or not match:raise ValueError('无法确定字段列宽')
            width=int(match.group(1))
            if width<1:raise ValueError('字段列宽无效')
        result.append((column,column+width));column+=width
    return result

def read_package(content):
    if len(content)>120*1024*1024:raise ValueError('文件超过 120 MB')
    try:
        z=zipfile.ZipFile(io.BytesIO(content));infos=z.infolist()
        if len(infos)>10000 or sum(i.file_size for i in infos)>350*1024*1024:raise ValueError('DOCX 解压内容过大')
        if len({i.filename for i in infos})!=len(infos):raise ValueError('DOCX 包含重复条目')
        if any(i.filename.startswith('_xmlsignatures/') for i in infos):raise ValueError('模板含数字签名，拒绝修改以免破坏签名')
        parts={i.filename:z.read(i) for i in infos}
        if 'word/document.xml' not in parts:raise ValueError('不是有效的 DOCX')
        return infos,parts,z.comment
    except zipfile.BadZipFile as e:raise ValueError('无法读取 DOCX，可能文件损坏或已加密') from e

def analyze(content):
    infos,parts,comment=read_package(content)
    roots={name:parse(raw) for name,raw in parts.items() if re.fullmatch(r'word/(document|header\d+|footer\d+)\.xml',name)}
    main=roots['word/document.xml'];raw=parts['word/document.xml'];targets={k:[] for k in LABELS}
    # Only explicit labeled metadata cells. Never replace a matching company globally.
    for table in main.all('w:tbl'):
        client_section=False
        rows=[c for c in table.children if c.tag=='w:tr'];skip_rows=set()
        for row_index,row in enumerate(rows):
            if row_index in skip_rows:continue
            cells=[c for c in row.children if c.tag=='w:tc']
            kinds=[next((k for k,aliases in LABELS.items() if label(text(c,raw)) in aliases),None) for c in cells]
            # EP metadata: a Project no. / Holder of Certificate header row,
            # followed immediately by one value row with matching merged columns.
            if len(kinds)==2 and set(kinds)=={'project','name'}:
                if row_index+1>=len(rows):raise ValueError('项目号和持证人标题下缺少内容行')
                value_row=rows[row_index+1]
                if cell_grid(row,raw)!=cell_grid(value_row,raw):raise ValueError('项目号和持证人上下两行列位置不一致，未修改')
                value_cells=[c for c in value_row.children if c.tag=='w:tc']
                for kind,target in zip(kinds,value_cells):
                    old=text(target,raw).strip()
                    if not old or any(label(old) in aliases for aliases in LABELS.values()):
                        raise ValueError('项目号或持证人内容为空或仍是标签，未修改')
                    targets[kind].append({'old':old,'node':target})
                skip_rows.add(row_index+1)
                client_section=False
                continue
            for i,cell in enumerate(cells[:-1]):
                value=label(text(cell,raw))
                if value in {'manufacturer','testinglaboratory','testinglocation','factory','standard'}:client_section=False
                kind=next((k for k,aliases in LABELS.items() if value in aliases),None)
                if kind=='name':client_section=True
                if kind=='address' and not client_section:continue
                if kind=='client_no' and not client_section:continue
                if kind:
                    target=cells[i+1];old=text(target,raw).strip()
                    if old and not any(old==x['old'] and target.start==x['node'].start for x in targets[kind]):
                        targets[kind].append({'old':old,'node':target})
    projects={t['old'] for t in targets['project']}
    if len(projects)!=1 or not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._/-]{2,79}',next(iter(projects),'')):
        raise ValueError('无法唯一识别主项目号，请使用含 Report No. / Order No/Item No. / Project no. 的模板')
    if not targets['name']:raise ValueError('未找到明确的 Client / 持证人名称字段，未修改任何内容')
    for kind,items in targets.items():
        if len({x['old'] for x in items})>1:raise ValueError(f'{kind} 字段存在不同值，不能安全批量替换')
    project=next(iter(projects));pattern=re.compile(r'(?<![A-Za-z0-9])'+re.escape(project)+r'(?![A-Za-z0-9])')
    edits=[]
    for part,root in roots.items():
        raw=parts[part]
        for index,p in enumerate(root.all('w:p'),1):
            # A drawing may contain nested paragraphs; process inner text independently.
            if list(p.all('w:p')):continue
            value=text(p,raw)
            for match in pattern.finditer(value):edits.append({'part':part,'paragraph':p,'start':match.start(),'end':match.end(),'kind':'project','old':project,'location':f'{part} / 段落 {index}'})
    for kind in ('name','address','client_no'):
        for item in targets[kind]:
            paragraphs=[p for p in item['node'].all('w:p') if text(p,parts['word/document.xml']).strip()]
            if len(paragraphs)!=1:raise ValueError(f'{kind} 字段跨多个非空段落；为保留格式，暂不自动替换')
            p=paragraphs[0];value=text(p,parts['word/document.xml']);a=len(value)-len(value.lstrip());b=len(value.rstrip())
            edits.append({'part':'word/document.xml','paragraph':p,'start':a,'end':b,'kind':kind,'old':value[a:b],'location':f'word/document.xml / {kind} 字段'})
    # Reject unsupported containers rather than changing fields, revisions or drawings.
    for e in edits:
        p=e['paragraph'];ancestor=p
        while ancestor:
            if ancestor.tag in {'w:ins','w:del','w:fldSimple','w:sdt'}:raise ValueError('目标字段处于修订、域或内容控件中，暂不支持安全替换')
            ancestor=ancestor.parent
        # For every affected run, preserve all properties and only modify plain text.
        instructions=[parts[e['part']][n.open_end:parts[e['part']].rfind(b'</',n.open_end,n.end)].strip() for n in p.all('w:instrText')]
        formtext=instructions==[b'FORMTEXT'] and len(list(p.all('w:fldChar')))==3
        e['formtext']=formtext
        if formtext and (e['start']!=0 or e['end']!=len(text(p,parts[e['part']]))):raise ValueError('表单域必须完整替换')
        cursor=0;field_depth=0
        for run in p.all('w:r'):
            for marker in run.all('w:fldChar'):
                marker_xml=parts[e['part']][marker.start:marker.end]
                if re.search(rb'w:fldCharType=[\"\x27]begin',marker_xml):field_depth+=1
                if re.search(rb'w:fldCharType=[\"\x27]end',marker_xml):field_depth=max(0,field_depth-1)
            value=text(run,parts[e['part']]);stop=cursor+len(value)
            if stop>e['start'] and cursor<e['end']:
                if field_depth and not formtext:raise ValueError('目标文字本身是动态域，暂不支持安全替换')
                parent=run.parent
                while parent is not p:
                    if parent.tag in {'w:fldSimple','w:ins','w:del','w:sdt'}:raise ValueError('目标文字包含动态域或修订，暂不支持安全替换')
                    parent=parent.parent
                if len([c for c in run.children if c.tag=='w:t'])!=1 or any(c.tag not in {'w:rPr','w:t'} for c in run.children):
                    raise ValueError('目标文字包含特殊结构，暂不支持安全替换')
                if list(run.all('w:rPrChange')):raise ValueError('目标文字含字体格式修订，暂不支持安全替换')
            cursor=stop
    meta={'sha256':hashlib.sha256(content).hexdigest(),'fields':{k:items[0]['old'] if items else None for k,items in targets.items()},
          'counts':{k:sum(e['kind']==k for e in edits) for k in LABELS},
          'missing':[k for k in LABELS if not targets[k]],
          'scope':'项目号：正文及页眉页脚中相同完整编号（含附件引用）；持证人：仅明确的 Client / Applicant / Holder of Certificate 字段。制造商和实验室不变。'}
    return meta,edits,infos,parts,comment

def highlighted(properties):
    if not properties:return b'<w:rPr><w:highlight w:val="yellow"/></w:rPr>'
    properties=re.sub(rb'<w:highlight\b[^>]*(?:/>|>\s*</w:highlight>)',b'',properties)
    if properties.endswith(b'/>'):return properties[:-2]+b'><w:highlight w:val="yellow"/></w:rPr>'
    # Insert before properties that follow highlight in the OOXML sequence.
    match=re.search(rb'<w:(?:u|effect|bdr|shd|fitText|vertAlign|rtl|cs|em|lang|eastAsianLayout|specVanish|oMath|rPrChange)\b',properties)
    pos=match.start() if match else properties.rfind(b'</w:rPr>')
    return properties[:pos]+b'<w:highlight w:val="yellow"/>'+properties[pos:]

def patch_paragraph(raw,p,edits,values):
    runs=list(p.all('w:r'));patches=[];cursor=0
    # Distribute replacement over existing run styles by original character spans.
    allocations={}
    for e in edits:
        new=values[e['kind']];left=len(new);offset=0;position=0;affected=[]
        if new==e['old']:continue
        if e.get('formtext'):
            for node in p.all('w:default'):
                if node.parent.tag!='w:textInput':continue
                fragment=raw[node.start:node.end]
                match=re.search(rb'w:val="([^"]*)"',fragment)
                if not match or unescape(match.group(1).decode())!=e['old']:raise ValueError('表单默认值与显示值不同，需人工确认')
                updated=fragment[:match.start(1)]+escape(new,quote=True).encode()+fragment[match.end(1):]
                patches.append((node.start,node.end,updated))
        for run in runs:
            n=len(text(run,raw));a=max(position,e['start']);b=min(position+n,e['end'])
            if a<b:affected.append((run,a-position,b-position))
            position+=n
        for i,(run,a,b) in enumerate(affected):
            take=left if i==len(affected)-1 else min(b-a,left)
            allocations.setdefault(run,[]).append((a,b,new[offset:offset+take]));offset+=take;left-=take
    for run in runs:
        if run not in allocations:continue
        original=text(run,raw);props=next((c for c in run.children if c.tag=='w:rPr'),None)
        properties=raw[props.start:props.end] if props else b'';opening=raw[run.start:run.open_end]
        def segment(value,yellow=False):
            if not value:return b''
            return opening+(highlighted(properties) if yellow else properties)+b'<w:t xml:space="preserve">'+escape(value,quote=False).encode()+b'</w:t></w:r>'
        pos=0;out=b''
        for a,b,new in sorted(allocations[run]):
            if a<pos:raise ValueError('替换范围重叠，已停止')
            out+=segment(original[pos:a])+segment(new,True);pos=b
        out+=segment(original[pos:]);patches.append((run.start,run.end,out))
    return patches

def replace_report(content,values,expected_hash):
    if set(values)!=set(LABELS):raise ValueError('请提供项目号、名称、地址和 Client No.')
    for key,value in values.items():
        if not isinstance(value,str) or not value.strip() or len(value)>1000 or re.search(r'[\x00-\x1f]',value):raise ValueError(f'{key} 不能为空、超长或包含换行控制字符')
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]{2,79}',values['project']):raise ValueError('项目号仅支持 3–80 位字母、数字、点、下划线及连字符')
    meta,edits,infos,parts,comment=analyze(content)
    if meta['sha256']!=expected_hash:raise ValueError('文件已改变，请重新预览确认')
    grouped={};counts={k:0 for k in LABELS}
    for e in edits:
        grouped.setdefault((e['part'],e['paragraph']),[]).append(e)
        if e['old']!=values[e['kind']]:counts[e['kind']]+=1
    patches={}
    for (part,p),items in grouped.items():patches.setdefault(part,[]).extend(patch_paragraph(parts[part],p,items,values))
    changed={}
    for part,items in patches.items():
        raw=parts[part];last=len(raw)
        for start,end,new in sorted(items,reverse=True):
            if end>last:raise ValueError('替换位置重叠，已停止')
            raw=raw[:start]+new+raw[end:];last=start
        parse(raw)
        if raw!=parts[part]:changed[part]=raw
    if not changed:return content,{**meta,'changedCounts':counts,'changedParts':[]}
    output=io.BytesIO()
    with zipfile.ZipFile(output,'w') as z:
        z.comment=comment
        for info in infos:z.writestr(info,changed.get(info.filename,parts[info.filename]))
    # Verify untouched archive entries byte-for-byte (styles, images, links, metadata...).
    with zipfile.ZipFile(io.BytesIO(output.getvalue())) as z:
        for name,original in parts.items():
            if z.read(name)!=(changed[name] if name in changed else original):raise ValueError('文件完整性检查失败')
    return output.getvalue(),{**meta,'changedCounts':counts,'changedParts':list(changed)}
