"""Extract car roads from GraphHopper's monaco.osm.gz (OpenStreetMap, ODbL)."""
from collections import Counter, defaultdict
import gzip
import json
import math
from pathlib import Path
import sys
import xml.etree.ElementTree as ET

source = 'https://raw.githubusercontent.com/graphhopper/graphhopper/master/core/files/monaco.osm.gz'
root = ET.parse(gzip.open(sys.argv[1])).getroot()
xy = {}
for node in root.findall('node'):
    x = (float(node.get('lon')) - 7.42) * 80300
    y = (43.74 - float(node.get('lat'))) * 111200
    xy[node.get('id')] = (round(x*.866-y*.5,1),round(x*.5+y*.866,1))
ways, counts, background = [], Counter(), []
for way in root.findall('way'):
    tags = {t.get('k'): t.get('v') for t in way.findall('tag')}
    refs = [p.get('ref') for p in way.findall('nd') if p.get('ref') in xy]
    if len(refs)<2:
        continue
    kind = tags.get('highway','')
    if kind not in ('primary','secondary','primary_link','secondary_link','tertiary','residential','unclassified'):
        if kind or 'building' in tags:
            background.append([xy[i] for i in refs])
        continue
    counts.update(refs)
    ways.append((way.get('id'),refs,tags))

segments = []
adj, rev = defaultdict(set), defaultdict(set)
for way_id, refs, tags in ways:
    start=0
    for j in range(1,len(refs)):
        if j != len(refs)-1 and counts[refs[j]]<2:
            continue
        ids=refs[start:j+1]
        start=j
        direction=tags.get('oneway','yes' if tags.get('junction')=='roundabout' else 'no')
        if direction=='-1':
            ids.reverse()
        u,v=ids[0],ids[-1]
        one=direction in ('yes','1','true','-1')
        adj[u].add(v)
        rev[v].add(u)
        if not one:
            adj[v].add(u)
            rev[u].add(v)
        segments.append((way_id,ids,tags,one))

def reach(graph,start):
    todo, visited=[start],set()
    while todo:
        u=todo.pop()
        if u not in visited:
            visited.add(u)
            todo.extend(graph[u]-visited)
    return visited

left=set(adj)
largest=set()
while left:
    start=min(left)
    component=reach(adj,start)&reach(rev,start)
    if len(component)>len(largest):
        largest=component
    left-=component
nodes=sorted(largest)
idx={n:i for i,n in enumerate(nodes)}
roads=[]
for way_id,ids,tags,one in segments:
    pts=[xy[k] for k in ids]
    if ids[0] not in largest or ids[-1] not in largest:
        background.append(pts)
        continue
    length=sum(math.dist(p,q) for p,q in zip(pts,pts[1:]))
    if length<1:
        continue
    roads.append(dict(u=idx[ids[0]],v=idx[ids[-1]],one=one,way=way_id,points=pts,
                      kind=tags['highway'],name=tags.get('name',''),length=round(length/1000,5),
                      over=tags.get('bridge','no')!='no',tunnel=tags.get('tunnel','no')!='no'))
data=dict(source=source,credit='© OpenStreetMap contributors · ODbL · https://www.openstreetmap.org/copyright',
          nodes=[xy[k] for k in nodes],roads=roads,background=background)
out=Path(__file__).resolve().parents[1]/'交通元胞自动机_同学分享版/源码/07_世界在为我让步/network.json'
out.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
print(len(nodes),len(roads),sum(e['over'] for e in roads),out.stat().st_size)
for axis in zip(*data['nodes']):
    print(min(axis),max(axis))
