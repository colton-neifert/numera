"""Run 179: original smooth adventurer, intentionally NOT concept fidelity work.
Blender -b -t 4 --python scripts/author-hero-smooth.py.Structured joint-local pieces with subdivided ellipsoid/loft forms. Cheap smooth shading.
No copied source art, no saved look, no hat, no weapon geometry (runtime handles swords).
"""
import bpy,math,os,json
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
base='/workspace/numera'
C={'skin':'#e9bb94','skinShade':'#d99c79','lip':'#b26d5e','hair':'#d5ac53','hairLight':'#e0bf6b','hairDark':'#b98e3c','eyeWhite':'#fff7e7','iris':'#5d4229','pupil':'#231c17','cream':'#f0e3cb','tunic':'#526347','cape':'#654a38','cloth':'#573f2e','leather':'#5a3e2b','gold':'#d6b25e'}
mats={}
for k,h in C.items():
 m=bpy.data.materials.new(k);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=tuple(int(h.lstrip('#')[i:i+2],16)/255 for i in (0,2,4))+(1,);p.inputs['Roughness'].default_value=.82;p.inputs['Specular IOR Level'].default_value=.18
 mats[k]=m
for n in ['torso','head','armL','armR','foreL','foreR','handL','handR','thighL','thighR','shinL','shinR','bootL','bootR']:
 e=bpy.data.objects.new(n,None);bpy.context.collection.objects.link(e)
def active(o):
 bpy.ops.object.select_all(action='DESELECT')
 o.select_set(True);bpy.context.view_layer.objects.active=o
 return o

def finish(o,n,k,part):
 o.name=n;o.parent=bpy.data.objects[part];o.data.materials.append(mats[k])
 if o.type=='MESH':
  active(o)
  for m in list(o.modifiers):bpy.ops.object.modifier_apply(modifier=m.name)
  return o
# Blender axes: x sideways, -Y forward, Z up. Reciever input y up / -z forward.
def ell(n,p,s,k,part,seg=24,rings=16,rot=(0,0,0)):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=rings,location=(p[0],-p[2],p[1]))
 o=bpy.context.object;o.scale=s;o.rotation_euler=rot;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 return finish(o,n,k,part)
def box(n,p,s,k,part,bev=.045):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(p[0],-p[2],p[1]));o=bpy.context.object;o.scale=(s[0],s[2],s[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('soft tailored edges','BEVEL');mod.width=bev;mod.segments=3
 bpy.ops.object.modifier_add(type='SUBSURF');o.modifiers[-1].levels=1
 for mod in list(o.modifiers):bpy.ops.object.modifier_apply(modifier=mod.name)
 return finish(o,n,k,part)
def loft(n,rings,part,k,seg=24,depth=.9):
 # y,w,d,z
 vs=[]
 for y,w,d,z in rings:
  for i in range(seg):
   a=math.tau*i/seg;vs.append((math.cos(a)*w,-(z+math.sin(a)*d*depth),y))
 fs=[]
 for r in range(len(rings)-1):
  for i in range(seg):a=r*seg+i;b=r*seg+(i+1)%seg;fs.append((a,b,b+seg,a+seg))
 fs+=[list(reversed(range(seg))),list(range((len(rings)-1)*seg,len(rings)*seg))]
 me=bpy.data.meshes.new(n);me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new(n,me);bpy.context.collection.objects.link(o);o.parent=bpy.data.objects[part]
 active(o)
 sub=o.modifiers.new('smooth silhouette','SUBSURF');sub.levels=2;bpy.ops.object.modifier_apply(modifier=sub.name)
 o.data.materials.append(mats[k]);return o
def rope(n,pts,r,k,part):
 cu=bpy.data.curves.new(n,'CURVE');cu.dimensions='3D';cu.resolution_u=8;cu.bevel_depth=r;cu.bevel_resolution=3
 sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(pts)-1)
 for p,co in zip(sp.bezier_points,pts):p.co=(co[0],-co[2],co[1]);p.handle_left_type='AUTO';p.handle_right_type='AUTO'
 o=bpy.data.objects.new(n,cu);bpy.context.collection.objects.link(o);o.parent=bpy.data.objects[part];o.data.materials.append(mats[k]);bpy.context.view_layer.objects.active=o;bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.ops.object.convert(target='MESH')
 for p in o.data.polygons:p.use_smooth=True
 return o
# Neck and long torso, covered shoulders under shirt. Narrow waist with an adventurer's clean silhouette.
loft('olive tunic', [(-.16,.179,.112,0),(-.077,.174,.117,0),(.12,.197,.13,0),(.25,.225,.125,0),(.44,.186,.108,0),(.47,.128,.082,0)],'torso','tunic',depth=1)
loft('shirt collar',[(.39,.102,.090,0),(.46,.079,.074,0),(.495,.065,.062,0)],'torso','cream',depth=1)
ell('neck',(0,.52,0),(.075,.100,.080),'skin','torso')
# Olive V lapels and cream undershirt sit in front (-z).
meshpts=[(-.104,.456,-.088),(-.022,.369,-.128),(-.12,.335,-.127),(-.154,.468,-.042),(.104,.456,-.088),(.022,.369,-.128),(.12,.335,-.127),(.154,.468,-.042)]
me=bpy.data.meshes.new('neck lapels');me.from_pydata([(x,-z,y)for x,y,z in meshpts],[],[(0,1,2,3),(4,7,6,5)]);me.update();o=bpy.data.objects.new('olive front lapels',me);bpy.context.collection.objects.link(o);o.parent=bpy.data.objects['torso'];o.data.materials.append(mats['cream'])
for p in me.polygons:p.use_smooth=True
# Continuous leather belt and softly rounded buckle.
loft('belt',[(-.047,.177,.127,0),(.004,.181,.13,0),(.024,.175,.129,0)],'torso','leather',depth=1)
box('gold buckle',(0,-.023,-.135),(.070,.066,.011),'gold','torso',.012)
box('belt tongue',(0,-.023,-.145),(.025,.030,.009),'leather','torso',.008)
rope('belt tail',[(.07,-.05,-.131),(.07,-.11,-.145),(.045,-.19,-.146)],.016,'leather','torso')
# Pendant gold compass-star on brown cord.
rope('necklace',[(-.06,.459,-.066),(0,.294,-.131),(.06,.459,-.066)],.005,'leather','torso')
vs=[]
for i in range(16):
 a=i*math.tau/16;r=.037 if i%2==0 else .014;vs.append((math.cos(a)*r,-(-.144),(.286+math.sin(a)*r)))
me=bpy.data.meshes.new('compass pendant');me.from_pydata(vs,[],[tuple(range(16))]);me.update();o=bpy.data.objects.new('compass pendant',me);bpy.context.collection.objects.link(o);o.parent=bpy.data.objects['torso'];o.data.materials.append(mats['gold'])
bevel=o.modifiers.new('soft gold rim','SOLIDIFY');bevel.thickness=.008;bevel=o.modifiers.new('polished rim','BEVEL');bevel.width=.004;bevel.segments=3
# Cape as a smooth draped annular sheet, open in front, wider lower hem. Neck hood is a loop off the back.
vs=[];fs=[];N=28;R=8
for j in range(R):
 t=j/(R-1)
 for i in range(N+1):
  a=math.radians(-128+256*i/N);w=.17+(t**.8)*.185;d=.105+t*.06;y=.425-t*.87;fold=(.008+.013*t)*math.cos(a*5+t*1.4);x=math.sin(a)*(w+fold);z=math.cos(a)*(d+fold)+.04
  # higher shoulder neckline; cloth falls to knee without cardboard rectangular corners
  y+=.035*math.cos(a*2)*(1-t)
  vs.append((x,-z,y))
for j in range(R-1):
 for i in range(N):v=j*(N+1)+i;fs.append((v,v+1,v+N+2,v+N+1))
me=bpy.data.meshes.new('continuous cape');me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new('flowing hooded cape',me);bpy.context.collection.objects.link(o);o.parent=bpy.data.objects['torso'];o.data.materials.append(mats['cape'])
for p in me.polygons:p.use_smooth=True
sub=o.modifiers.new('soft cloth drape','SUBSURF');sub.levels=2;bpy.ops.object.modifier_apply(modifier=sub.name)
so=o.modifiers.new('sewn thickness','SOLIDIFY');so.thickness=.007
# Hood laid down around nape, not a tall angular cap.
ell('soft folded hood',(0,.470,.095),(.145,.050,.081),'cape','torso',32,20,rot=(-.1,0,0))
ell('hood opening',(0,.486,.040),(.098,.026,.024),'cloth','torso',24,16)
# Head: a tapered oval rather than cuboid rings, a small neck-to-cheek transition and a friendly small nose.
loft('rounded head',[(.58,.068,.064,-.018),(.637,.094,.086,-.007),(.700,.136,.115,.018),(.768,.153,.132,.03),(.828,.155,.133,.04),(.899,.115,.10,.045),(.928,.048,.045,.05)],'head','skin',24,depth=1)
ell('nose',(0,.706,-.103),(.015,.026,.038),'skin','head',20,12)
ell('nose tip',(0,.699,-.130),(.016,.014,.011),'skin','head',16,12)
# Modest ears; soft pointed shape with a tip made from scaling, not an exposed triangle.
for sd in[-1,1]:
 e=ell('soft ear',(sd*.158,.781,.06),(.031,.048,.023),'skin','head',20,16,rot=(0,sd*.14,sd*.3))
 ell('ear inset',(sd*.172,.785,.04),(.014,.029,.010),'skinShade','head',16,12)
 # Brown iris on oval sclera, projected atop face surface. Smooth ellipsoids keep app-friendly expression.
 ell('eye almond',(sd*.075,.776,-.113),(.039,.030,.016),'eyeWhite','head',24,16,rot=(0,sd*.12,0))
 ell('brown iris',(sd*.075,.776,-.128),(.018,.022,.005),'iris','head',20,16)
 ell('eye pupil',(sd*.075,.776,-.132),(.009,.015,.004),'pupil','head',16,12)
 ell('eye light',(sd*.068,.788,-.136),(.004,.006,.002),'eyeWhite','head',12,8)
 rope('eyebrow',[(sd*.043,.827,-.094),(sd*.071,.835,-.086),(sd*.108,.827,-.075)],.006,'hairDark','head')
rope('smile',[(-.029,.617,-.070),(-.014,.608,-.080),(0,.608,-.082),(.014,.608,-.080),(.029,.617,-.070)],.004,'lip','head')
# Smooth fitted clump using tapered loft polygon smoothed into a leaf. No spikes/balls look in final silhouette.
def lock(n,points,widths,depths):
 # points along downward path (game xyz)
 vs=[];fs=[];seg=16
 for i,(p,w,d) in enumerate(zip(points,widths,depths)):
  for k in range(seg):
   a=k*math.tau/seg;vs.append((p[0]+math.cos(a)*w,-(p[2]+math.sin(a)*d),p[1]))
 for i in range(len(points)-1):
  for k in range(seg):a=i*seg+k;b=i*seg+(k+1)%seg;fs.append((a,b,b+seg,a+seg))
 fs+=[list(reversed(range(seg))),list(range((len(points)-1)*seg,len(points)*seg))]
 me=bpy.data.meshes.new(n);me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new(n,me);bpy.context.collection.objects.link(o);o.parent=bpy.data.objects['head'];o.data.materials.append(mats['hair'])
 for p in me.polygons:p.use_smooth=True
 sub=o.modifiers.new('swept soft clump','SUBSURF');sub.levels=2;bpy.ops.object.modifier_apply(modifier=sub.name)
 return o
ell('soft hair cap',(0,.865,.049),(.161,.100,.132),'hair','head',32,20)
lock('side swept fringe',[(-.145,.868,-.053,.083,.033),(-.085,.915,-.087,.075,.035),(-.010,.905,-.109,.060,.023),(.058,.818,-.126,.044,.015),(.087,.768,-.124,.008,.003)], [.083,.083,.068,.047,.006],[.040,.040,.031,.025,.005])
lock('left fringe', [(-.125,.939,-.035,.045,.035),(-.143,.860,-.079,.066,.028),(-.102,.805,-.120,.038,.015),(-.074,.783,-.127,.004,.003)], [.054,.062,.038,.003],[.033,.032,.023,.004])
lock('right swept crown', [(.025,.935,-.06,.065,.040),(.100,.925,-.03,.070,.044),(.142,.864,-.074,.062,.033),(.133,.797,-.100,.025,.015)], [.065,.068,.053,.011],[.040,.040,.032,.010])
for sd in[-1,1]:
 lock('soft side hair',[(sd*.143,.866,.06,.054,.052),(sd*.174,.784,.056,.037,.049),(sd*.162,.712,.068,.023,.030),(sd*.125,.677,.071,.003,.003)], [.048,.040,.022,.003],[.050,.048,.034,.003])
 for j in range(3):
  lock('back hair',[(sd*.16,.858,.095+j*.008,.03,.03),(sd*.165,.795,.10+j*.008,.034,.03),(sd*.12,.680,.10+j*.008,.018,.020)], [.031,.027,.008],[.035,.028,.012])
# Arms follow existing straight pivot geometry; soft sleeve volumes, leather cuffs, fingerless hands.
for part in ['L','R']:
 ell('shirt shoulder'+part,(-.018,-.022,0),(.08,.095,.077),'cream','arm'+part)
 loft('sleeve'+part,[(-.210,.047,.043,0),(-.10,.059,.051,0),(-.030,.068,.059,0),(-.001,.071,.064,0)],'arm'+part,'cream',24)
 loft('lower sleeve'+part,[(.018,.046,.044,0),(-.08,.044,.041,0),(-.175,.037,.034,0),(-.207,.036,.033,0)],'fore'+part,'cream',24)
 loft('bracer'+part,[(-.095,.053,.046,-.003),(-.116,.054,.05,-.003),(-.19,.043,.038,-.003),(-.21,.039,.035,-.003)],'fore'+part,'leather',24)
 rope('bracer tie'+part,[( -.065,-.12,-.045),(-.048,-.186,-.038),(-.033,-.22,-.03)],.008,'gold','fore'+part)
 ell('soft palm'+part,(0,-.030,0),(.041,.069,.027),'skin','hand'+part)
 sd=-1 if part=='L'else 1
 ell('thumb'+part,(sd*.037,-.021,-.013),(.017,.035,.021),'skin','hand'+part,16,12)
 ell('fingerless glove'+part,(0,.011,.012),(.043,.025,.026),'leather','hand'+part)
# Fitted trousers and tall smoothly round boots, genuine cuffs.
for part in ['L','R']:
 loft('trouser'+part,[(.023,.095,.085,0),(-.07,.095,.083,0),(-.20,.078,.069,0),(-.28,.071,.060,0),(-.32,.063,.054,0)],'thigh'+part,'cloth',24)
 loft('knee breeches'+part,[(.029,.069,.062,0),(-.12,.064,.057,0),(-.285,.054,.048,-.004),(-.33,.048,.045,-.004)],'shin'+part,'cloth',24)
 loft('tall boot'+part,[(.075,.104,.087,-.01),(.019,.085,.071,-.01),(-.10,.064,.059,-.012),(-.21,.052,.046,-.024),(-.323,.086,.132,-.063),(-.365,.08,.134,-.067)],'boot'+part,'leather',24)
 loft('soft folded cuff'+part,[(.085,.111,.097,-.011),(.060,.113,.10,-.011),(.036,.081,.078,-.011),(.022,.073,.068,-.011)],'boot'+part,'leather',24)
# Export only once, after every joint has been authored. Each retaining its identity local space.
for o in bpy.context.scene.objects:
 if o.type != 'MESH':
  continue
 active(o)
 for mod in list(o.modifiers):
  bpy.ops.object.modifier_apply(modifier=mod.name)
 # Undoubtedly round while modest poly count. Eyes are allowed all of their native 600 tris each.
 count = len(o.data.vertices)
 ratio = .13 if o.name == 'flowing hooded cape' else (1.0 if count <= 350 else min(.55, 320 / count))
 if count > 350:
  mod=o.modifiers.new('mobile smooth silhouette','DECIMATE');mod.ratio=ratio
  bpy.ops.object.modifier_apply(modifier=mod.name)
 for poly in o.data.polygons: poly.use_smooth=True
 o.select_set(True)
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
for o in bpy.data.objects:
 if o.type=='EMPTY':o.select_set(True)
parts=[o.name for o in bpy.context.scene.objects if o.type=='EMPTY']
expected={'torso','head','armL','armR','foreL','foreR','handL','handR','thighL','thighR','shinL','shinR','bootL','bootR'}
assert set(parts)==expected,(parts,expected)
path=os.path.join('/workspace/numera','public/game/hero-smooth.glb')
bpy.ops.export_scene.gltf(filepath=path,export_format='GLB',export_apply=True,export_yup=True,export_materials='EXPORT',export_animations=False,use_selection=False)
print('EXPORTED',path,'parts',parts)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
sc=bpy.context.scene
sc.world=bpy.data.worlds.new('soft studio');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs['Color'].default_value=(.15,.15,.15,1);sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.5
bpy.ops.object.camera_add(location=(0,-4.5,1.3))
cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,1.1))-cam.location).to_track_quat('-Z','Y').to_euler();sc.camera=cam
for loc,energy,size in [((1.8,-3.4,4.3),500,4),((-2,1,3.2),350,3)]:
 bpy.ops.object.light_add(type='AREA',location=loc);li=bpy.context.object;li.data.energy=energy;li.data.shape='DISK';li.data.size=size;li.rotation_euler=(Vector((0,0,1.0))-li.location).to_track_quat('-Z','Y').to_euler()
sc.render.engine='BLENDER_WORKBENCH';sc.render.resolution_x=700;sc.render.resolution_y=840;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='PNG';sc.render.filepath='/workspace/numera/screenshots/run179/smooth/blender.png'
bpy.ops.render.render(write_still=True)
