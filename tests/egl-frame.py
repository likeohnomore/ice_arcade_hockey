# Linux, Mesa EGL. Изолированный процесс на кадр и без доступа к сети.
import os,json
os.environ['EGL_PLATFORM']='surfaceless'
from ctypes import *
e=CDLL('libEGL.so.1')
g=CDLL('libGLESv2.so.2')
D=c_void_p
I=c_int
F=c_float
def attrs(*a):return (I*(len(a)+1))(*a,0x3038)
for n in ('eglGetDisplay','eglCreatePbufferSurface','eglCreateContext'):getattr(e,n).restype=D
data=json.load(open('gl.json'))
w,h,trace=data['w'],data['h'],data['trace']
d=D(e.eglGetDisplay(0))
assert d and e.eglInitialize(d,None,None) and e.eglBindAPI(0x30a0)
config=D()
n=I()
assert e.eglChooseConfig(d,attrs(0x3033,1,0x3040,64,0x3024,8,0x3023,8,0x3022,8,0x3021,8),byref(config),1,byref(n)) and n.value
p=D(e.eglCreatePbufferSurface(d,config,attrs(0x3057,w,0x3056,h)))
ctx=D(e.eglCreateContext(d,config,None,attrs(0x3098,3)))
assert ctx and p and e.eglMakeCurrent(d,p,p,ctx)
g.glGetString.restype=c_char_p
print(g.glGetString(0x1f02),g.glGetString(0x1f01))
def check():
 err=g.glGetError(); assert err==0,hex(err)
def gen(name):
 q=I();getattr(g,'glGen'+name)(1,byref(q));return q.value
def prog(v,f):
 pid=g.glCreateProgram();ok=I();buf=create_string_buffer(4096)
 for k,src in [(0x8b31,v),(0x8b30,f)]:
  sh=g.glCreateShader(k)
  g.glShaderSource(sh,1,byref(c_char_p(src.encode())),None)
  g.glCompileShader(sh);g.glGetShaderiv(sh,0x8b81,byref(ok))
  g.glGetShaderInfoLog(sh,4096,None,buf)
  assert ok.value,buf.value
  g.glAttachShader(pid,sh)
 g.glLinkProgram(pid);g.glGetProgramiv(pid,0x8b82,byref(ok))
 g.glGetProgramInfoLog(pid,4096,None,buf);assert ok.value,buf.value
 return pid
vs,fs,pvs,pfs=[q[2] for q in trace if q[0]=='shaderSource']
shade=prog(vs,fs);edge=prog(pvs,pfs)
vao=gen('VertexArrays');g.glBindVertexArray(vao)
for target,name in [(0x8892,'ARRAY_BUFFER'),(0x8893,'ELEMENT_ARRAY_BUFFER')]:
 blob=open(name+'.bin','rb').read()
 g.glBindBuffer(target,gen('Buffers'));g.glBufferData(target,len(blob),blob,0x88e8)
placement=next((a[2] for a in trace if a[0]=='uniform2fv' and a[1]=='placement[0]'),None)
for loc,num,ofs in [(0,3,0),(1,1,12),(2,1,16)]:
 g.glEnableVertexAttribArray(loc)
 if loc==2 and placement:g.glVertexAttribIPointer(loc,num,0x1405,20,D(ofs))
 else:g.glVertexAttribPointer(loc,num,0x1406,0,20,D(ofs))
g.glDisable(0xbd0);g.glClearColor(F(0),F(0),F(0),F(0));g.glClearDepthf(F(0));g.glDepthFunc(0x206)
fb=0x8d40; tex=0xde1
g.glBindFramebuffer(fb,gen('Framebuffers'))
for unit,internal,fmt,typ,att in [(0,0x8058,0x1908,0x1401,0x8ce0),(1,0x81a6,0x1902,0x1405,0x8d00)]:
 g.glActiveTexture(33984+unit);t=gen('Textures');g.glBindTexture(tex,t)
 for key in [0x2801,0x2800]:g.glTexParameteri(tex,key,0x2600)
 g.glTexImage2D(tex,0,internal,w,h,0,fmt,typ,None);g.glFramebufferTexture2D(fb,att,tex,t,0)
assert g.glCheckFramebufferStatus(fb)==0x8cd5
g.glUseProgram(edge)
for unit,name in enumerate([b'colors',b'depths']):g.glUniform1i(g.glGetUniformLocation(edge,name),unit)

for op,*a in trace:
 if op=='uniform2i':g.glUniform2i(g.glGetUniformLocation(edge,a[0].encode()),*a[1:])
 if op=='uniform1f':g.glUniform1f(g.glGetUniformLocation(edge,a[0].encode()),F(a[1]))
 if op=='uniform4f':g.glUniform4f(g.glGetUniformLocation(edge,a[0].encode()),*map(F,a[1:]))
 if op=='uniform2f' and a[0]=='frameSize':g.glUniform2f(g.glGetUniformLocation(edge,b'frameSize'),*map(F,a[1:]))
 if op=='uniform4iv':
  values=(I*len(a[1]))(*a[1]);g.glUniform4iv(g.glGetUniformLocation(edge,a[0].encode()),len(a[1])//4,values)
check()
g.glUseProgram(shade)
if placement:
 values=(F*len(placement))(*placement)
 g.glUniform2fv(g.glGetUniformLocation(shade,b'placement[0]'),len(placement)//2,values)
size=next(a[2:] for a in trace if a[:2]==['uniform2f','size'])
g.glUniform2f(g.glGetUniformLocation(shade,b'size'),*map(F,size))
g.glEnable(0xb71);g.glClear(0x4100)
check()
pass2=False
for op,*a in trace:
 if op=='viewport':g.glViewport(*a)
 if op=='drawElements':g.glDrawElements(4,a[1],0x1403,D(a[3]))
 if op in ['drawArrays','drawArraysInstanced']:
  if not pass2:
   g.glBindVertexArray(0);g.glDisable(0xb71);g.glBindFramebuffer(fb,0);g.glClear(0x4000);g.glUseProgram(edge);pass2=True
  if op=='drawArrays':g.glDrawArrays(4,0,3)
  else:g.glDrawArraysInstanced(5,0,4,a[3])
 check()
assert pass2
result=create_string_buffer(w*h*4);g.glReadPixels(0,0,w,h,0x1908,0x1401,result);check()
pixels=result.raw
assert pixels[3::4].count(255)>100
open('out.rgba','wb').write(b''.join(pixels[i*w*4:(i+1)*w*4] for i in reversed(range(h))))
