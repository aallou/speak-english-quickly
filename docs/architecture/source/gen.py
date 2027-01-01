"""Génère des diagrammes .drawio.svg : SVG lisible sur GitHub + XML draw.io embarqué (éditable dans draw.io)."""
import html, math, sys
from xml.sax.saxutils import escape, quoteattr

C = dict(teal='#193B45', terra='#D97757', sage='#789B83', champ='#F3DFA2', beige='#F7F4EE',
         grey='#4D6470', line='#C9C4BA', white='#FFFFFF', sageD='#52705C', terraD='#A9583C')
FONT = "Inter, Helvetica, Arial, sans-serif"

KINDS = {  # fill, stroke, font
    'app':   (C['teal'], C['teal'], C['white']),
    'svc':   (C['white'], C['teal'], C['teal']),
    'data':  (C['champ'], C['teal'], C['teal']),
    'ext':   (C['beige'], C['grey'], C['grey']),
    'actor': (C['terra'], C['terraD'], C['white']),
    'ok':    (C['sage'], C['sageD'], C['white']),
    'note':  ('#FFFFFF', C['line'], C['grey']),
}

class D:
    def __init__(s, name, w, h, title=None):
        s.name, s.w, s.h = name, w, h; s.nodes = {}; s.order = []; s.edges = []; s.groups = []; s.texts = []; s.lines = []
        if title: s.text(title, 20, 14, w - 40, 30, size=20, bold=True, align='left')
    def group(s, gid, label, x, y, w, h, dashed=True, fill='none'):
        s.groups.append((gid, label, x, y, w, h, dashed, fill))
    def node(s, nid, label, x, y, w=170, h=60, kind='svc', cyl=False, dashed=False):
        s.nodes[nid] = (label, x, y, w, h, kind, cyl, dashed); s.order.append(nid)
    def edge(s, a, b, label='', dashed=False, both=False):
        s.edges.append((a, b, label, dashed, both))
    def text(s, t, x, y, w, h, size=12, bold=False, align='center', color=None):
        s.texts.append((t, x, y, w, h, size, bold, align, color or C['teal']))
    def pline(s, pts, label='', dashed=False, arrow=True, color=None, lpos=None):
        s.lines.append((pts, label, dashed, arrow, color or C['teal'], lpos))

    # ---------- géométrie ----------
    def _center(s, n):
        _, x, y, w, h, *_ = s.nodes[n]; return x + w / 2, y + h / 2
    def _clip(s, n, tx, ty):
        _, x, y, w, h, *_ = s.nodes[n]; cx, cy = x + w / 2, y + h / 2
        dx, dy = tx - cx, ty - cy
        if dx == 0 and dy == 0: return cx, cy
        k = min((w / 2) / abs(dx) if dx else 1e9, (h / 2) / abs(dy) if dy else 1e9)
        return cx + dx * k, cy + dy * k

    # ---------- SVG ----------
    def _svg_text(s, t, x, y, w, h, size, bold, align, color):
        lines = t.split('\n'); lh = size * 1.3
        y0 = y + h / 2 - (len(lines) - 1) * lh / 2 + size * 0.35
        anchor, tx = {'center': ('middle', x + w / 2), 'left': ('start', x), 'right': ('end', x + w)}[align]
        out = []
        for i, l in enumerate(lines):
            b = bold or (l.startswith('**') and l.endswith('**'))
            l = l.strip('*')
            out.append(f'<text x="{tx:.1f}" y="{y0 + i*lh:.1f}" font-family="{FONT}" font-size="{size}" '
                       f'font-weight="{700 if b else 400}" fill="{color}" text-anchor="{anchor}">{escape(l)}</text>')
        return ''.join(out)

    def svg_body(s):
        o = [f'<rect width="{s.w}" height="{s.h}" fill="{C["beige"]}"/>']
        o.append('<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">'
                 f'<path d="M0,0 L10,5 L0,10 z" fill="{C["teal"]}"/></marker>'
                 '<marker id="ag" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">'
                 f'<path d="M0,0 L10,5 L0,10 z" fill="{C["grey"]}"/></marker></defs>')
        for gid, label, x, y, w, h, dashed, fill in s.groups:
            o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="14" fill="{fill if fill!="none" else "none"}" stroke="{C["grey"]}" stroke-width="1.5"{" stroke-dasharray=\"6 4\"" if dashed else ""}/>')
            o.append(s._svg_text(label, x + 14, y + 8, w - 28, 20, 13, True, 'left', C['grey']))
        for t in s.texts: o.append(s._svg_text(*t))
        for pts, label, dashed, arrow, color, lpos in s.lines:
            d = ' '.join(f'{px},{py}' for px, py in pts)
            mk = 'a' if color == C['teal'] else 'ag'
            o.append(f'<polyline points="{d}" fill="none" stroke="{color}" stroke-width="1.6"{" stroke-dasharray=\"5 4\"" if dashed else ""}{f" marker-end=\"url(#{mk})\"" if arrow else ""}/>')
            if label:
                (x1, y1), (x2, y2) = pts[0], pts[-1]
                lx, ly = lpos if lpos else ((x1 + x2) / 2, min(y1, y2) - 8)
                o.append(s._svg_text(label, lx - 200, ly - 8, 400, 16, 12, False, 'center', color))
        for a, b, label, dashed, both in s.edges:
            (ax, ay), (bx, by) = s._center(a), s._center(b)
            x1, y1 = s._clip(a, bx, by); x2, y2 = s._clip(b, ax, ay)
            o.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{C["teal"]}" stroke-width="1.6"'
                     f'{" stroke-dasharray=\"5 4\"" if dashed else ""} marker-end="url(#a)"{" marker-start=\"url(#a)\"" if both else ""}/>')
            if label:
                mx, my = (x1 + x2) / 2, (y1 + y2) / 2
                lines = label.split('\n'); tw = max(len(l) for l in lines) * 6.6 + 12; th = len(lines) * 15.6 + 6
                o.append(f'<rect x="{mx-tw/2:.1f}" y="{my-th/2:.1f}" width="{tw:.1f}" height="{th:.1f}" rx="4" fill="{C["beige"]}"/>')
                o.append(s._svg_text(label, mx - tw / 2, my - th / 2, tw, th, 11.5, False, 'center', C['grey']))
        for nid in s.order:
            label, x, y, w, h, kind, cyl, dashed = s.nodes[nid]; f, st, fc = KINDS[kind]
            da = ' stroke-dasharray="6 4"' if dashed else ''
            if cyl:
                e = 10
                o.append(f'<path d="M{x},{y+e} L{x},{y+h-e} A{w/2},{e} 0 0 0 {x+w},{y+h-e} L{x+w},{y+e} A{w/2},{e} 0 0 0 {x},{y+e} Z" fill="{f}" stroke="{st}" stroke-width="1.6"{da}/>')
                o.append(f'<ellipse cx="{x+w/2}" cy="{y+e}" rx="{w/2}" ry="{e}" fill="{f}" stroke="{st}" stroke-width="1.6"{da}/>')
                o.append(s._svg_text(label, x, y + 2 * e, w, h - 2 * e, 12.5, False, 'center', fc))
            else:
                o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{f}" stroke="{st}" stroke-width="1.6"{da}/>')
                o.append(s._svg_text(label, x + 4, y, w - 8, h, 12.5, False, 'center', fc))
        return ''.join(o)

    # ---------- draw.io ----------
    def _lbl(s, t):
        parts = []
        for l in t.split('\n'):
            if l.startswith('**') and l.endswith('**'): parts.append('<b>' + html.escape(l.strip('*')) + '</b>')
            else: parts.append(html.escape(l))
        return '<br>'.join(parts)
    def mxgraph(s):
        cells = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>']
        a = lambda v: quoteattr(v)
        cells.append(f'<mxCell id="bg" value="" style="rounded=0;fillColor={C["beige"]};strokeColor=none;locked=1;" vertex="1" parent="1"><mxGeometry width="{s.w}" height="{s.h}" as="geometry"/></mxCell>')
        for gid, label, x, y, w, h, dashed, fill in s.groups:
            st = f'rounded=1;arcSize=4;whiteSpace=wrap;html=1;fillColor={fill};strokeColor={C["grey"]};dashed={1 if dashed else 0};verticalAlign=top;align=left;spacingLeft=12;spacingTop=4;fontStyle=1;fontColor={C["grey"]};fontSize=13;'
            cells.append(f'<mxCell id="g_{gid}" value={a(s._lbl(label))} style="{st}" vertex="1" parent="1"><mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>')
        for i, (t, x, y, w, h, size, bold, align, color) in enumerate(s.texts):
            st = f'text;html=1;whiteSpace=wrap;align={align};verticalAlign=middle;fontSize={size};fontStyle={1 if bold else 0};fontColor={color};'
            cells.append(f'<mxCell id="t{i}" value={a(s._lbl(t))} style="{st}" vertex="1" parent="1"><mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>')
        for nid in s.order:
            label, x, y, w, h, kind, cyl, dashed = s.nodes[nid]; f, stc, fc = KINDS[kind]
            shape = 'shape=cylinder3;boundedLbl=1;size=10;' if cyl else 'rounded=1;arcSize=12;'
            st = f'{shape}whiteSpace=wrap;html=1;fillColor={f};strokeColor={stc};fontColor={fc};fontSize=13;dashed={1 if dashed else 0};strokeWidth=1.5;'
            cells.append(f'<mxCell id="n_{nid}" value={a(s._lbl(label))} style="{st}" vertex="1" parent="1"><mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>')
        for i, (p, b, label, dashed, both) in enumerate(s.edges):
            st = f'endArrow=block;endFill=1;{"startArrow=block;startFill=1;" if both else ""}html=1;strokeColor={C["teal"]};strokeWidth=1.5;dashed={1 if dashed else 0};fontSize=12;fontColor={C["grey"]};labelBackgroundColor={C["beige"]};'
            cells.append(f'<mxCell id="e{i}" value={a(s._lbl(label))} style="{st}" edge="1" parent="1" source="n_{p}" target="n_{b}"><mxGeometry relative="1" as="geometry"/></mxCell>')
        for i, (pts, label, dashed, arrow, color, lpos) in enumerate(s.lines):
            st = f'endArrow={"block;endFill=1" if arrow else "none"};html=1;strokeColor={color};strokeWidth=1.5;dashed={1 if dashed else 0};fontSize=12;fontColor={color};verticalAlign=bottom;labelBackgroundColor=none;'
            mids = ''.join(f'<mxPoint x="{px}" y="{py}"/>' for px, py in pts[1:-1])
            arr = f'<Array as="points">{mids}</Array>' if mids else ''
            cells.append(f'<mxCell id="l{i}" value={a(s._lbl(label))} style="{st}" edge="1" parent="1"><mxGeometry relative="1" as="geometry">'
                         f'<mxPoint x="{pts[0][0]}" y="{pts[0][1]}" as="sourcePoint"/><mxPoint x="{pts[-1][0]}" y="{pts[-1][1]}" as="targetPoint"/>{arr}</mxGeometry></mxCell>')
        return (f'<mxGraphModel dx="{s.w}" dy="{s.h}" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" pageWidth="{s.w}" pageHeight="{s.h}" math="0" shadow="0">'
                f'<root>{"".join(cells)}</root></mxGraphModel>')

    def save(s, path):
        mxfile = f'<mxfile host="speakloop-archgen" agent="archgen" version="24.0.0"><diagram id="{s.name}" name="{s.name}">{s.mxgraph()}</diagram></mxfile>'
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" '
               f'width="{s.w}px" height="{s.h}px" viewBox="0 0 {s.w} {s.h}" content={quoteattr(mxfile)}>{s.svg_body()}</svg>')
        open(path, 'w').write(svg)
