"""Run with Blender in background mode from any working directory."""
import json
import math
import struct
import subprocess
import sys
from pathlib import Path

import bpy
from mathutils import Vector

HERE=Path(__file__).resolve().parent
sys.dont_write_bytecode=True
sys.path.insert(0,str(HERE))
from miniature import Mesh, material, materials, oval, pavilion, rect, wing
from landscape import courts, field, grove, pond, streets, terrain, road_names
from plan import EAST, WEST, E_ROADS, W_ROADS, E_ROUTES, W_ROUTES

PUBLIC=HERE.parents[1]/"docs/public"
MODELS=PUBLIC/"models"
ASSETS=HERE.parents[1].with_name("SurviveAUFE-blender-assets")
QA=ASSETS/"renders"
for path in (MODELS,ASSETS,QA): path.mkdir(parents=True,exist_ok=True)


def bounds_from_glb(path):
    data=path.read_bytes()
    doc=json.loads(data[20:20+struct.unpack_from("<I",data,12)[0]])
    bounds={}
    for node in doc["nodes"]:
        assert not set(node).intersection(("matrix","translation","rotation","scale","children"))
        attrs=[doc["accessors"][p["attributes"]["POSITION"]] for p in doc["meshes"][node["mesh"]]["primitives"]]
        bounds[node["name"]]=[Vector([f(a[k][i] for a in attrs) for i in range(3)])
                               for k,f in (("min",min),("max",max))]
    return bounds


def coordinates(v):
    return [round(n,5) for n in v]


def gltf(v):
    return Vector((v.x,v.z,-v.y))


def pose(target,direction,distance):
    return dict(position=coordinates(target+Vector(direction).normalized()*distance),
                target=coordinates(target),fov=38)


def metadata(key,names,road_points):
    boxes=bounds_from_glb(MODELS/(key+"_campus.glb"))
    lo,hi=[Vector([f(box[s][i] for box in boxes.values()) for i in range(3)])
           for s,f in enumerate((min,max))]
    mid=(lo+hi)/2
    size=hi-lo
    cameras={k:pose(mid,v,size.x*factor) for k,v,factor in
             [("overview",(.22,.76,1),1.48),("topdown",(0,1,.012),1.16)]}
    buildings={}
    for ident,name in names.items():
        node="BLDG__"+ident
        a,b=boxes[node]
        c=(a+b)/2
        extent=b-a
        buildings[ident]=dict(id=ident,nodeName=node,name=name,bounds=dict(min=coordinates(a),max=coordinates(b)),
                              center=coordinates(c),labelAnchor=coordinates((c.x,b.y+.75,c.z)),
                              cameraPos=pose(c,(.48,.72,1),extent.length*1.8)["position"],cameraTarget=coordinates(c))
    routes=[]
    for ident,name,desc,color,path in E_ROUTES if key=="east" else W_ROUTES:
        routes.append(dict(id=key+"_"+ident,name=name,description=desc,color=color,
                           points=[coordinates(gltf(road_points[p])+Vector((0,.09,0))) for p in path]))
    east=key=="east"
    return dict(name="龙湖东校区" if east else "龙湖西校区",address="曹山路962号" if east else "宏业路255号",
                bounds=dict(min=coordinates(lo),max=coordinates(hi),center=coordinates(mid),size=coordinates(size)),
                cameras=cameras,buildings=buildings,routes=routes)


def assemble(key):
    east=key=="east"
    terrain()
    centers,segments=streets(E_ROADS if east else W_ROADS)
    names={}
    occupied=[]
    aprons=Mesh("ENV__forecourts")
    for row in (EAST if east else WEST).strip().splitlines():
        ident,name,*dims,style=row.split()
        x,y,w,d,n=map(int,dims)
        ident=key+"_"+ident
        names[ident]=name
        m=Mesh("BLDG__"+ident)
        occupied.append((x,y,w,d))
        if ident=="west_faculty_dorms":
            occupied.pop()
            for cx,width,count in [(-31,59,8),(14,17,2)]:
                pavilion(m,cx,y,width,d,n,"dorm%dx1"%count)
                occupied.append((cx,y,width,d))
        elif ident=="east_north_dorms":
            occupied.pop()
            for cx,cy,cols,rows,width,depth in [(37,11,2,3,14,18),(55,12,2,3,13,17),
                                                 (54,-15,2,2,12,12),(37,-33,2,2,14,12),(55,-33,2,2,12,12)]:
                pavilion(m,cx,cy,width,depth,n,"dorm%dx%d"%(cols,rows))
                occupied.append((cx,cy,width,depth))
        elif style=="track":
            field(m,x,y,w,d)
            for cx,cy,cw,cd,cols in ([(25,31,9,10,2)] if ident=="east_track_north" else
                                     [(8,-33,29,10,5)] if east else [(32,7,9,7,2)]):
                courts(m,cx,cy,cw,cd,cols,2)
                occupied.append((cx,cy,cw,cd))
        elif style=="courts": courts(m,x,y,w,d,3,2)
        elif style in ("lake","lotus"): pond(m,x,y,w,d,style=="lotus")
        elif style=="plaza":
            for i in range(12):
                for j in range(2):
                    m.box(x+w*((i+.5)/12-.5),y+(j-.5)*d*.51,w/12-.04,d*.49,.14,.07,"paving" if i%3 else "stone")
            for i in range(3): m.box(x,y+3.6,4-i*.5,1.8-i*.3,.21+i*.18,.18,"stone")
            m.box(x,y+3.6,.12,.12,.75,3.4,"brass")
            m.box(x+.48,y+3.6,.94,.04,3.52,.6,"brick")
        else:
            pavilion(m,x,y,w,d,n,style)
            if style not in ("gate","sidegate") and not style.startswith("dorm"):
                aprons.box(x,y,w+1.1,d+1.25,.14,.02,"paving")
            if ident=="west_hospital":
                m.box(x,y-d/2-.04,1.6,.09,.96,.42,"brick")
                m.box(x,y-d/2-.05,.42,.10,.38,1.58,"brick")
        m.finish()
    aprons.finish()
    road_names(east)
    detail=Mesh("ENV__gardens")
    for x,y,rx,ry in ([(-52,13,5,4),(-2,-12,4,6)] if east else [(-43,13,14,7),(-54,-15,5,8),(10,-16,4,3)]):
        for s,z,h,mat in [(1,.14,.06,"turf"),(.77,.20,.04,"paving"),(.66,.24,.06,"turf")]:
            detail.slab(oval(x,y,rx*s,ry*s,24),z,h,mat)
        for j in (-1,1): detail.box(x+j*rx*.84,y,.48,2,.20,.48,"copper")
    crossings=[(-64,0,True),(-9,42,False),(47,-42,False)] if east else [(3,-42,False),(3,4,False),(25,-26,False)]
    for x,y,side in crossings:
        for i in range(-3,4):
            detail.box(x if side else x+i*.58,y+i*.58 if side else y,2.1 if side else .32,.32 if side else 2.1,.205,.02,"white")
    detail.finish()
    grove(occupied,segments,13 if east else 31)
    bpy.ops.export_scene.gltf(filepath=str(MODELS/(key+"_campus.glb")),export_format="GLB",
                              export_yup=True,export_draco_mesh_compression_enable=False,
                              export_meshopt_compression_enable=True,
                              export_texcoords=False,export_animations=False,export_normals=False)
    return metadata(key,names,centers)


def studio(key,meta):
    scene=bpy.context.scene
    scene.render.engine="CYCLES"
    prefs=bpy.context.preferences.addons["cycles"].preferences
    prefs.refresh_devices()
    if any(dev.type=="OPTIX" for dev in prefs.devices):
        prefs.compute_device_type="OPTIX"
        for dev in prefs.devices: dev.use=dev.type=="OPTIX"
        scene.cycles.device="GPU"
    else:
        scene.cycles.device="CPU"
    scene.cycles.samples=20
    scene.cycles.use_denoising=True
    scene.world=bpy.data.worlds.new("Daylight")
    scene.world.use_nodes=True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.79,.88,1,1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value=.95
    scene.view_settings.view_transform="AgX"
    scene.view_settings.look="AgX - Medium High Contrast"
    scene.view_settings.exposure=.25
    m=Mesh("Studio floor")
    m.face([(*p,-2.52) for p in rect(0,0,4000,4000)],"floor")
    m.finish()
    bpy.ops.object.light_add(type="SUN")
    sun=bpy.context.object
    sun.rotation_euler=(math.radians(34),math.radians(-29),-.24)
    sun.data.energy=3
    sun.data.angle=.16
    bpy.ops.object.camera_add()
    cam=bpy.context.object
    scene.camera=cam
    cam.data.type="ORTHO"
    cam.data.clip_end=600
    scene.render.image_settings.file_format="PNG"
    def aim(direction,target,width):
        v=Vector(direction).normalized()
        cam.location=Vector(target)+v*180
        cam.rotation_euler=(-v).to_track_quat("-Z","Y").to_euler()
        cam.data.ortho_scale=width
    for view,dir,target,width in [
        ("overview",(.18,-1,.79),(0,0,1),162),
        ("topdown",(0,-.02,1),(0,0,1),158),
        ("back_oblique",(-.38,1,.87),(0,0,1),175),
        ("landmarks",(.30,-1,.8),(-5,-1,2) if key=="east" else (-3,-16,4),78)]:
        aim(dir,target,width)
        scene.render.resolution_x,scene.render.resolution_y=(1600,1000) if view=="overview" else (1280,800)
        scene.render.resolution_percentage=100
        out=QA/(key+"_"+view+".png")
        scene.render.filepath=str(out)
        if view=="overview":
            bpy.context.preferences.filepaths.save_version=0
            bpy.ops.wm.save_as_mainfile(filepath=str(ASSETS/(key+"_campus.blend")),compress=True)
        bpy.ops.render.render(write_still=True)
    subprocess.run(["python",str(HERE/"poster.py"),str(QA/(key+"_overview.png")),str(PUBLIC/"images"/(key+"_campus_3d.webp"))],check=True)


data=dict(version=1,coordinateSystem="gltf-y-up",campuses={})
for key in ("east","west"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    materials.clear()
    data["campuses"][key]=assemble(key)
    studio(key,data["campuses"][key])
(MODELS/"campus_metadata.json").write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding="utf-8")
