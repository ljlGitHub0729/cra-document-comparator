"""YAML-in, ZIP-out; no retained uploads or generated documents."""
import io
import os
import re
import sys
import shutil
import subprocess
import tempfile
import threading
import zipfile
from pathlib import Path

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT/'.vendor'))
ENGINE=ROOT/'automatic_word_engine'
LOCK=threading.BoundedSemaphore(1)

def parse_yaml(raw):
    import yaml
    if not 0<len(raw)<=1024*1024:raise ValueError('YAML 不能为空且不能超过 1 MB')
    class Loader(yaml.SafeLoader):
        def compose_node(self,parent,index):
            if self.check_event(yaml.AliasEvent):raise ValueError('不支持 YAML 锚点引用')
            return super().compose_node(parent,index)
        def construct_mapping(self,node,deep=False):
            out={}
            for k,v in node.value:
                key=self.construct_object(k,deep=deep)
                if not isinstance(key,str) or key in out:raise ValueError('YAML 键必须是唯一字符串')
                out[key]=self.construct_object(v,deep=deep)
            return out
    data=yaml.load(raw.decode('utf-8-sig'),Loader=Loader)
    if not isinstance(data,dict) or not isinstance(data.get('WriteParameters'),dict):raise ValueError('需要 WriteParameters 分组结构，请使用原项目 YAML')
    flat={}
    for group in data['WriteParameters'].values():
        if not isinstance(group,dict):raise ValueError('WriteParameters 下每组必须是对象')
        for key,value in group.items():
            if key in flat:raise ValueError('参数跨组重复：'+key)
            flat[key]=value
    return data,flat

def form_yaml(raw):
    import datetime
    data,_=parse_yaml(raw)
    def normalize(value):
        if isinstance(value,datetime.date):return value.isoformat()
        if isinstance(value,dict):return {k:normalize(v) for k,v in value.items()}
        if isinstance(value,list):return [normalize(v) for v in value]
        if value is None or isinstance(value,(str,bool,int,float)):return value
        raise ValueError('表单不支持此 YAML 数据类型，请使用普通文本、数字或列表')
    return normalize(data)

def inspect_yaml(raw, report_mode="standard", folder_mode="full"):
    if report_mode not in {"standard", "tuya"}:raise ValueError("请选择标准模式或 Tuya 授权模式")
    if folder_mode not in {"full", "minimal"}:raise ValueError("请选择完整目录或仅生成资料")
    _,flat=parse_yaml(raw)
    project=flat.get('Project_No');standard=flat.get('Test_Standard')
    if not isinstance(project,str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,80}',project):raise ValueError('Project_No 请用引号包裹，只能含字母、数字、下划线、连字符')
    if standard not in {'PSTI','AUS_PSTI','EN303645','RED'}:raise ValueError('Test_Standard 支持 PSTI / AUS_PSTI / EN303645 / RED')
    if report_mode=="tuya" and (standard!="RED" or flat.get("Test_Scope_d")!="In scope" or flat.get("Test_Scope_e")!="Out of scope"):
        raise ValueError("Tuya 授权模板仅支持 RED，且 d 为 In scope、e 为 Out of scope")
    signatures={}
    for key in ('Tested_By','Checked_By','Approved_By','TC_By'):
        value=flat.get(key)
        if not isinstance(value,str) or not value.strip():raise ValueError('缺少签名姓名：'+key)
        matches=[p for p in (ENGINE/'config/photo/Signature').glob('*') if p.is_file() and value in p.name]
        if len(matches)!=1:raise ValueError(f'{key} 签名图片未找到或匹配不唯一：{value}')
        signatures[key]=matches[0].name
    if standard=='RED' and (flat.get('Test_Scope_d')!='In scope' or flat.get('Test_Scope_e') not in {'In scope','Out of scope'}):raise ValueError('原工程 RED TDS 仅支持 d 为 In scope，e 为 In scope 或 Out of scope')
    photos=[str(p.relative_to(ENGINE/'config/photo')) for p in (ENGINE/'config/photo').rglob('*') if p.is_file() and not p.name.startswith('.')]
    for stem in ('Image Product Network Diagram','Image Product View','Image Vulnerability Policy','Image Contact Information','Image Support Period'):
        if not any(Path(p).stem==stem for p in photos if p.startswith('TDS_TRF/')):raise ValueError('缺少固定图片：'+stem)
    return {'report_mode':report_mode,'folder_mode':folder_mode,'project':project,'standard':standard,'signatures':signatures,'photos':photos,'source': 'RED: 固定 E_Info_V15_42.xlsx；EN303645: 固定 ICS2.docx；PSTI: 原 config.yaml 预设判定；AUS_PSTI: 原模板。生成资料仍需人工审核。'}

def generate(raw,report_mode="standard",folder_mode="full"):
    return generate_archive(raw,report_mode,folder_mode)[1]

VIEWS = ("Front", "Back", "Left", "Right", "Top", "Bottom")


def save_views(work, views):
    from PIL import Image, ImageOps
    target = work/'upload_views'
    target.mkdir()
    for side, data in views.items():
        if side not in VIEWS or not 0 < len(data) <= 12 * 1024 * 1024:
            raise ValueError("每个方向限一张不超过 12 MB 的图片")
        try:
            with Image.open(io.BytesIO(data), formats=['JPEG','PNG']) as image:
                if image.width * image.height > 40000000:
                    raise ValueError("图片超过 4000 万像素")
                image.thumbnail((2300, 2300))
                photo = ImageOps.exif_transpose(image).convert('RGBA')
                background = Image.new('RGB', photo.size, 'white')
                background.paste(photo, mask=photo.getchannel('A'))
                background.save(target/(side+'.jpg'), quality=94)
        except (OSError, Image.DecompressionBombError) as exc:
            raise ValueError(f"{side} 图片损坏或格式不支持，请使用 JPG 或 PNG") from exc


def generate_archive(raw,report_mode="standard",folder_mode="full",views=None):
    meta=inspect_yaml(raw,report_mode,folder_mode)
    if not LOCK.acquire(blocking=False):raise ValueError('已有生成任务，请稍后重试')
    try:
        with tempfile.TemporaryDirectory(prefix='cra-generate-') as folder:
            work=Path(folder)/'engine'
            shutil.copytree(ENGINE,work,ignore=shutil.ignore_patterns('__pycache__','.DS_Store','*.pyc','generation'))
            if views:
                save_views(work, views)
            yaml_path=Path(folder)/'input.yaml';yaml_path.write_bytes(raw)
            env=os.environ.copy()
            for key in list(env):
                if key.startswith('GLOBAL_'):env.pop(key)
            env['PYTHONPATH']=str(ROOT/'.vendor')
            result=subprocess.run([sys.executable,str(ROOT/'automatic_word_worker.py'),str(work),str(yaml_path),report_mode],cwd=work,env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=180)
            if result.returncode:raise ValueError('生成失败：'+result.stderr.decode('utf-8',errors='replace')[-1800:].replace(folder,'[临时目录]'))
            files=list((work/'files/generation').glob('*'))
            expected={'RED': 15, 'EN303645': 9}.get(meta['standard'], 8)
            if len(files)!=expected:raise ValueError(f'生成文件不完整：预期 {expected} 份，实际 {len(files)} 份')
            from lxml import etree
            for p in files:
                with zipfile.ZipFile(p) as package:
                    if package.testzip():raise ValueError('生成文件损坏：'+p.name)
                    for name in package.namelist():
                        if name.endswith('.xml'):etree.fromstring(package.read(name),etree.XMLParser(resolve_entities=False,no_network=True))
            prefix=meta['project']+'/'
            output=io.BytesIO()
            with zipfile.ZipFile(output,'w',zipfile.ZIP_DEFLATED) as z:
                if folder_mode=='full':
                    template=work/'files/test_folder_template'
                    if not template.is_dir():raise ValueError('缺少完整项目目录模板')
                    for p in template.rglob('*'):
                        relative=p.relative_to(template)
                        if any(part.startswith('.') for part in relative.parts):continue
                        if p.is_dir():z.writestr(prefix+relative.as_posix()+'/',b'')
                        elif p.is_file():z.write(p,prefix+relative.as_posix())
                for p in files:
                    name=p.name
                    dest='04 Test Protocol/02 TRF'
                    if 'TDS' in name:dest='04 Test Protocol/03 Testdata'
                    elif 'Check list' in name or 'E.Info' in name:dest='10 Sundry'
                    elif 'model difference' in name:dest='03 Correspondence'
                    elif 'MEQ' in name:dest='04 Test Protocol/04 Equipment'
                    z.write(p,prefix+(dest+'/' if folder_mode=='full' else '')+name)
            return meta['project']+'.zip',output.getvalue()
    finally:LOCK.release()
