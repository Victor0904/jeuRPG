import sys,json,struct
for f in sys.argv[1:]:
    b=open(f,'rb').read()
    j=json.loads(b[20:20+struct.unpack('<I',b[12:16])[0]]) if b[:4]==b'glTF' else json.loads(b)
    acc=j.get('accessors',[])
    tri=sum(acc[p['indices']]['count']//3 for m in j.get('meshes',[]) for p in m['primitives'] if 'indices' in p)
    print(f.split('/')[-1],'| tris',tri,'| joints',[len(s['joints']) for s in j.get('skins',[])],'| mats',[m.get('name') for m in j.get('materials',[])],'| anims',len(j.get('animations',[])),sorted(a.get('name','') for a in j.get('animations',[])))
