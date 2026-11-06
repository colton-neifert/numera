"""Numeria Run 180 original sculpted cartoon adventurer; local art authoring only.
Blender -b -t 4 --python scripts/author-hero-smooth.py
No source art or Third-party IP; 14 existing animation anchors retained.
"""
import bpy, math, os, json
from mathutils import Vector
root='/workspace/numera'
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
colors={'skin':'#dfa06e','cheek':'#dc8d70','hair':'#bf8836','hairTop':'#ddae5a','ink':'#32241c','cream':'#f3dbb2','tunic':'#3e7445','cape':'#774b37','pants':'#55616a','boot':'#49392e','gold':'#d6ad56','mouth':'#945749'}
mats={}
for name,h in colors.items():
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=tuple((int(h[i:i+2],16)/255)**2.2 for i in (1,3,5))+(1,);p.inputs['Roughness'].default_value=.87;p.inputs['Specular IOR Level'].default_value=.16;mats[name]=m
names=['torso','head','armL','armR','foreL','foreR','handL','handR','thighL','thighR','shinL','shinR','bootL','bootR']
anchors={'foreL':None,'foreR':None}
for name in names:
 anchors[name]=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(anchors[name])
def sel(o):
 bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o

def finish(o,name,mat,part):
 o.name=name;o.parent=anchors.get(part, part) if isinstance(anchors.get(part, part), bpy.types.Object) else bpy.data.objects[part];o.data.materials.append(mats[mat]);sel(o)
 for p in o.data.polygons:p.use_smooth=True
 return o

def ell(name,p,r,mat,part,segments=12,rings=8,rot=(0,0,0)):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,location=(p[0],-p[2],p[1]));o=bpy.context.object;o.scale=r;o.rotation_euler=rot;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 return finish(o,name,mat,part)
def tube(name,rings,mat,part,seg=16,sub=1):
 # xcenter, y, zcenter, width, depth
 vs=[]
 for y,x,z,w,d in rings:
  for i in range(seg):
   a=math.tau*i/seg;vs.append((x+w*math.cos(a),-(z+d*math.sin(a)),y))
 fs=[]
 for j in range(len(rings)-1):
  for i in range(seg):a=j*seg+i;b=j*seg+(i+1)%seg;fs.append((a,a+seg,b+seg,b))
 for j,y in [(0,rings[0][1]),(len(rings)-1,rings[-1][1])]:
  y,x,_,_,_=rings[j];c=len(vs);vs.append((x,-z,y))
  for i in range(seg):
   a=j*seg+i;b=j*seg+(i+1)%seg;fs.append((c,b,a) if j==0 else (c,a,b))
 me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);finish(o,name,mat,part)
 if sub:s=o.modifiers.new('rounded tailoring','SUBSURF');s.levels=sub;bpy.ops.object.modifier_apply(modifier=s.name)
 return o
def ribbon(name,pts,width,mat,part,depth=.004):
 # Flat strips deliberately lie a hair under the curved skin, for painted cartoon eyes.
 vs=[]
 for x,y,z in pts:
  dy=-depth/2
  vs.extend([(x-width/2,-(z+dy),y),(x+width/2,-(z+dy),y)])
 me=bpy.data.meshes.new(name);me.from_pydata(vs,[],[(i*2,i*2+1,i*2+3,i*2+2) for i in range(len(pts)-1)]);me.update();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);finish(o,name,mat,part)
 return o
def box(name,p,s,mat,part,bevel=.025):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(p[0],-p[2],p[1]));o=bpy.context.object;o.scale=[s[0],s[2],s[1]];bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);m=o.modifiers.new('rounded edges','BEVEL');m.width=bevel;m.segments=2;m=o.modifiers.new('smooth corner','SUBSURF');m.levels=1;bpy.ops.object.modifier_apply(modifier=m.name);bpy.ops.object.modifier_apply(modifier=list(o.modifiers)[0].name) if list(o.modifiers) else None;return finish(o,name,mat,part)
def rope(name,ps,r,mat,part,bevel=1):
 c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=4;c.bevel_depth=r;c.bevel_resolution=bevel;s=c.splines.new('BEZIER');s.bezier_points.add(len(ps)-1)
 for p,v in zip(s.bezier_points,ps):p.co=(v[0],-v[2],v[1]);p.handle_left_type='AUTO';p.handle_right_type='AUTO'
 o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);o.data.materials.append(mats[mat]);sel(o);bpy.ops.object.convert(target='MESH');return o
# Single sculpted torso, blouse and neck merge into one skin/soft cloth silhouette.
tube('tunic',[(-.16,.158,0,.181,.121),(-.13,.178,0,.187,.128),(.12,.155,0,.225,.145),(.34,.145,0,.26,.146),(.445,.08,0,.183,.103),(.465,0,0,.071,.063)],'tunic','torso',12,1)
tube('neck',[(.415,0,0,.061,.059),(.48,0,-.007,.07,.061),(.57,0,-.008,.068,.062)],'skin','torso',12,1)
# Large tucked raglan sleeves reach shoulder AND upper arm, no white ball at the outside.
for s,part,forepart,handpart in [(-1,'armL','foreL','handL'),(1,'armR','foreR','handR')]:
 tube('continuous sleeve '+part,[(-.225,.01*s,0,.053,.051),(-.185,.045*s,0,.069,.06),(-.10,.065*s,-.008,.078,.073),(-.02,-.018*s,-.008,.079,.074),(.020,-.110*s,-.005,.085,.07),(.045,-.19*s,-.006,.042,.047)],'tunic',part,12,1)
 tube('lower sleeve '+part,[(.035,0,0,.053,.052),(-.11,0,0,.048,.044),(-.235,0,.004,.038,.034),(-.248,0,.005,.043,.036)],'cream',forepart,14,1)
 tube('round cuff '+part,[(-.160,0,.005,.042,.036),(-.198,0,.005,.051,.04),(-.229,0,.005,.044,.038)],'boot',forepart,12,1)
 ell('soft hand '+part,(0,-.03,.002),(.039,.067,.028),'skin',handpart,14,10)
 ell('thumb '+part,(s*.032,-.022,-.015),(.016,.036,.020),'skin',handpart,12,8)
# Continuous trouser legs, intended to tuck into rounded boots.
for part in ['L','R']:
 tube('trouser upper '+part,[(.055,0,0,.091,.088),(-.09,0,0,.094,.087),(-.24,0,-.005,.074,.068),(-.349,0,-.005,.069,.063)],'pants','thigh'+part,12,1)
 tube('trouser lower '+part,[(.036,0,-.005,.078,.068),(-.12,0,-.007,.072,.063),(-.25,0,-.012,.059,.052),(-.328,0,-.018,.048,.046)],'pants','shin'+part,12,1)
 tube('boot tucked leg '+part,[(.077,0,-.025,.080,.062),(.023,0,-.026,.07,.061),(-.09,0,-.033,.060,.055),(-.19,0,-.047,.054,.05),(-.27,0,-.068,.077,.08),(-.315,0,-.125,.079,.146)],'boot','boot'+part,12,1)
 tube('boot cuff '+part,[(.039,0,-.025,.078,.071),(.058,0,-.025,.084,.071),(.080,0,-.025,.074,.065)],'boot','boot'+part,12,1)
tube('belt',[(-.035,.162,0,.188,.126),(.012,.162,0,.185,.125)],'boot','torso',14,0)
box('small buckle',(0,-.008,-.129),(.059,.048,.016),'gold','torso',.008)
vs=[];fs=[];N=18;R=5
for j in range(R):
 t=j/(R-1)
 for i in range(N+1):
  a=math.radians(-116+232*i/N);w=.171+.135*(t**.8);d=.096+.067*t+.009*math.cos(i*math.pi/3)
  vs.append((math.sin(a)*w,-(math.cos(a)*d+.062),.414-.905*t+.022*math.cos(a)*t))
for j in range(R-1):
 for i in range(N):v=j*(N+1)+i;fs.append((v,v+1,v+N+2,v+N+1))
me=bpy.data.meshes.new('cape');me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new('cape',me);bpy.context.collection.objects.link(o);finish(o,'cape','cape','torso');sub=o.modifiers.new('soft pleats','SUBSURF');sub.levels=1;bpy.ops.object.modifier_apply(modifier=sub.name)
ell('folded hood',(0,.415,.163),(.106,.034,.067),'cape','torso')
tube('face',[(.52,0,-.015,.068,.069),(.57,0,-.018,.117,.106),(.652,0,-.015,.157,.131),(.735,0,0,.175,.145),(.833,0,.013,.158,.134),(.905,0,.025,.102,.093),(.939,0,.026,.024,.025)],'skin','head',18,1)
for sd in [-1,1]:
 ell('ear',(.163*sd,.682,.010),(.026,.043,.020),'skin','head')
 ell('inner ear',(.183*sd,.692,-.015),(.012,.029,.006),'cheek','head',10,6)
 ell('painted white eye',(sd*.066,.701,-.124),(.035,.036,.003),'cream','head',16,8,rot=(0,0,0))
 ell('painted iris',(sd*.066,.700,-.131),(.015,.022,.0017),'ink','head',12,8)
 ell('eye glint',(sd*.061,.714,-.133),(.004,.005,.0008),'cream','head',8,6)
 rope('soft brow',[(sd*.044,.760,-.126),(sd*.068,.775,-.131),(sd*.105,.756,-.115)],.005,'hair','head')
ell('nose',(0,.641,-.133),(.019,.025,.016),'skin','head')
rope('small smile',[(-.026,.586,-.091),(-.011,.576,-.102),(.01,.578,-.102),(.027,.590,-.092)],.003,'mouth','head')
ell('hair cap',(0,.882,.041),(.179,.106,.141),'hairTop','head')
for k,arr in enumerate([
 [(-.154,.865,-.018,.058,.048),(-.091,.928,-.064,.077,.040),(-.019,.887,-.107,.067,.030),(.058,.809,-.118,.052,.020),(.072,.758,-.107,.006,.004)],
 [(.025,.939,-.04,.053,.034),(.104,.911,-.043,.068,.040),(.154,.839,-.051,.057,.045),(.134,.746,-.060,.016,.025)],
 [(-.15,.875,.043,.045,.045),(-.177,.777,.045,.032,.042),(-.152,.675,.056,.018,.023)]
]):
 tube('swept hair '+str(k),[(y,x,z,w,d)for x,y,z,w,d in arr],'hairTop' if k==0 else 'hair','head',10,1)
for sd in [-1,1]:
 tube('side hair',[(sd*.143,.859,.081,.045,.05),(sd*.165,.788,.08,.031,.043),(sd*.142,.673,.062,.009,.02)],'hair','head',12,1)
# Directly combine every authored primitive in each region's local coordinates.
# No Blender join is used, so no geometry can inherit another primitive's transform.
from mathutils import Vector
local={"armL":Vector((-.228,.415,.010)),"armR":Vector((.228,.415,.010)),"thighL":Vector((-.144,.566,0)),"thighR":Vector((.144,.566,0))}
buckets={}
for o in bpy.data.objects:
 if o.type not in {'MESH','CURVE'}:continue
 region=o.parent.name if o.parent else 'head'
 me=o.to_mesh() if o.type=='CURVE' else o.data
 if not me:continue
 key=(region,me.materials[0].name if me.materials else 'skin')
 entry=buckets.setdefault(key,([],[]));base=len(entry[0]);transform=o.matrix_world
 for v in me.vertices:entry[0].append(tuple(transform@v.co-local.get(region,Vector())))
 for face in me.polygons:entry[1].append(tuple(base+x for x in face.vertices))
 if o.type=='CURVE':o.to_mesh_clear()
for o in list(bpy.data.objects):bpy.data.objects.remove(o,do_unlink=True)
tris=0
for (region,mat),(vertices,faces) in buckets.items():
 me=bpy.data.meshes.new(region+'_'+mat);me.from_pydata(vertices,[],faces);me.materials.append(bpy.data.materials[mat]);me.update()
 obj=bpy.data.objects.new(region+'_'+mat,me);bpy.context.collection.objects.link(obj);obj['region']=region
 import bmesh
 bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(me);bm.free()
 for f in me.polygons:f.use_smooth=True
 bpy.context.view_layer.objects.active=obj;obj.select_set(True)
 dec=obj.modifiers.new('region budget','DECIMATE');dec.ratio=.68;bpy.ops.object.modifier_apply(modifier=dec.name)
 obj.select_set(False)
 tris+=sum(len(f.vertices)-2 for f in me.polygons)
frames={name:bpy.data.objects.new(name,None)for name in names}
for f in frames.values():bpy.context.collection.objects.link(f)
for o in list(bpy.context.scene.objects):
 if o.type=='MESH':o.parent=frames[o['region']];o.matrix_parent_inverse.identity();o.location=(0,0,0);o.rotation_euler=(0,0,0);o.scale=(1,1,1)
print('HERO_TRIANGLES',tris,'MESH_DRAWS',len(buckets),'REGIONS',len(names),flush=True)
assert tris<10000,tris
bpy.ops.export_scene.gltf(filepath=root+'/public/game/hero-smooth.glb',export_format='GLB',export_yup=True,export_animations=False,export_extras=True)
with open(root+'/screenshots/run180/cartoon/lowpoly-stats.json','w')as f:json.dump({'triangles':tris,'draws':len(buckets),'regions':names},f)
print('DONE',root+'/public/game/hero-smooth.glb',flush=True)
