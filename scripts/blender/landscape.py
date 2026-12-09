import math
import random
import bpy
from pathlib import Path
from miniature import Mesh, oval, rect


def road_names(east):
    labels=("曹山路","汤和路","迎宾路","东海大道") if east else ("南湖路","宏业路","兰凌路","迎湖路")
    font=bpy.data.fonts.load(str(Path("C:/Windows/Fonts/msyh.ttc")))
    m=Mesh("ENV__road_names")
    for name,(x,y,ang) in zip(labels,[(20,43,0),(-16,-43,0),(-65,17,math.pi/2),(65,-13,math.pi/2)]):
        curve=bpy.data.curves.new(name,"FONT")
        curve.font,curve.body,curve.align_x,curve.align_y=font,name,"CENTER","CENTER"
        curve.size,curve.resolution_u=3.4,2
        obj=bpy.data.objects.new(name,curve)
        bpy.context.collection.objects.link(obj)
        bpy.context.view_layer.update()
        mesh=obj.to_mesh()
        def turn(a,b):
            return x+a*math.cos(ang)-b*math.sin(ang),y+a*math.sin(ang)+b*math.cos(ang)
        m.slab([turn(a,b) for a,b in rect(0,0,len(name)*3.6+1.4,3.35)],.07,.04,"coping")
        for p in mesh.polygons:
            m.face([(*turn(mesh.vertices[i].co.x,mesh.vertices[i].co.y),.12) for i in p.vertices],"white")
        obj.to_mesh_clear()
        bpy.data.objects.remove(obj,do_unlink=True)
    m.finish()


def capsule(x,y,w,d):
    return [(x+s*(w-d)/2+d/2*math.cos(a),y+d/2*math.sin(a))
            for s,start in ((1,-.5),(-1,.5))
            for i in range(13) for a in [(start+i/12)*math.pi]]


def field(m,x,y,w,d):
    for inset,mat,z in [(0,"paving",.14),(.35,"clay",.19),(.65,"white",.22),
                         (.72,"clay",.24),(1.05,"white",.26),(1.12,"clay",.28),
                         (1.54,"pitch",.30)]:
        m.slab(capsule(x,y,w-2*inset,d-2*inset),z,.04,mat)
    pw,pd=w-d*.95,d*.59
    m.box(x,y,pw,pd,.34,.025,"white")
    m.box(x,y,pw-.2,pd-.2,.365,.025,"pitch")
    m.box(x,y,.12,pd,.39,.02,"white")
    for r,key in ((1.06,"white"),(.94,"pitch")):
        m.slab(oval(x,y,r,r,18),.41 if key=="white" else .44,.025,key)
    for s in (-1,1):
        for j in (-1,1): m.box(x+s*(pw/2-.8),y+j*pd*.21,1.6,.11,.4,.02,"white")
        m.box(x+s*(pw/2-1.6),y,.11,pd*.42,.4,.02,"white")
    for j in range(3):
        m.box(x,y+d/2+.24+j*.42,w*.53,.43,.14,.30*(j+1),"stone" if j!=1 else "brick")


def courts(m,x,y,w,d,cols,rows):
    for i in range(cols):
        for j in range(rows):
            cx=x+w*((i+.5)/cols-.5)
            cy=y+d*((j+.5)/rows-.5)
            cw,cd=w/cols*.86,d/rows*.9
            m.box(cx,cy,cw,cd,.15,.07,"clay" if i%2 else "court")
            m.box(cx,cy,cw-.5,cd-.5,.22,.02,"white")
            m.box(cx,cy,cw-.72,cd-.72,.24,.02,"clay" if i%2 else "court")
            m.box(cx,cy,cw-.5,.11,.26,.02,"white")
            m.slab(oval(cx,cy,.5,.5,10),.27,.02,"white")
            m.slab(oval(cx,cy,.39,.39,10),.29,.02,"court")


def pond(m,x,y,w,d,lotus):
    rng=random.Random(9)
    def rim(scale):
        return [(x+w*.5*scale*math.cos(t)*(1+.13*math.sin(3*t)),
                 y+d*.5*scale*math.sin(t)*(1+.08*math.cos(2*t)))
                for i in range(32) for t in [math.tau*i/32]]
    m.slab(rim(1.08),.14,.12,"stone")
    m.slab(rim(1),.26,.05,"water")
    for i in range(32):
        j=(i+1)%32
        m.face([(*rim(1)[i],.39),(*rim(1.08)[i],.39),(*rim(1.08)[j],.39),(*rim(1)[j],.39)],"stone")
    if lotus:
        for i in range(22):
            a=rng.random()*math.tau
            px,py=x+.36*w*math.cos(a)*rng.random(),y+.36*d*math.sin(a)
            m.slab(oval(px,py,.45,.32,7),.31,.05,"leaf")
            if i%3==0:
                for j in range(5):
                    t=j*math.tau/5
                    m.slab(oval(px+.17*math.cos(t),py+.17*math.sin(t),.16,.12,5),.36,.21,"petal")
    else:
        for i in range(13):
            px=x+(i-6)*w*.086
            z=.39+.8*math.sin(i*math.pi/12)
            m.box(px,y,w*.087,1.25,z-.18,.18,"copper")
            if i in (1,6,11): m.box(px,y,.38,1.2,.31,z-.31,"stone")
            for s in (-1,1): m.box(px,y+s*.59,w*.087,.11,z,.33,"ivory")


def chamfer(w,d,c):
    a,b=w/2,d/2
    return [(-a+c,-b),(a-c,-b),(a,-b+c),(a,b-c),(a-c,b),(-a+c,b),(-a,b-c),(-a,-b+c)]


def terrain():
    m=Mesh("ENV__plinth")
    m.face([(*p,-2.5) for p in reversed(chamfer(135,93,3))],"coping")
    for w,d,c,z,h,key in [(135,93,3,-2.5,1,"coping"),(136,94,3,-1.5,.30,"brass"),
                          (136,94,3,-1.2,.95,"stone"),(135,93,3,-.25,.29,"asphalt"),
                          (125,79,2,.04,.10,"lawn")]:
        m.slab(chamfer(w,d,c),z,h,key)
    for x in range(-60,61,5):
        for y in (-43,43): m.box(x,y,2,.13,.04,.025,"white")
    for y in range(-36,37,5):
        for x in (-65,65): m.box(x,y,.13,2,.04,.025,"white")
    m.finish()


def streets(spec):
    m=Mesh("ENV__streets")
    centers={}
    segments=[]
    for width,path in spec:
        for x,y in path:
            if (x,y) not in centers:
                centers[x,y]=len(m.faces)
                m.face([(*p,.202) for p in rect(x,y,width,width)],"asphalt")
        for (x,y),(xx,yy) in zip(path,path[1:]):
            dx,dy=xx-x,yy-y
            length=math.hypot(dx,dy)
            for extra,z,key in ((.45,.16,"paving"),(0,.20,"asphalt")):
                nx,ny=-dy/length*(width/2+extra),dx/length*(width/2+extra)
                p=[(x-nx,y-ny),(xx-nx,yy-ny),(xx+nx,yy+ny),(x+nx,y+ny)]
                m.face([(*v,z) for v in p],key)
            segments.append((x,y,xx,yy,width))
    obj=m.finish()
    return {k:obj.data.polygons[i].center.copy() for k,i in centers.items()},segments


def grove(occupied,segments,seed):
    m=Mesh("ENV__trees")
    rng=random.Random(seed)
    placed=[]
    def grow(x,y):
        if any(abs(x-a)<w/2+1.05 and abs(y-b)<d/2+1.05 for a,b,w,d in occupied): return
        for a,b,c,d,w in segments:
            dx,dy=c-a,d-b
            t=min(1,max(0,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)))
            if math.hypot(x-a-t*dx,y-b-t*dy)<w*.5+1.15: return
        if any((x-a)**2+(y-b)**2<4.7 for a,b in placed): return
        placed.append((x,y))
        r=rng.uniform(.63,1.20)
        m.slab(oval(x,y,.20,.20,3),.14,1.35*r,"bark")
        conifer=rng.random()<.28
        n=4 if conifer else 5
        rings=[(0,.94),(1.12,1.58),(.84,2.48),(0,2.97)]
        if conifer: rings=[(0,.92),(1,1.05),(.52,1.96),(.81,1.97),(0,3.55)]
        key="pine" if conifer else rng.choice(["leaf","lime","leaf"])
        for (ra,za),(rb,zb) in zip(rings,rings[1:]):
            for i in range(n):
                a,b=i*math.tau/n,(i+1)*math.tau/n
                points=[(x+rr*r*math.cos(t),y+rr*r*math.sin(t),.14+z*r)
                        for rr,t,z in [(ra,a,za),(ra,b,za),(rb,b,zb),(rb,a,zb)]]
                m.face(list(dict.fromkeys(points)),key)
    for x in range(-60,62,4):
        for y in (-38,38): grow(x,y)
    for i in range(420):
        grow(rng.uniform(-61,61),rng.uniform(-38,38))
    m.finish()
