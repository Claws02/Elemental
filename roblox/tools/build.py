#!/usr/bin/env python3
"""Puts the scripts and the arena into one place file that StudioR, Roblox Studio and Roblox read. Needs only Python.

    python3 roblox/tools/build.py            writes roblox/Elemental.rbxlx
    python3 roblox/tools/build.py --check    fails if that file is not what the sources make
"""
import base64, pathlib, sys
from xml.sax.saxutils import escape

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
from arena import arena, at  # noqa: E402

OUT = ROOT / 'Elemental.rbxlx'
count = 0


def num(v):
    return repr(round(float(v), 5) + 0.0).rstrip('0').rstrip('.') if '.' in repr(round(float(v), 5)) else repr(round(float(v), 5))


def cframe(name, c):
    keys = ['X', 'Y', 'Z'] + [f'R{i}{j}' for i in range(3) for j in range(3)]
    return f'<CoordinateFrame name="{name}">' + ''.join(f'<{k}>{num(v)}</{k}>' for k, v in zip(keys, c)) + '</CoordinateFrame>'


def vec(name, v):
    return f'<Vector3 name="{name}">' + ''.join(f'<{k}>{num(x)}</{k}>' for k, x in zip('XYZ', v)) + '</Vector3>'


def color3(name, c):
    return f'<Color3 name="{name}">' + ''.join(f'<{k}>{num(x / 255)}</{k}>' for k, x in zip('RGB', c)) + '</Color3>'


tag = lambda t, n, v: f'<{t} name="{n}">{v}</{t}>'
boolean = lambda n, v: tag('bool', n, 'true' if v else 'false')


def item(cls, name, props='', kids=''):
    global count
    count += 1
    return f'<Item class="{cls}" referent="R{count}"><Properties>{tag("string", "Name", escape(name))}{props}</Properties>{kids}</Item>\n'


def script(cls, name, path):
    src = path.read_text()
    assert ']]>' not in src, path
    return item(cls, name, f'<ProtectedString name="Source"><![CDATA[{src}]]></ProtectedString>')


def folder(name, path):
    kids = ''
    for p in sorted(path.glob('*.luau')):
        n = p.name[:-5]
        if n.endswith('.server'):
            kids += script('Script', n[:-7], p)
        elif n.endswith('.client'):
            kids += script('LocalScript', n[:-7], p)
        else:
            kids += script('ModuleScript', n, p)
    return item('Folder', name, kids=kids)


SHAPE = dict(Ball=0, Block=1, Cylinder=2)


def part(p):
    kids = ''
    if p.get('fire'):
        kids += item('Fire', 'Fire', tag('float', 'size_xml', 7) + tag('float', 'heat_xml', 9) + color3('Color', (255, 140, 50)) + color3('SecondaryColor', (180, 50, 20)))
        kids += item('PointLight', 'Light', color3('Color', (255, 150, 70)) + tag('float', 'Brightness', 1.6) + tag('float', 'Range', 26) + boolean('Shadows', False))
    c = p['color']
    props = (boolean('Anchored', True) + boolean('CanCollide', p.get('solid', True)) + boolean('CanTouch', False) + boolean('CastShadow', p.get('solid', True) and not p.get('see')) + cframe('CFrame', p['cf']) + vec('size', p['size'])
             + tag('Color3uint8', 'Color3uint8', 0xFF000000 | c[0] << 16 | c[1] << 8 | c[2]) + tag('token', 'Material', p['mat']) + tag('token', 'shape', SHAPE[p['shape']])
             + tag('float', 'Transparency', p.get('see', 0)) + tag('token', 'TopSurface', 0) + tag('token', 'BottomSurface', 0))
    if p.get('tags'):
        props += tag('BinaryString', 'Tags', base64.b64encode('\0'.join(p['tags']).encode()).decode())
    return item('Part', p['name'], props, kids)


def build():
    global count
    count = 0
    src = ROOT / 'src'
    stones = ''.join(part(p) for p in arena())
    spawn = item('SpawnLocation', 'Start', boolean('Anchored', True) + boolean('CanCollide', False) + boolean('Neutral', True) + tag('int', 'Duration', 0) + tag('float', 'Transparency', 1) + cframe('CFrame', at(0, 0.6, 122)) + vec('size', (12, 1, 12)))
    camera = item('Camera', 'Camera', cframe('CFrame', (0, 46, 150, 1, 0, 0, 0, 0.94, 0.34, 0, -0.34, 0.94)))
    out = '<roblox xmlns:xmime="http://www.w3.org/2005/05/xmlmime" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="http://www.roblox.com/roblox.xsd" version="4">\n'
    out += item('Workspace', 'Workspace', tag('float', 'Gravity', 196.2) + boolean('StreamingEnabled', False), camera + item('Terrain', 'Terrain', boolean('Anchored', True)) + item('Folder', 'Arena', kids=stones) + spawn)
    out += item('Players', 'Players')
    out += item('Lighting', 'Lighting', color3('Ambient', (74, 62, 80)) + color3('OutdoorAmbient', (132, 112, 122)) + color3('ColorShift_Top', (255, 196, 140)) + tag('float', 'Brightness', 2.6)
                + boolean('GlobalShadows', True) + tag('string', 'TimeOfDay', '16:54:00') + tag('float', 'GeographicLatitude', 24) + tag('float', 'EnvironmentDiffuseScale', 0.7) + tag('float', 'EnvironmentSpecularScale', 0.6) + tag('float', 'ExposureCompensation', 0.1),
                item('Sky', 'Sky') + item('Atmosphere', 'Atmosphere', color3('Color', (232, 190, 160)) + color3('Decay', (150, 92, 96)) + tag('float', 'Density', 0.3) + tag('float', 'Offset', 0.2) + tag('float', 'Glare', 0.3) + tag('float', 'Haze', 1.5))
                + item('BloomEffect', 'Bloom', tag('float', 'Intensity', 0.5) + tag('float', 'Size', 22) + tag('float', 'Threshold', 1.6))
                + item('ColorCorrectionEffect', 'Grade', tag('float', 'Saturation', 0.12) + tag('float', 'Contrast', 0.07) + color3('TintColor', (255, 246, 236)))
                + item('SunRaysEffect', 'Rays', tag('float', 'Intensity', 0.06) + tag('float', 'Spread', 0.8)))
    out += item('ReplicatedStorage', 'ReplicatedStorage', kids=folder('Shared', src / 'shared'))
    out += item('ServerScriptService', 'ServerScriptService', kids=folder('Server', src / 'server'))
    # An empty script called Health takes the place of Roblox's own, which would mend everybody.
    health = item('Script', 'Health', '<ProtectedString name="Source"><![CDATA[-- Takes the place of Roblox\'s own healing: the fight decides that (Server/Fight).\n]]></ProtectedString>')
    out += item('StarterPlayer', 'StarterPlayer', tag('float', 'CharacterWalkSpeed', 21) + tag('float', 'CharacterMaxSlopeAngle', 60), item('StarterPlayerScripts', 'StarterPlayerScripts', kids=folder('Client', src / 'client')) + item('StarterCharacterScripts', 'StarterCharacterScripts', kids=health))
    out += item('StarterGui', 'StarterGui', tag('token', 'ScreenOrientation', 2)) + item('SoundService', 'SoundService')
    return out + '</roblox>\n'


if __name__ == '__main__':
    text = build()
    if '--check' in sys.argv:
        if not OUT.exists() or OUT.read_text() != text:
            sys.exit('Elemental.rbxlx is not what the sources make: run python3 roblox/tools/build.py')
        print('Elemental.rbxlx matches its sources')
    else:
        OUT.write_text(text)
        print(f'{OUT.name}: {count} things, {len(text) // 1024} KB')
