"""Runs only in a request-private copy of the legacy engine."""
import sys
from pathlib import Path
engine, yaml_path = sys.argv[1:3]
report_mode = sys.argv[3] if len(sys.argv)>3 else "standard"
sys.path.insert(0, engine)
sys.argv = ['main.py', '-s', 'web', '-f', yaml_path, '--create_image']
import main
from docxtpl import DocxTemplate, InlineImage
from docx.shared import Mm
from PIL import Image
from utils.report_marks import mark_word
from jinja2 import Environment, ChainableUndefined

def render(template, file, context, images=False, page_count=False):
    # Each template gets fresh InlineImages bound to its own document.
    doc=DocxTemplate(template)
    context=dict(context)
    main.get_photo_files(main.global_config['TemplateFile']['Photo'],doc,context)
    if template == main.att1_template:
        for photo in (Path(engine) / 'upload_views').glob('*.jpg'):
            with Image.open(photo) as image:
                max_width = 75 if photo.stem in ('Left','Right') else 150
                height = min(85, max_width * image.height / image.width)
            context[f'Product_{photo.stem}_View'] = InlineImage(doc, str(photo), height=Mm(height))
    doc.render(context, jinja_env=Environment(undefined=ChainableUndefined), autoescape=False)
    mark_word(doc.docx)
    doc.save(file)

main.doc_render=render
main.text=main.global_config['ParametersDetail']
if main.standard_name=='PSTI':main.text.update(main.get_psti_result())
elif main.standard_name=='EN303645':main.load_ics(main.text)
elif main.standard_name=='RED':main.text.update(main.get_red_result(einfo=True))
Path(main.generation_dir).mkdir(parents=True,exist_ok=True)
main.create_docx(main.text,True,report_mode=report_mode)
