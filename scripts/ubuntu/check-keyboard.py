#!/usr/bin/env python3
"""Exercise Caps Lock over RFB on a dedicated Xvfb test display only."""
import ctypes as c
import os
import pathlib
import shlex
import socket
import struct
import subprocess
import time

assert os.environ.get('IDLE_FRANCIS_KEYBOARD_TEST') == '1', 'Use a dedicated Xvfb display'
x = c.CDLL('libX11.so.6')
x.XOpenDisplay.restype = c.c_void_p
x.XDefaultRootWindow.argtypes = [c.c_void_p]; x.XDefaultRootWindow.restype = c.c_ulong
x.XCreateSimpleWindow.argtypes = [c.c_void_p,c.c_ulong,c.c_int,c.c_int,c.c_uint,c.c_uint,c.c_uint,c.c_ulong,c.c_ulong]
x.XCreateSimpleWindow.restype = c.c_ulong
for name, args in [('XSelectInput',[c.c_void_p,c.c_ulong,c.c_long]),('XMapWindow',[c.c_void_p,c.c_ulong]),
                   ('XSetInputFocus',[c.c_void_p,c.c_ulong,c.c_int,c.c_ulong]),('XFlush',[c.c_void_p]),
                   ('XPending',[c.c_void_p]),('XCloseDisplay',[c.c_void_p])]:
    getattr(x,name).argtypes=args
class KeyEvent(c.Structure):
    _fields_=[('type',c.c_int),('serial',c.c_ulong),('send_event',c.c_int),('display',c.c_void_p),
        ('window',c.c_ulong),('root',c.c_ulong),('subwindow',c.c_ulong),('time',c.c_ulong),
        ('x',c.c_int),('y',c.c_int),('x_root',c.c_int),('y_root',c.c_int),
        ('state',c.c_uint),('keycode',c.c_uint),('same_screen',c.c_int)]
class Event(c.Union):
    _fields_=[('type',c.c_int),('key',KeyEvent),('pad',c.c_long*24)]
x.XNextEvent.argtypes=[c.c_void_p,c.POINTER(Event)]
x.XLookupString.argtypes=[c.POINTER(KeyEvent),c.c_char_p,c.c_int,c.POINTER(c.c_ulong),c.c_void_p]
display=x.XOpenDisplay(None)
assert display, 'No test display'
window=x.XCreateSimpleWindow(display,x.XDefaultRootWindow(display),0,0,200,100,0,0,0)
x.XSelectInput(display,window,1)
x.XMapWindow(display,window)
x.XSetInputFocus(display,window,1,0)
x.XFlush(display)
with socket.socket() as reservation:
    reservation.bind(('127.0.0.1',0)); port=reservation.getsockname()[1]
launcher = pathlib.Path(__file__).resolve().parent / 'run-display-session.sh'
command = next(line for line in launcher.read_text().splitlines() if line.startswith('x11vnc '))
args = shlex.split(command.removesuffix('&').strip())
args = [os.environ['DISPLAY'] if value == '$DISPLAY' else os.environ['XAUTHORITY'] if value == '$XAUTHORITY' else value for value in args]
args[args.index('-rfbport') + 1] = str(port)
mode='configured'
server=subprocess.Popen(args,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
stream=None
try:
    for _ in range(50):
        try: stream=socket.create_connection(('127.0.0.1',port),timeout=2); break
        except OSError: time.sleep(.05)
    assert stream, 'Test VNC server unavailable'
    def read(size):
        result=b''
        while len(result)<size:
            chunk=stream.recv(size-len(result)); assert chunk, 'VNC closed'; result+=chunk
        return result
    assert read(12)==b'RFB 003.008\n'
    stream.sendall(b'RFB 003.008\n')
    kinds=read(read(1)[0]); assert 1 in kinds
    stream.sendall(b'\x01'); assert read(4)==b'\0'*4
    stream.sendall(b'\x01')
    header=read(24); read(struct.unpack('!I',header[20:24])[0])
    def key(code,down): stream.sendall(struct.pack('!BBHI',4,int(down),0,code)); time.sleep(.02)
    def tap(code): key(code,True); key(code,False)
    tap(ord('a'))
    tap(0xffe5)  # Caps Lock on at viewer, then browser sends uppercase keysyms
    tap(ord('A')); tap(ord('A'))
    key(0xffe1,True); tap(ord('a')); key(0xffe1,False)  # Shift reverses Caps Lock
    tap(0xffe5)
    tap(ord('a'))
    key(0xffe1,True); tap(ord('!')); tap(ord('@')); key(0xffe1,False)
    time.sleep(.2)
    output=''
    while x.XPending(display):
        event=Event(); x.XNextEvent(display,c.byref(event))
        if event.type==2:
            buffer=c.create_string_buffer(64); keysym=c.c_ulong()
            size=x.XLookupString(c.byref(event.key),buffer,64,c.byref(keysym),None)
            output+=buffer.raw[:size].decode('latin1')
    print(f'{mode}: expected aAAaa!@, received {output!r}')
    assert output=='aAAaa!@', 'Caps Lock/Shift translation changed the viewer text'
finally:
    if stream: stream.close()
    server.terminate(); server.wait(timeout=5)
    x.XCloseDisplay(display)
