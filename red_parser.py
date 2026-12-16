"""EN 18031 template extraction; each assessment dimension is compared independently."""
import re
import zipfile
from xml.etree import ElementTree as ET
from verdict_parser import W, paragraph_text, verdict

CID = r'[A-Z]{2,5}-\d+(?:-\d+)?'
DIMENSIONS = ('C', 'FC', 'FS')


def root_of(path):
    with zipfile.ZipFile(path) as z:
        return ET.fromstring(z.read('word/document.xml'))


def text(node):
    return '\n'.join(paragraph_text(p)[0] for p in node.iter(W+'p')).strip()


def value(raw):
    return 'NONE' if raw.strip().lower() == 'none' else verdict(raw)


def aggregate(values):
    # Mixed applicable PASS and non-applicable sub-assessments can pass overall.
    if not values or '' in values:return ''
    for v in ('FAIL', 'PENDING', 'PC', 'PASS', 'N/A'):
        if v in values:return v
    return ''  # All NONE does not establish a clause verdict.


def trf_part(path):
    root=root_of(path)
    first=next(root.iter(W+'tbl'),None)
    parts=set(re.findall(r'EN\s*18031\s*[-–]\s*([123])\b',text(first) if first is not None else '',re.I))
    if len(parts)!=1:raise ValueError('RED TRF 未能唯一识别 EN 18031-1 / -2 / -3，请上传单个分册 TRF')
    return {'1':'D','2':'E','3':'F'}[parts.pop()]


def bucket():return {'present':False,'values':[],'evidence':[]}


def extract_trf(path,scope):
    items={}
    for ti,t in enumerate(root_of(path).iter(W+'tbl'),1):
        for ri,row in enumerate(t.findall(W+'tr'),1):
            cells=row.findall(W+'tc')
            if len(cells)<3:continue
            match=re.match(r'^\[('+CID+r')\]',text(cells[1]))
            if not match:continue
            key=match[1]+' ['+scope+']';s=items.setdefault(key,{'id':key,'sources':{'table':bucket()}})['sources']['table']
            raw=text(cells[-1]);v=verdict(raw);s['present']=True
            if v and v not in s['values']:s['values'].append(v)
            s['evidence'].append({'value':v,'raw':raw,'method':'TRF 条款判定','location':f'表 {ti} / 行 {ri}'})
    for item in items.values():
        vs=item['sources']['table']['values'];item.update(verdict=vs[0] if len(vs)==1 else '',verdicts=vs,conflict=len(vs)>1)
    return items


def extract_tds(path,scope):
    root=root_of(path);assessments={};observations={};unrecognized_headers={}
    def put(cid,dim,source,raw,location,method='正文文本'):
        key=(cid,dim);s=assessments.setdefault(key,{k:bucket() for k in ('header','observation','table')})[source]
        v=value(raw);s['present']=True
        if v and v not in s['values']:s['values'].append(v)
        s['evidence'].append({'value':v,'raw':raw,'location':location,'method':method})
    for ti,t in enumerate(root.iter(W+'tbl'),1):
        rows=t.findall(W+'tr')
        if not rows:continue
        headers=[text(c).lower() for c in rows[0].findall(W+'tc')]
        if not all(any(label in h for h in headers) for label in ('conceptual','functional completeness','functional sufficiency')):continue
        columns=[next(i for i,h in enumerate(headers) if label in h) for label in ('conceptual','functional completeness','functional sufficiency')]
        for ri,row in enumerate(rows[1:],2):
            cells=row.findall(W+'tc')
            if not cells:continue
            m=re.fullmatch(r'\[('+CID+r')\]\s*\[([DEF])\]',text(cells[0]))
            if not m or m[2]!=scope:continue
            for dim,col in zip(DIMENSIONS,columns):
                put(m[1],dim,'table',text(cells[col]) if col<len(cells) else '',f'表 {ti} / 行 {ri} / {dim}')
    table_numbers={id(t):i for i,t in enumerate(root.iter(W+'tbl'),1)}
    current=None;assessment=None;ti=0
    for node in root.find(W+'body'):
        if node.tag==W+'p':
            line=paragraph_text(node)[0].strip()
            h=re.fullmatch(r'\d+\.\d+\.([DEF])\s+\[('+CID+r')\]',line)
            if h:current=h[2] if h[1]==scope else None;assessment=None;continue
            h=re.match(r'\d+\.\d+\.([DEF])\.([234])(?:-(\d+))?\s+',line)
            if h:
                assessment=(current+('-'+h[3] if h[3] else ''),DIMENSIONS[int(h[2])-2]) if current and h[1]==scope else None
            continue
        if node.tag!=W+'tbl':continue
        ti=table_numbers[id(node)]
        if not current:continue
        rows=node.findall(W+'tr')
        cells=rows[0].findall(W+'tc') if rows else []
        if len(cells)>1 and assessment is None and re.search(r'\d+\.\d+\.'+scope+r'\.1(?:-\d+)?\s+Requirement',text(node),re.I):
            for c in cells[1:]:
                for p in c.iter(W+'p'):
                    raw,method=paragraph_text(p)
                    m=re.fullmatch(r'\s*(?:(\d+)-)?(C|FC|FS)\s*:\s*(.*?)\s*',raw)
                    if m:put(current+('-'+m[1] if m[1] else ''),m[2],'header',m[3],f'表 {ti} / 右上角 / {m[2]}',method)
                    elif current=='CCK-2' and re.fullmatch(r'\s*CC\s*:\s*(.*?)\s*',raw):
                        alias=re.fullmatch(r'\s*CC\s*:\s*(.*?)\s*',raw)
                        put(current,'FC','header',alias[1],f'表 {ti} / 右上角 / CC','CCK-2 模板兼容：原标签 CC 按 FC 对照，标签需人工核对')
                        assessments[(current,'FC')]['header']['evidence'][-1]['raw']=raw.strip()
                        assessments[(current,'FC')]['header']['labelAlias']='CC'
                    elif raw.strip():
                        unrecognized_headers.setdefault(current,[]).append({'raw':raw.strip(),'location':f'表 {ti} / 右上角','method':'未识别的评估标签，请核对 C / FC / FS'})
        if not assessment:continue
        for row in rows:
            for c in row.findall(W+'tc'):
                paragraphs=list(c.iter(W+'p'))
                if not re.search(r'Assessment observation',text(c),re.I):continue
                body=text(c);cid,dim=assessment
                observations.setdefault(cid,[]).append({'text':body,'location':f'表 {ti} / {dim} 观察记录','images':len(list(c.iter('{http://schemas.openxmlformats.org/drawingml/2006/main}blip')))})
                found=False
                for pi,p in enumerate(paragraphs):
                    raw,method=paragraph_text(p);m=re.match(r'^\s*(?:the\s+)?Verdict\s+is\s*:?\s*(.*?)\s*$',raw,re.I)
                    if m:
                        v=m[1]
                        if not v and pi+1<len(paragraphs):v,method=paragraph_text(paragraphs[pi+1])
                        put(cid,dim,'observation',v,f'表 {ti} / {dim} / Verdict is',method);found=True
                if not found:
                    remainder=re.sub(r'Assessment observation\s*:?','',body,flags=re.I).strip()
                    v='None' if remainder and all(x.strip().lower()=='none' for x in remainder.splitlines() if x.strip()) else ''
                    put(cid,dim,'observation',v,f'表 {ti} / {dim} / Assessment observation')
    items={}
    for (cid,dim),sources in assessments.items():
        # D TRF groups the two interface/password subclauses under AUM-1/AUM-5.
        parent=re.sub(r'^(AUM-(?:1|5))-\d+$',r'\1',cid) if scope=='D' else cid
        key=parent+' ['+scope+']'
        item=items.setdefault(key,{'id':key,'sources':{k:bucket() for k in ('header','observation','table')},'assessments':[],'observations':[]})
        item['assessments'].append({'id':cid,'dimension':dim,'sources':sources})
        for obs in observations.get(cid,[]):
            if obs not in item['observations']:item['observations'].append(obs)
    for item in items.values():
        parent=item['id'].split(' [')[0]
        item['unrecognizedHeaders']=unrecognized_headers.get(parent,[])
        for source,s in item['sources'].items():
            values=[]
            for a in item['assessments']:
                part=a['sources'][source];s['present']|=part['present']
                values.append(part['values'][0] if len(part['values'])==1 else '')
                s['evidence'].extend({**e,'method':a['id']+' / '+a['dimension']+' / '+e['method']} for e in part['evidence'])
            v=aggregate(values);s['values']=[v] if v else []
        vs=list(dict.fromkeys(v for s in item['sources'].values() for v in s['values']))
        item.update(verdicts=vs,verdict=item['sources']['table']['values'][0] if item['sources']['table']['values'] else '',conflict=False)
    return items


def compare_red(left,right):
    from verdict_parser import compare_sources
    rows=compare_sources(left,right)
    for row in rows:
        b=row['right'];internal='same'
        if b:
            for a in b['assessments']:
                sets=[s['values'] for s in a['sources'].values()]
                if any(len(v)>1 for v in sets) or len({v[0] for v in sets if len(v)==1})>1:
                    internal='conflict';break
                if any(len(v)!=1 for v in sets) or any(len(s['evidence'])>1 for s in a['sources'].values()):internal='incomplete'
            row['tdsStatus']=internal
            if row['left']:
                if internal=='conflict':row['status']='internal_conflict'
                elif internal=='incomplete' and row['status']=='same':row['status']='unknown'
    return rows
