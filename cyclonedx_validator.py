"""Offline validation against bundled official schemas."""
import json
import re
import sys
from itertools import islice
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / '.vendor'))
SCHEMAS = ROOT / 'schemas'


def validate_bom(raw):
    from jsonschema import validators, FormatChecker
    from referencing import Registry, Resource
    from referencing.jsonschema import DRAFT7
    from lxml import etree

    text = raw.decode('utf-8-sig')
    errors = []
    components = []
    if text.lstrip().startswith('<'):
        parser = etree.XMLParser(resolve_entities=False, no_network=True, load_dtd=False)
        doc = etree.fromstring(raw, parser)
        if doc.getroottree().docinfo.doctype:
            raise ValueError('不支持含 DTD 的 XML 文件')
        match = re.fullmatch(r'\{http://cyclonedx.org/schema/bom/(1\.\d+)\}bom', doc.tag)
        if not match:
            raise ValueError('XML 根元素必须为 CycloneDX 命名空间中的 bom')
        version = match.group(1)
        schema_path = SCHEMAS / f'bom-{version}.xsd'
        if not schema_path.exists():
            raise ValueError(f'暂不支持 XML 规范版本 {version}；可使用官方工具进一步检查')
        class LocalResolver(etree.Resolver):
            def resolve(self, url, pubid, context):
                name = url.rsplit('/', 1)[-1]
                path = SCHEMAS / ('spdx.xsd' if name == 'spdx' else name)
                if not path.is_file():
                    raise ValueError('缺少本地 XML 规则：' + path.name)
                return self.resolve_filename(str(path), context)
        schema_parser = etree.XMLParser(no_network=True, resolve_entities=False)
        schema_parser.resolvers.add(LocalResolver())
        schema = etree.XMLSchema(etree.parse(str(schema_path), schema_parser))
        schema.validate(doc)
        errors = [{'path': f'第 {e.line} 行', 'message': e.message} for e in list(schema.error_log)[:101]]
        ns = {'b': etree.QName(doc).namespace}
        for item in doc.findall('.//b:component', ns):
            components.append({key: item.findtext(f'b:{key}', default='', namespaces=ns) for key in ('name', 'version', 'purl')})
        serial = doc.get('serialNumber', '')
        fmt = 'XML'
    else:
        data = json.loads(text)
        if not isinstance(data, dict) or data.get('bomFormat') != 'CycloneDX':
            raise ValueError('请选择 bomFormat 为 CycloneDX 的 JSON 文件')
        version = data.get('specVersion')
        if not isinstance(version, str) or not re.fullmatch(r'1\.\d+', version):
            raise ValueError('缺少或无效的 specVersion')
        schema_path = SCHEMAS / f'bom-{version}.schema.json'
        if not schema_path.exists():
            raise ValueError(f'暂不支持 JSON 规范版本 {version}；可使用官方工具进一步检查')
        registry = Registry()
        for path in SCHEMAS.glob('*.json'):
            content = json.loads(path.read_text())
            resource = Resource.from_contents(content, default_specification=DRAFT7)
            for uri in (content.get('$id'), f'http://cyclonedx.org/schema/{path.name}', f'https://cyclonedx.org/schema/{path.name}', path.name):
                if uri:
                    registry = registry.with_resource(uri, resource)
        schema = json.loads(schema_path.read_text())
        validator = validators.validator_for(schema)(schema, registry=registry, format_checker=FormatChecker())
        errors = [{'path': '/' + '/'.join(str(x) for x in e.absolute_path), 'message': e.message[:2000]} for e in islice(validator.iter_errors(data), 101)]
        queue = list(data.get('components', [])) if isinstance(data.get('components'), list) else []
        metadata = data.get('metadata', {})
        if isinstance(metadata, dict) and isinstance(metadata.get('component'), dict):
            queue.append(metadata['component'])
        while queue:
            item = queue.pop()
            if not isinstance(item, dict):
                continue
            components.append({k: str(item.get(k, '')) for k in ('name', 'version', 'purl')})
            if isinstance(item.get('components'), list):
                queue.extend(item['components'])
        serial = data.get('serialNumber', '')
        fmt = 'JSON'
    return {'valid': not errors, 'format': fmt, 'version': version, 'serial': serial,
            'errors': errors[:100], 'errorsTruncated': len(errors) > 100,
            'components': components[:500], 'componentCount': len(components)}
