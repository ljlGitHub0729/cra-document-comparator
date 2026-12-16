"""Offline CSAF 2.0 schema validation, not full CSAF conformance testing."""
import json
from itertools import islice
from cyclonedx_validator import SCHEMAS

def validate_csaf(raw):
    from jsonschema import Draft7Validator, FormatChecker
    from referencing import Registry, Resource
    def pairs(items):
        result = {}
        for key, value in items:
            if key in result: raise ValueError('JSON 存在重复字段：' + key)
            result[key] = value
        return result
    def invalid(value): raise ValueError('JSON 不允许 ' + value)
    data = json.loads(raw.decode('utf-8-sig'), object_pairs_hook=pairs, parse_constant=invalid)
    if not isinstance(data, dict): raise ValueError('CSAF 顶层必须是 JSON 对象')
    document = data.get('document', {})
    version = document.get('csaf_version') if isinstance(document, dict) else None
    if version is not None and version != '2.0':
        raise ValueError('当前仅支持 CSAF 2.0；此版本未校验，不能判定通过')
    registry = Registry()
    for version_id in ('2.0','3.0','3.1'):
        schema = json.loads((SCHEMAS / f'cvss-v{version_id}.json').read_text())
        registry = registry.with_resource(f'https://www.first.org/cvss/cvss-v{version_id}.json', Resource.from_contents(schema))
    schema = json.loads((SCHEMAS / 'csaf-2.0.schema.json').read_text())
    checker = FormatChecker()
    for fmt, bad in [('date-time','not-a-date'), ('uri','not a uri')]:
        if checker.conforms(bad,fmt): raise ValueError('服务器缺少日期或 URI 格式校验依赖，未执行校验')
    validator = Draft7Validator(schema, registry=registry, format_checker=checker)
    suggestions = {'required':'补充提示中缺少的必填字段。', 'type':'按规则修改数据类型，注意对象、数组和字符串不能混用。', 'enum':'使用规则允许的取值，注意大小写。', 'const':'修改为规范指定的固定值。', 'format':'日期使用带时区的 RFC 3339 格式；URI 使用完整有效地址。', 'pattern':'按提示中的格式规则修改字段值。', 'additionalProperties':'检查字段拼写，并移除规范不允许的字段。', 'minItems':'补充至少一个有效条目。', 'minLength':'填写非空内容。', 'oneOf':'检查结构及版本，须恰好满足一种允许的结构。'}
    found = list(islice(validator.iter_errors(data),101))
    errors = [{'path':'/'+'/'.join(str(p).replace('~','~0').replace('/','~1') for p in e.absolute_path), 'message':e.message, 'suggestion':suggestions.get(e.validator,'根据错误说明调整此字段，并重新校验。')} for e in found[:100]]
    return {'valid':not found,'version':'2.0','errors':errors,'errorsTruncated':len(found)>100,
            'scope':'仅校验 CSAF 2.0 JSON Schema（含 CVSS、日期和 URI 格式）。未执行全部强制语义测试、Profile 专属规则、产品引用一致性或 CVSS 分数重算，不能据此宣称完全符合 CSAF。'}
