import bpy,math,json,pathlib
faces=[]
for i in range(15):
    verts=[];polys=[]
    for j,(y,width,depth) in enumerate([(-.123,.063,.082),(-.065,.102,.114),(.012,.128,.126),(.088,.126,.126),(.129,.089,.096)]):
        for k in range(10):
            a=k*math.pi/5
            verts.append((width*math.sin(a)*(1+(i%5-2)*(.064 if j<2 else .019)),y*(1+(i//5-1)*.05),depth*math.cos(a)))
            if j:
                n=j*10+k;m=j*10+(k+1)%10
                polys.append((n-10,m-10,m,n))
    polys.extend([tuple(reversed(range(10))),tuple(range(40,50))])
    mesh=bpy.data.meshes.new('Face%02d'%i)
    mesh.from_pydata(verts,[],polys);mesh.calc_loop_triangles()
    faces.append([[round(c,5) for v in mesh.vertices for c in v.co],[k for t in mesh.loop_triangles for k in t.vertices]])
pathlib.Path(__file__).with_name('src').joinpath('faces.json').write_text(json.dumps(faces,separators=(',',':')))
