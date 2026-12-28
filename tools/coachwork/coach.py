"""Patch, bead, roll and press tools for the Targa. Coordinates are mm,
+Y up, +Z tail, origin on the road midway between the wheel centres."""
from pathlib import Path
from collections import defaultdict
import numpy as np, json, struct, os, sys, subprocess
from scipy.interpolate import CubicSpline, PchipInterpolator, make_interp_spline

ROOT=Path(__file__).resolve().parents[2]
cache=ROOT/'.cache/coach'
cache.mkdir(exist_ok=True,parents=True)
pi=np.pi
sin,cos,exp,sqrt=np.sin,np.cos,np.exp,np.sqrt
def vec(*args):return np.stack(np.broadcast_arrays(*args),axis=-1)
def unit(p):return p/np.maximum(np.linalg.norm(p,axis=-1,keepdims=True),1e-10)
def span(a=0,b=1,n=2):return np.linspace(a,b,n)
def lerp(a,b,t):return (1-t)*a+b*t
def sm(a,b,x):
    t=np.clip((x-a)/(b-a),0,1)
    return (3-2*t)*t*t
def spline(*knots,monotone=False):
    data=np.array(knots)
    return (PchipInterpolator if monotone else CubicSpline)(data[:,0],data[:,1:].squeeze())
def curve(*knots,n=36,periodic=False,smooth=True):
    p=np.array(knots)
    if periodic:p=np.concatenate([p,p[:1]])
    t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1)**.55)]
    s=span(0,t[-1],n)
    if periodic:return CubicSpline(t,p,bc_type='periodic')(s)
    return (CubicSpline(t,p,bc_type='natural') if smooth else PchipInterpolator(t,p))(s)
def grid(n,m):return np.meshgrid(span(n=n),span(n=m))
pool=defaultdict(list)
def patch(mat,p,out=None,uv=None,normal=None,group='shell'):
    p=np.asarray(p)
    v,u,_=p.shape
    cross=np.cross(np.gradient(p,axis=1),np.gradient(p,axis=0))
    flip=out is True
    if out is not None and not isinstance(out,bool):
        flip=np.sum(cross*np.array(out))<0.
    if normal is None:
        normal=unit(-cross if flip else cross)
        # Match derivatives on closed sweeps at the UV seam.
        for k in range(2):
            if np.allclose(p.take(0,axis=k),p.take(-1,axis=k),atol=.0001):
                nr=normal.swapaxes(0,k)
                nr[0]=nr[-1]=unit(nr[0]+nr[-1])
    if uv is None:uv=vec(*grid(u,v))
    n=np.arange(u*v).reshape(v,u)[:-1,:-1].ravel()
    idx=(n[:,None]+[0,1,u,u,1,u+1]).reshape(-1,3)
    if flip:idx=idx[:,::-1]
    pool[(group,mat)].append((p.reshape(-1,3),normal.reshape(-1,3),uv.reshape(-1,2),idx))
def tube(mat,path,r=2,n=8,group='shell',up=None,uv=None):
    path=np.asarray(path)
    z=unit(np.gradient(path,axis=0))
    if np.allclose(path[0],path[-1]):z[-1]=z[0]=unit(z[0]+z[-1])
    if up is None:up=np.eye(3)[np.argmin(np.max(np.abs(z),axis=0))]
    x=unit(np.cross(z,up)); y=np.cross(z,x)
    a=span(0,2*pi,n+1)
    q=x[:,None]*cos(a)[:,None]+y[:,None]*sin(a)[:,None]
    patch(mat,path[:,None]+q*r,out=False,normal=q,group=group,uv=uv)
def roll(mat,c,axis,profile,n=56,group='shell',span0=0,span1=2*pi,up=None,flip=False,project=None):
    # profile ordered as (radial distance, axial distance).
    z=unit(np.array(axis))
    if up is None:up=np.eye(3)[np.argmin(abs(z))]
    x=unit(np.cross(up,z)); y=np.cross(z,x)
    a=span(span0,span1,n+1)[:,None]
    d=cos(a)*x+sin(a)*y
    p=np.asarray(profile)
    q=c+p[:,0,None,None]*d+p[:,1,None,None]*z
    patch(mat,q,out=flip,group=group,uv=project(q) if project else None)
def bead(mat,c,d,r,group='shell',n=10,m=6):
    a,b=grid(n+1,m+1)
    a*=2*pi; b=(b-.5)*pi
    p=vec(cos(a)*cos(b),sin(b),sin(a)*cos(b))*r
    patch(mat,p+np.asarray(c),out=True,normal=unit(p/np.asarray(r)**2),group=group)
def box(mat,c,size,r=0,group='shell',basis=None,n=2):
    radius=min(r,min(size)*.498)
    dims=np.array(size)/2
    core=dims-radius
    for axis in range(3):
        x=(axis+1)%3;y=(axis+2)%3
        def vals(k):
            if r==0:return np.r_[-dims[k],dims[k]]
            a=span(core[k],dims[k],n+1)
            return np.r_[-a[::-1],a]
        for sign in (-1,1):
            a,b=np.meshgrid(vals(x),vals(y))
            p=np.zeros((*a.shape,3));p[:,:,axis]=sign*dims[axis]
            p[:,:,x]=a;p[:,:,y]=b
            N=np.zeros_like(p);N[:,:,axis]=sign
            if radius:
                t=np.clip(p,-core,core)
                N=unit(p-t);p=t+N*radius
            if basis is not None:p=p@basis;N=N@basis
            patch(mat,p+np.array(c),out=sign<0,normal=N,group=group)
def finish():
    meshes=[]
    for (group,mat),items in pool.items():
        ps,ns,uvs,idx=zip(*items)
        base=np.cumsum([0]+[len(p) for p in ps])
        p=np.vstack(ps).astype('f')*.001
        n=np.vstack(ns).astype('f')
        faces=np.vstack([f+o for f,o in zip(idx,base)]).astype('<u4')
        assert np.isfinite(p).all() and np.isfinite(n).all(),mat
        meshes.append((group,mat,p,n,np.vstack(uvs).astype('f'),faces))
    print(len(meshes),'batches,',sum(len(m[2]) for m in meshes),'vertices,',sum(len(m[-1]) for m in meshes),'triangles',flush=True)
    if '--quick' in sys.argv:colors=[np.full((len(m[2]),4),255,'u1') for m in meshes]
    else:
        from visibility import integrate
        colors=integrate(meshes)
    desc=[]
    with open(cache/'vertices.bin','wb') as f:
        for (group,mat,p,n,t,indices),color in zip(meshes,colors):
            desc.append(dict(group=group,mat=mat,vertices=len(p),indices=indices.size))
            for array in [p,n,t,color,indices]:f.write(array.tobytes())
    (cache/'meshes.json').write_text(json.dumps(desc))
    subprocess.run(['node',str(Path(__file__).with_name('pack.mjs'))],cwd=ROOT,check=True)
