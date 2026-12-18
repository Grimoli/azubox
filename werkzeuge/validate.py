import json,re,sys,collections
for f in sys.argv[1:]:
  p=json.load(open(f)); anl={a['id'] for a in p.get('anlagen',[])}
  ids=set();tot=0;pos=collections.Counter()
  for s in p['abschnitte']:
    for r in s.get('anlagen',[]): assert r in anl
    for a in s['aufgaben']:
      assert a['id'] not in ids,a['id']; ids.add(a['id']); tot+=a.get('punkte',1)
      for r in a.get('anlagen',[]): assert r in anl
      t=a['typ']
      if t=='einfachauswahl': assert a['loesung'] in {o['id'] for o in a['optionen']}; pos[a['loesung']]+=1
      if t=='mehrfachauswahl': assert set(a['loesung'])<= {o['id'] for o in a['optionen']}
      if t=='zuordnung': assert set(a['loesung'])=={l['id'] for l in a['links']} and set(a['loesung'].values())<={r['id'] for r in a['rechts']}
      if t=='reihenfolge': assert sorted(a['loesung'])==sorted(e['id'] for e in a['elemente'])
      if t=='lueckentext':
        assert set(re.findall(r'\{\{(\w+)\}\}',a['text']))==set(a['luecken'])
        for l in a['luecken'].values(): assert l['loesung'] in l['optionen']
      if t=='offen': assert sum(k['punkte'] for k in a['kriterien'])==a['punkte']
  print(f.split('/')[-1],"OK",len(ids),"Aufgaben",tot,"Punkte",dict(sorted(pos.items())))
