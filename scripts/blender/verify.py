"""Validate deployed assets using GLB buffer data and independent node ID lists."""
import json
import math
import struct
from pathlib import Path

from PIL import Image

HERE=Path(__file__).resolve().parent
PUBLIC=HERE.parents[1]/"docs/public"
MODELS=PUBLIC/"models"
IDS={
    "east": "library mingde guangxue shensi boya bowen art lab training office1 office2 gym north_canteen south_canteen north_dorms south_dorms track_north track_south minghu plaza gate_south gate_west gate_east",
    "west": "tonghui auditorium library siyuan zhiyuan xingzhi office1 office2 guard canteen1 canteen2 supermarket bath meiyuan jingyuan faculty_dorms faculty_home hospital gym track courts lotus_pond gate_east"
}


def read_meshes(path):
    raw=path.read_bytes()
    magic,version,total,size,kind=struct.unpack_from("<4sIIII",raw)
    assert (magic,version,total,kind)==(b"glTF",2,len(raw),0x4e4f534a)
    doc=json.loads(raw[20:20+size])
    assert not doc.get("images") and not doc.get("extensionsRequired")
    assert not doc["buffers"][0].get("uri")
    binary=memoryview(raw)[28+size:]
    def values(idx):
        a=doc["accessors"][idx]
        view=doc["bufferViews"][a["bufferView"]]
        fmt={5123:"<H",5125:"<I",5121:"<B",5126:"<3f"}[a["componentType"]]
        start=view.get("byteOffset",0)+a.get("byteOffset",0)
        stride=view.get("byteStride",struct.calcsize(fmt))
        return [struct.unpack_from(fmt,binary,start+i*stride) for i in range(a["count"])]
    meshes={}
    tris=0
    road_triangles=[]
    for node in doc["nodes"]:
        assert not {"children","translation","rotation","scale","matrix"}.intersection(node)
        points=[]
        for p in doc["meshes"][node["mesh"]]["primitives"]:
            assert p.get("mode",4)==4
            pos=values(p["attributes"]["POSITION"])
            indices=[v[0] for v in values(p["indices"])]
            points.extend(pos[i] for i in indices)
            tris+=len(indices)//3
            if node["name"]=="ENV__streets":
                road_triangles.extend([pos[j] for j in indices[i:i+3]] for i in range(0,len(indices),3))
        meshes[node["name"]]=points
    return meshes,tris,road_triangles


def bounds(vertices):
    return [[f(col) for col in zip(*vertices)] for f in (min,max)]


def close(a,b):
    return len(a)==len(b) and all(abs(x-y)<.00002 for x,y in zip(a,b))


def on_street(point,tri):
    x,y,z=point
    if not .045<y-max(v[1] for v in tri)<.15: return False
    cross=[]
    for a,b in zip(tri,tri[1:]+tri[:1]):
        cross.append((b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0]))
    return min(cross)>=-.001 or max(cross)<=.001


def check():
    manifest=MODELS/"campus_metadata.json"
    meta=json.loads(manifest.read_text(encoding="utf8"))
    assert meta["version"]==1 and meta["coordinateSystem"]=="gltf-y-up"
    for path in [manifest,*HERE.glob("*.py")]:
        assert not set(path.read_text(encoding="utf8")).intersection(map(chr,(8211,8212)))
    for key,expected in IDS.items():
        path=MODELS/(key+"_campus.glb")
        assert path.stat().st_size<=1200000
        meshes,tris,roads=read_meshes(path)
        c=meta["campuses"][key]
        ids={key+"_"+i for i in expected.split()}
        assert set(c["buildings"])==ids
        assert {k[6:] for k in meshes if k.startswith("BLDG__")}==ids
        for ident,b in c["buildings"].items():
            assert b["id"]==ident and b["nodeName"]=="BLDG__"+ident and b["name"]
            lo,hi=bounds(meshes[b["nodeName"]])
            assert close(lo,b["bounds"]["min"]) and close(hi,b["bounds"]["max"])
            assert close([(x+y)/2 for x,y in zip(lo,hi)],b["center"])
            assert b["labelAnchor"][1]>hi[1] and close(b["cameraTarget"],b["center"])
            assert math.dist(b["cameraPos"],b["center"])>math.dist(lo,hi)
        lo,hi=bounds([v for vs in meshes.values() for v in vs])
        box=c["bounds"]
        assert close(lo,box["min"]) and close(hi,box["max"])
        assert close([b-a for a,b in zip(lo,hi)],box["size"])
        assert close([(a+b)/2 for a,b in zip(lo,hi)],box["center"])
        for name in ("overview","topdown"):
            cam=c["cameras"][name]
            assert cam["fov"]==38 and close(cam["target"],box["center"])
            assert math.dist(cam["position"],cam["target"])>box["size"][0]
        assert len(c["routes"])==(3 if key=="east" else 2)
        for route in c["routes"]:
            assert all(route[k] for k in ("id","name","description","color","points"))
            for a,b in zip(route["points"],route["points"][1:]):
                for i in range(21):
                    p=[x+(y-x)*i/20 for x,y in zip(a,b)]
                    assert any(on_street(p,t) for t in roads), (route["id"],p)
        hero=PUBLIC/"images"/(key+"_campus_3d.webp")
        with Image.open(hero) as im:
            assert im.format=="WEBP" and im.size==(1600,1000) and not im.getexif()
        assert hero.stat().st_size<=240000
        print(key,len(ids),"buildings,",len(meshes),"nodes,",tris,"triangles,",path.stat().st_size,"GLB bytes,",hero.stat().st_size,"WebP bytes")

if __name__=="__main__": check()
