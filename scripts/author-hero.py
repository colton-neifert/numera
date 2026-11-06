"""Run178 HERO_AUTHOR: original low-poly character, driven by the game's joint pivots.
Measured from the supplied 598x872 concept: 5.5-head silhouette, ~50% legs,
shoulders ~2 face widths. All coordinates are metres in the existing Humanoid rig.
Usage: blender -b -t 4 --python scripts/author-hero.py
"""
import bpy, math, os, random, json
from mathutils import Vector, Color
random.seed(81)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
for m in list(bpy.data.materials): bpy.data.materials.remove(m)
C={'skin':'#e9b889','skinLight':'#f3cba2','skinShade':'#d79870','hair':'#d8aa41','hairLight':'#f4d174','hairDark':'#bb8930','olive':'#4e5c36','oliveLight':'#5c6a40','cream':'#e8dcc4','pants':'#3b2a20','leather':'#5a3d28','leatherLight':'#765239','cape':'#5a3d28','capeDark':'#513622','gold':'#d9ad42','steel':'#b9c9d5','eye':'#44301e','dark':'#58341f','white':'#f4ead7','pupil':'#20170f','mouth':'#9b5e45'}
mats={}
for k,h in C.items():
 m=bpy.data.materials.new(k); m.diffuse_color=tuple(int(h.lstrip('#')[i:i+2],16)/255 for i in (0,2,4))+(1,); mats[k]=m
 def nk(k=k,h=h):
  m=bpy.data.materials.new(k+'GL'); m.use_nodes=True; p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=tuple(int(h.lstrip('#')[i:i+2],16)/255 for i in (0,2,4))+(1,); p.inputs['Roughness'].default_value=.84; p.inputs['Metallic'].default_value=.15 if k=='gold' else 0; p.inputs['Specular IOR Level'].default_value=.13; return m
 g=nk(); bpy.data.materials.remove(m); g.name=k; mats[k]=g
parts={}
def group(n):
 e=bpy.data.objects.new(n,None); bpy.context.collection.objects.link(e); parts[n]=e; return e
for n in ['torso','head','armL','armR','foreL','foreR','handL','handR','thighL','thighR','shinL','shinR','bootL','bootR']: group(n)
def mesh(name, verts, faces, part, materials, inds=None):
 vs=[]
 for v in verts:
  x,y,z=v; vs.append((x,-z,y))  # Blender Z up. Blender -Y = game front -Z.
 bpy.ops.object.select_all(action='DESELECT')
 me=bpy.data.meshes.new(name); me.from_pydata(vs,[],faces); me.update()
 ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob); ob.parent=parts[part]
 for m in materials: me.materials.append(mats[m])
 colors=me.color_attributes.new(name='HeroColor',type='FLOAT_COLOR',domain='CORNER')
 for p in me.polygons: p.material_index=inds[p.index] if inds else 0; p.use_smooth=False
 for vi, loop in enumerate(me.loops):
  # Face-corner swatches preserve crisp per-facet pigments, not vertex averaged colors.
  assigned=[mats[materials[me.loop_triangles[loop.index//3].material_index]].node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value[:]]
  c=tuple(sum(a[i] for a in assigned)/len(assigned) for i in range(4)) if assigned else (.7,.7,.7,1)
  col=Color(c[:3]).from_srgb_to_scene_linear()
  colors.data[vi].color=(col.r,col.g,col.b,1)
 return ob
def tone(k):
 h=C[k].lstrip('#'); vals=[int(h[i:i+2],16) for i in (0,2,4)]
 for i,f in enumerate([.92,1.04,.98]):
  n=k+str(i)
  if n not in mats:
   h2='#'+''.join(f'{min(255,int(v*f)):02x}' for v in vals)
   m=mats[k].copy(); m.name=n; m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=tuple(int(h2[j:j+2],16)/255 for j in (1,3,5))+(1,); mats[n]=m
 return [k+'0',k+'1',k+'2']
def ring(name,levels,part,k,segments=12,phase=math.pi/12):
 # level = y, half-width, half-depth, z-offset
 vs=[]
 for y,w,d,z in levels:
  for j in range(segments):
   a=2*math.pi*j/segments+phase
   vs.append((math.cos(a)*w,y,z+math.sin(a)*d))
 fs=[]
 for i in range(len(levels)-1):
  for j in range(segments):
   a=i*segments+j; b=i*segments+(j+1)%segments
   fs.extend([(a,b,b+segments),(a,b+segments,a+segments)])
 fs.append(tuple(reversed(range(segments)))); fs.append(tuple(range((len(levels)-1)*segments,len(levels)*segments)))
 mi=[random.choice([0,0,1,2]) for f in fs]
 me_obj=mesh(name,vs,fs,part,tone(k),mi)
 return me_obj
def strap(name,coords,w,part,k):
 vs=[]
 for i,(x,y,z) in enumerate(coords):
  n=Vector(coords[min(i+1,len(coords)-1)])-Vector(coords[max(0,i-1)])
  side=n.cross(Vector((0,0,1))).normalized()*w
  vs += [tuple(Vector((x,y,z))+side),tuple(Vector((x,y,z))-side)]
 fs=[(i*2,i*2+1,i*2+3) for i in range(len(coords)-1)] + [(i*2,i*2+3,i*2+2) for i in range(len(coords)-1)]
 return mesh(name,vs,fs,part,[k])
def tuft(name,coords,widths,part,k):
 # auth a hair lock as a flat, bevelled diamond with tapered tip
 vs=[]
 for i,v in enumerate(coords):
  x,y,z=v; w=widths[i]; vs += [(x-w,y,z),(x,y,z-w*.36),(x+w,y,z),(x,y,z+w*.36)]
 fs=[]
 for i in range(len(coords)-1):
  for j in range(4): fs.append((i*4+j,i*4+(j+1)%4,(i+1)*4+(j+1)%4)); fs.append((i*4+j,(i+1)*4+(j+1)%4,(i+1)*4+j))
 fs += [(3,2,1,0),tuple(range((len(coords)-1)*4,len(coords)*4))]
 return mesh(name,vs,fs,part,tone(k),[i%3 for i in range(len(fs))])
# Garment has intentionally triangulated patterns and an actual sleeveless armhole silhouette.
ring('bodice',[(-.19,.29,.171,.015),(-.09,.28,.189,.005),(.015,.264,.179,.005),(.13,.232,.160,.01),(.29,.213,.141,0),(.42,.207,.119,0),(.51,.178,.104,0)],'torso','olive',12)
# Cream neckline in a true V instead of a collar ring.
mesh('shirtV', [(-.111,.54,-.078),(.111,.54,-.078),(.05,.385,-.158),(-.05,.385,-.158),(0,.337,-.164)], [(0,1,2),(0,2,4),(4,2,3)], 'torso',['cream'])
mesh('lapels', [(-.125,.531,-.092),(-.09,.555,-.05),(0,.338,-.168),(.09,.555,-.05),(.125,.531,-.092),(0,.395,-.181)],[(0,1,5),(0,5,2),(5,3,4),(5,4,2)],'torso',['oliveLight'])
# Waist strap, not a rigid block, and buckle with a real opening.
ring('belt',[(-.096,.272,.182,.012),(-.036,.266,.17,.012)],'torso','leather',12)
mesh('buckle',[(-.049,-.096,-.180),(.041,-.096,-.180),(.041,-.035,-.166),(-.049,-.035,-.166),(-.03,-.081,-.187),(.025,-.081,-.187),(.025,-.051,-.174),(-.03,-.051,-.174)],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],'torso',['gold'])
strap('beltTail',[(-.008,-.093,-.185),(.023,-.14,-.191),(.008,-.24,-.208)],.018,'torso','leatherLight')
# Eight pointed compass pendant, with gold rim/diamond facets and brown cord.
mesh('necklace',[(-.1,.505,-.091),(0,.354,-.181),(.1,.505,-.091)],[(0,1,2)],'torso',['leather'])
for r,m,y in [(.041,'gold',.34),(.026,'gold',.34)]:
 vs=[]
 for i in range(16):
  a=i*math.pi/8; rr=r if i%2==0 or r==.041 else r*.42; vs.append((math.cos(a)*rr,y+math.sin(a)*rr,-.187))
 mesh('medal'+str(r),vs,[tuple(range(16))],'torso',[m])
# Draped diamond cloak: three long planes, hood recessed behind the neck, no protruding hat.
for side in [-1,1]:
 mesh('capePanel'+str(side),[(side*.13,.52,.07),(side*.25,.41,.14),(side*.305,-.20,.19),(side*.355,-.365,.18),(side*.38,-.435,.26),(side*.10,-.46,.30),(0,.40,.23),(0,-.54,.31)],[(0,5,4),(0,4,3),(0,3,1),(1,3,2),(5,6,4)],'torso',['cape','capeDark'],[0,1,0,1,0])
ring('hoodDown',[(.475,.147,.134,.090),(.535,.138,.127,.083),(.565,.102,.096,.074)],'torso','cape',10)
# Rendered fold bands are in authored cloth, not texture seams.
for a in [-1,0,1]:
 if a:
  strap('capeFold',[(a*.18,.42,.232),(a*.22,.10,.252),(a*.26,-.19,.235),(a*.30,-.45,.228)],.009,'torso','leatherLight')
# Head: tapered jaw / cheek planes rather than an orb primitive.
ring('skull',[(.588,.055,.050,-.062),(.62,.105,.117,-.04),(.68,.165,.153,-.008),(.76,.194,.162,.002),(.850,.213,.169,.004),(.925,.204,.163,.018),(1.004,.178,.143,.023),(1.066,.09,.091,.034)],'head','skin',16,0)
# Nose: bridge, muzzle, sides, tip.
mesh('nose',[(-.017,.826,-.159),(.017,.826,-.159),(-.022,.731,-.177),(.022,.731,-.177),(0,.726,-.188),(0,.716,-.177)],[(0,1,4),(0,4,2),(2,4,5),(4,3,5),(1,3,4)],'head',['skinLight','skin','skinShade'],[0,1,2,0,1])
# Eye almond outline + inset cream + brown socket, all separate mesh facets flush to face.
for sd in [-1,1]:
 cx=sd*.102; cy=.745
 def almond(name,rx,h,z,k):
  vs=[(cx-rx,cy,z),(cx-rx*.52,cy+h*.78,z-.002),(cx,cy+h,z-.003),(cx+rx*.75,cy+h*.52,z-.002),(cx+rx,cy-h*.04,z),(cx+rx*.47,cy-h*.75,z-.003),(cx,cy-h*.89,z-.003),(cx-rx*.61,cy-h*.54,z-.002)]
  return mesh(name,vs,[tuple(range(8))],'head',[k])
 almond('lid',.050,.035,-.186,'dark')
 almond('white',.046,.027,-.192,'white')
 vs=[]
 for i in range(12):
  a=2*math.pi*i/12; vs.append((cx+math.cos(a)*.022,cy-.001+math.sin(a)*.025,-.198))
 mesh('iris',vs,[tuple(range(12))],'head',['eye'])
 vs=[]
 for i in range(10):
  a=2*math.pi*i/10; vs.append((cx+math.cos(a)*.010,cy-.003+math.sin(a)*.015,-.200))
 mesh('pupil',vs,[tuple(range(10))],'head',['pupil'])
 mesh('catch',[(cx-.006,cy+.013,-.203),(cx+.003,cy+.014,-.203),(cx+.002,cy+.007,-.203),(cx-.008,cy+.006,-.203)],[(0,1,2,3)],'head',['white'])
 strap('brow',[(cx-.050,.812,-.172),(cx-.008,.826,-.184),(cx+.045,.812,-.169)],.008,'head','hairDark')
 # Ear is a modest leaf, tip .1m out, not a large triangular spike.
 mesh('ear'+str(sd),[(sd*.195,.897,.01),(sd*.285,.89,0),(sd*.317,.885,.035),(sd*.289,.813,-.018),(sd*.208,.763,-.012),(sd*.28,.84,-.026)],[(0,1,5),(1,2,5),(2,3,5),(3,4,5)],'head',['skin','skinShade'],[0,1,0,1])
# Small smile with raised corners.
mouth=[(-.038,.661,-.146),(-.022,.65,-.158),(0,.649,-.165),(.022,.654,-.151),(.038,.667,-.136)]
strap('smile',mouth,.0035,'head','mouth')
# Cap of gold locks and deliberately broken, pointed fringe.
ring('hairCrown',[(.958,.223,.173,.037),(1.037,.208,.158,.025),(1.103,.157,.138,.031),(1.135,.052,.068,.031),(1.14,.008,.016,.026)],'head','hair',11)
for i,x in enumerate([-.17,-.109,-.051,.015,.086,.156]):
 y=1.062-abs(x)*.22
 tipx=x+(.016 if x<0 else -.02)
 tuft('fringe',[(x,y,-.125),(x*1.04,y-.036,-.18),(tipx,.865+(i%3)*.025,-.173)], [.026,.03,.001],'head','hairLight' if i%3==0 else 'hair')
for sd in [-1,1]:
 for i in range(4):
  x=sd*(.202+i*.009); yy=.876-i*.031
  tuft('sideLock',[(x,1.06-i*.04,-.003),(x+sd*.025,yy+.025,-.073),(x+sd*.005,yy-.09,-.087)], [.037,.038,.001],'head','hair' if i%2 else 'hairDark')
for i in range(9):
 a=i*math.tau/9
 tuft('crownLock',[(math.cos(a)*.09,1.136,math.sin(a)*.06+.06),(math.cos(a)*.14,1.20,math.sin(a)*.1+.05),(math.cos(a)*.17,1.125,math.sin(a)*.14+.04)], [.035,.025,.001],'head','hairLight')
for i in range(10):
 a=math.tau*i/10
 x=math.cos(a)*.17; z=math.sin(a)*.13+.064
 if z<.025: continue
 tuft('nape',[(x,1.08,z),(x*1.08,.9,z+.03),(x*1.1,.72+.04*(i%3),z+.028)],[.04,.036,.001],'head','hair' if i%3 else 'hairDark')
# Arms shaped by loft, not stacked spheres. These coordinates are local to existing limb pivots.
for part in ['L','R']:
 ring('upper'+part,[(-.012,.064,.053,0),(-.08,.07,.058,0),(-.21,.055,.049,0),(-.27,.045,.042,0)],'arm'+part,'cream',10)
 ring('lower'+part,[(.014,.052,.046,0),(-.045,.049,.043,0),(-.14,.041,.036,0),(-.205,.037,.035,0),(-.23,.033,.030,0)],'fore'+part,'cream',10)
 ring('bracer'+part,[(-.085,.056,.049,-.003),(-.105,.060,.052,-.003),(-.172,.050,.047,-.003),(-.203,.048,.040,-.003)],'fore'+part,'leather',8)
 # leather fingers cover the back of the hand; individual thumb remains skin.
 ring('hand'+part,[(-.095,.035,.032,-.010),(-.049,.047,.028,-.006),(.005,.038,.025,0),(.04,.012,.012,0)],'hand'+part,'skin',8)
 sg=-1 if part=='L' else 1
 tuft('thumb'+part,[(sg*.035,-.018,-.014),(sg*.051,-.041,-.029),(sg*.027,-.070,-.043)],[.015,.014,.001],'hand'+part,'skin')
 ring('glove'+part,[(-.038,.048,.03,-.038),(-.036,.01,.014,-.058),(-.068,.035,.012,-.046)],'hand'+part,'leather',5)
 ring('thigh'+part,[(.017,.093,.086,.007),(-.12,.096,.080,.006),(-.26,.078,.068,.002),(-.32,.066,.058,0)],'thigh'+part,'pants',10)
 ring('shin'+part,[(.035,.067,.06,0),(-.09,.063,.054,0),(-.21,.051,.045,0),(-.302,.042,.04,0)],'shin'+part,'pants',8)
 # boot foot blends heel to toe with sloping wedge instep; shaft and fold are continuous cloth/leather forms.
 mesh('foot'+part,[(-.042,-.087,.058),(.042,-.087,.058),(-.068,-.087,-.194),(.068,-.087,-.194),(-.045,.015,.047),(.045,.015,.047),(-.066,-.005,-.194),(.066,-.005,-.194)],[(0,1,3),(0,3,2),(4,5,7),(4,7,6),(0,4,6,2),(1,3,7,5),(2,6,7,3)],'boot'+part,['leather'])
 ring('bootShaft'+part,[(-.042,.058,.051,.005),(.07,.068,.058,.005),(.214,.085,.064,.006),(.294,.092,.07,.006)],'boot'+part,'leather',10)
 ring('cuff'+part,[(.216,.095,.075,.006),(.23,.111,.082,.006),(.292,.113,.085,.006),(.315,.101,.077,.006)],'boot'+part,'leatherLight',10)
 # crossed straps are thin bent bands, lying directly against leather.
 strap('strapA'+part,[(-.069,.041,-.047),(.065,.177,-.047)],.008,'boot'+part,'leatherLight')
 strap('strapB'+part,[(.067,.041,-.047),(-.077,.177,-.049)],.008,'boot'+part,'leatherLight')
# The in-hand weapon stays attached to the existing heroBlade joint in React.
# Sword remains the established game prop at its original hand joint.
# Merge vertex colours per part: 15 body batches, not hundreds of materials.
bpy.ops.object.select_all(action='DESELECT')
for part, par in list(parts.items()):
 children=[o for o in par.children if o.type=='MESH']
 if not children: continue
 bpy.ops.object.select_all(action='DESELECT')
 for o in children: o.select_set(True)
 bpy.context.view_layer.objects.active=children[0]
 bpy.ops.object.join()
 o=bpy.context.object; o.name='mesh_'+part
 # One vertex-coloured material per joint (mobile batching without hundreds of material draws).
 mat=bpy.data.materials.new('faceted_'+part); mat.use_nodes=True
 bs=mat.node_tree.nodes.get('Principled BSDF'); bs.inputs['Base Color'].default_value=(1,1,1,1)
 attr=mat.node_tree.nodes.new('ShaderNodeVertexColor'); attr.layer_name='HeroColor'; mat.node_tree.links.new(attr.outputs['Color'],bs.inputs['Base Color'])
 bs.inputs['Roughness'].default_value=1; bs.inputs['Specular IOR Level'].default_value=0
 o.data.materials.clear(); o.data.materials.append(mat)
 for f in o.data.polygons: f.material_index=0
 # leave it on the same anchored origin
 o.matrix_world.identity()
# Export selected only. No cameras, lights, or anchors.
bpy.ops.object.select_all(action='SELECT')
assert all(c.color[0]>=0 and c.color[1]>=0 and c.color[2]>=0 for ob in bpy.data.objects if ob.type=='MESH' for c in ob.data.color_attributes['HeroColor'].data)
out='/workspace/numera/public/game/hero-authored.glb'
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',use_selection=True,export_yup=True,export_apply=False)
print('AUTHORED',out)
