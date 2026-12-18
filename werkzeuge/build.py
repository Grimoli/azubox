import json,sys,html
tpl=open(sys.argv[1],encoding='utf-8').read(); p=json.load(open(sys.argv[2],encoding='utf-8'))
s=json.dumps(p,ensure_ascii=False).replace('</','<\\/')
open(sys.argv[3],'w',encoding='utf-8').write(tpl.replace('__PAKET__',s).replace('__TITEL__',html.escape(p['titel'])))
