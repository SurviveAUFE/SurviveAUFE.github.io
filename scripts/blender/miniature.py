"""Geometry in local plan coordinates. All walls are built from CCW footprints."""
import math
import bpy

PALETTE = dict(ivory="F4F0E8", glass="0B4F8A", sky="1D6FB8", slate="475569",
               coping="2C3E50", brick="B8533E", brass="CDA765", stone="D5C9B7",
               paving="DDD5C7", asphalt="899399", turf="9CB988", lawn="B0C99B",
               pine="397765", leaf="599663", lime="86AF69", bark="826748",
               water="79C9D4", petal="F190AC", clay="C96D58", pitch="6DA57D",
               court="639B9F", white="FFFAE8", copper="B97F56", floor="CED8D6")
materials = {}


def material(key):
    if key not in materials:
        rgb = bytes.fromhex(PALETTE[key])
        rgba = tuple(((v / 255 + .055) / 1.055) ** 2.4 for v in rgb) + (1,)
        m = bpy.data.materials.new(key)
        m.diffuse_color = rgba
        m.use_nodes = True
        shader = m.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value = rgba
        shader.inputs["Roughness"].default_value = .22 if key in ("sky","glass","water") else .7
        materials[key] = m
    return materials[key]


def rect(x,y,w,d):
    return [(x-w/2,y-d/2),(x+w/2,y-d/2),(x+w/2,y+d/2),(x-w/2,y+d/2)]


def oval(x,y,rx,ry,n=20):
    return [(x+rx*math.cos(i*math.tau/n),y+ry*math.sin(i*math.tau/n)) for i in range(n)]


class Mesh:
    def __init__(self,name):
        self.name,self.verts,self.faces,self.keys = name,[],[],[]

    def face(self,points,key):
        i=len(self.verts)
        self.verts.extend(points)
        self.faces.append(tuple(range(i,i+len(points))))
        self.keys.append(key)

    def slab(self,points,z,h,key):
        top=[(x,y,z+h) for x,y in points]
        self.face(top,key)
        for i,(x,y) in enumerate(points):
            j=(i+1)%len(points)
            self.face([(x,y,z),(*points[j],z),top[j],top[i]],key)

    def box(self,x,y,w,d,z,h,key):
        self.slab(rect(x,y,w,d),z,h,key)

    def finish(self):
        mesh=bpy.data.meshes.new(self.name)
        unique=list(dict.fromkeys(self.verts))
        lookup={v:i for i,v in enumerate(unique)}
        mesh.from_pydata(unique,[],[[lookup[self.verts[i]] for i in f] for f in self.faces])
        keys=list(dict.fromkeys(self.keys))
        for k in keys: mesh.materials.append(material(k))
        for p,k in zip(mesh.polygons,self.keys): p.material_index=keys.index(k)
        mesh.update()
        obj=bpy.data.objects.new(self.name,mesh)
        bpy.context.collection.objects.link(obj)
        return obj


def wing(m,x,y,w,d,n,wall="ivory",z=.16,level=.95):
    h=n*level
    m.box(x,y,w,d,z,h,wall)
    for i in range(n):
        for side in (-1,1):
            yy=y+side*(d/2+.012)
            xx=x+side*(w/2+.012)
            low=z+(i+.24)*level
            high=low+.50*level
            # Individual glazed bays keep the masonry between window openings.
            for j in range(max(1,int(w/1.5))):
                count=max(1,int(w/1.5))
                a=x-w/2+(j+.12)*w/count
                b=a+.76*w/count
                points=[(a,yy,low),(b,yy,low),(b,yy,high),(a,yy,high)]
                m.face(points if side<0 else points[::-1],"glass" if j%4 else "sky")
            points=[(xx,y-d*.35,low),(xx,y+d*.35,low),(xx,y+d*.35,high),(xx,y-d*.35,high)]
            m.face(points if side>0 else points[::-1],"glass")
    m.box(x,y,w+.32,d+.32,z+h,.18,"ivory")
    m.box(x,y,w,d,z+h+.18,.12,"slate")
    roof=z+h+.30
    if wall=="stone":
        # A shallow hipped roof with a short ridge identifies residential rows.
        corners=[(*p,roof) for p in rect(x,y,w,d)]
        left=(x-w*.31,y,roof+.63)
        right=(x+w*.31,y,roof+.63)
        for polygon in ([corners[0],corners[1],right,left],[corners[1],corners[2],right],
                        [corners[2],corners[3],left,right],[corners[3],corners[0],left]):
            m.face(polygon,"copper")
    else:
        m.box(x-w*.19,y+.12*d,w*.31,d*.35,roof,.38,"stone")
        for j in (-1,0,1):
            m.box(x+w*.25,y+j*d*.17,w*.25,d*.14,roof,.12,"glass")
        for side in (-1,1):
            m.box(x,y+side*d*.49,w,.10,roof,.15,"coping")


def pavilion(m,x,y,w,d,n,style):
    if style=="tower":
        for i,(s,f) in enumerate(((1,3),(.81,8),(.66,3))):
            z=.16+(0,3,11)[i]*1.12
            wing(m,x,y,w*s,d*s,f,z=z,level=1.12)
        m.box(x,y-d*.405-.04,3.65,.18,3.52,8.96,"glass")
        for j in range(5):
            m.box(x+(j-2)*.75,y-d*.405-.14,.18,.15,3.52,8.96,"brass")
    elif style in ("library","colonnade"):
        for side in (-1,1):
            wing(m,x+side*w*.311,y,w*.378,d,n-1)
        wing(m,x,y+.14*d,w*.26,d*.7,n)
        m.box(x,y-.17*d,w*.24,d*.12,.16,n*.95+.4,"sky")
        for j in (-1,0,1):
            m.box(x+j*w*.083,y-.24*d,.23,.34,.16,n*.95+.5,"ivory")
        m.box(x,y-.02*d,w*.31,d*.62,n*.95+.59,.33,"brass")
        m.box(x,y+.04*d,w*.25,d*.45,n*.95+.92,.54,"sky")
        for j in range(5):
            m.box(x+(j-2)*w*.052,y+.04*d,.12,d*.50,n*.95+1.46,.14,"ivory")
        m.box(x,y-d*.38,w*.29,d*.32,1.8,.25,"ivory")
        for side in (-1,1): m.box(x+side*w*.12,y-d*.50,.29,.30,.16,1.64,"ivory")
    elif style in ("quad","lab"):
        wing(m,x,y+d*.33,w,d*.34,n)
        for side in ((-1,0,1) if style=="lab" else (-1,1)):
            wing(m,x+side*w*.37,y-d*.17,w*.24,d*.66,n-1)
        if style=="lab":
            for side in (-1,1): wing(m,x+side*w*.21,y-d*.36,w*.16,d*.25,2)
    elif style=="art":
        p=[(-.5,-.35),(.48,-.35),(.5,-.12),(.46,.04),(.34,.12),(.17,.15),
           (.04,.22),(-.06,.42),(-.18,.52),(-.34,.51),(-.45,.39),(-.5,.19)]
        points=[(x+a*w,y+b*d) for a,b in p]
        m.slab(points,.16,3.1,"sky")
        m.slab(points,3.26,.32,"ivory")
        m.slab([(x+(a-x)*.95,y+(b-y)*.95) for a,b in points],3.58,.20,"coping")
        for j in range(9):
            m.box(x+w*(j-4)*.107,y-.352*d,.15,.12,.16,3.1,"stone")
        # A raised inset follows the curved lid rather than obscuring its outline.
        m.slab([(x+(a-x)*.72,y+(b-y)*.72) for a,b in points],3.78,.24,"slate")
        for j in range(14):
            k=x-w*.49+(j+.5)*w*.96/14
            m.box(k,y-.43*d,w*.065,d*.16,.16,.82,"white")
            if j%7 not in (2,6): m.box(k+w*.032,y-.39*d,w*.035,d*.085,.98,.19,"coping")
    elif style in ("gym","hall"):
        wing(m,x,y,w,d,2)
        for i in range(10):
            a,b=i/10,(i+1)/10
            def pt(t,v):
                h=2.8+(2.4*math.sin(math.pi*t) if style=="gym" else 2.1*t)
                return (x+(t-.5)*w,y+v*d,h)
            m.face([pt(a,-.5),pt(b,-.5),pt(b,.5),pt(a,.5)],"slate")
            for v in (-.5,.5):
                aa,bb=pt(a,v),pt(b,v)
                m.face([(aa[0],aa[1],2.54),(bb[0],bb[1],2.54),bb,aa],"ivory")
            for v in (-.48,-.25,0,.25,.47):
                m.face([(u,k,h+.025) for u,k,h in [pt(a,v),pt(b,v),pt(b,v+.018),pt(a,v+.018)]],"stone")
        m.box(x,y-d*.56,w*.53,d*.18,1.7,.25,"ivory")
        for j in (-1,0,1): m.box(x+j*w*.21,y-d*.64,.3,.35,.16,1.54,"brick")
    elif style.startswith("dorm"):
        cols,rows=map(int,style[4:].split("x"))
        for i in range(cols):
            for j in range(rows):
                wing(m,x+w*((i+.5)/cols-.5),y+d*((j+.5)/rows-.5),
                     w/cols*.77,d/rows*.54,n,"stone",level=.78)
    elif style=="gate" or style=="sidegate":
        flip=style=="sidegate"
        def beam(a,width,depth,z,h,mat):
            m.box(x if flip else x+a,y+a if flip else y,depth if flip else width,width if flip else depth,z,h,mat)
        for a in (-w*.42,w*.42):
            beam(a,1.15,1.65,.14,2.8,"stone")
            beam(a,.8,1.35,2.94,.4,"brick")
        beam(0,w,1.35,3.34,.45,"coping")
        beam(0,w*.67,1.39,3.36,.32,"brass")
    else:
        wing(m,x,y,w,d,n,"brick" if style=="dining" else "ivory")
        m.box(x+w*.17,y-d*.52,w*.32,d*.22,.16,1.45,"sky")
        m.box(x+w*.17,y-d*.53,w*.38,d*.24,1.61,.17,"stone")
