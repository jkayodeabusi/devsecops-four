#!/usr/bin/env python3
"""Inject PowerPoint fade-in animations and a fade transition into the deck.

Shapes whose name starts with "aN-" form click group N. On click N every
shape in the group fades in, staggered 250 ms apart in creation order.
pptxgenjs cannot write animations, so this edits slide XML as text and
inserts <p:transition> and <p:timing> just before </p:sld>.
"""
import re
import shutil
import sys
import tempfile
import zipfile
from pathlib import Path

deck = Path(sys.argv[1])
work = Path(tempfile.mkdtemp())
with zipfile.ZipFile(deck) as z:
    z.extractall(work)

SHAPE = re.compile(r'<p:cNvPr id="(\d+)" name="(a(\d+)-[^"]*)"')


def timing(groups):
    ids = iter(range(3, 10000))
    clicks, builds = [], []
    for g in sorted(groups):
        effects = []
        for k, spid in enumerate(groups[g]):
            node = "clickEffect" if k == 0 else "withEffect"
            effects.append(
                f'<p:par><p:cTn id="{next(ids)}" presetID="10" presetClass="entr" presetSubtype="0" fill="hold" nodeType="{node}">'
                f'<p:stCondLst><p:cond delay="{k * 250}"/></p:stCondLst><p:childTnLst>'
                f'<p:set><p:cBhvr><p:cTn id="{next(ids)}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>'
                f'<p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr>'
                f'<p:to><p:strVal val="visible"/></p:to></p:set>'
                f'<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="{next(ids)}" dur="500"/>'
                f'<p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl></p:cBhvr></p:animEffect>'
                f'</p:childTnLst></p:cTn></p:par>')
            builds.append(f'<p:bldP spid="{spid}" grpId="0" animBg="1"/>')
        clicks.append(
            f'<p:par><p:cTn id="{next(ids)}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:childTnLst>'
            f'<p:par><p:cTn id="{next(ids)}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>'
            + "".join(effects) + '</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>')
    # grpId is required on each effect cTn to pair with bldP
    body = "".join(clicks).replace('nodeType="clickEffect"', 'grpId="0" nodeType="clickEffect"').replace('nodeType="withEffect"', 'grpId="0" nodeType="withEffect"')
    return ('<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>'
            '<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>'
            + body +
            '</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>'
            '<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>'
            '</p:childTnLst></p:cTn></p:par></p:tnLst><p:bldLst>' + "".join(builds) + '</p:bldLst></p:timing>')


TRANSITION = '<p:transition spd="med"><p:fade/></p:transition>'
total = 0
for slide in sorted((work / "ppt" / "slides").glob("slide*.xml")):
    xml = slide.read_text(encoding="utf-8")
    groups = {}
    for spid, _name, g in SHAPE.findall(xml):
        groups.setdefault(int(g), []).append(spid)
    insert = TRANSITION + (timing(groups) if groups else "")
    # Schema order inside p:sld: cSld, clrMapOvr, transition, timing, extLst
    if "<p:extLst>" in xml.split("</p:clrMapOvr>")[-1]:
        head, tail = xml.rsplit("<p:extLst>", 1)
        xml = head + insert + "<p:extLst>" + tail
    else:
        xml = xml.replace("</p:sld>", insert + "</p:sld>")
    slide.write_text(xml, encoding="utf-8")
    total += sum(len(v) for v in groups.values())

out = deck.with_suffix(".tmp.pptx")
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for p in sorted(work.rglob("*")):
        if p.is_file():
            arc = p.relative_to(work).as_posix()
            z.write(p, arc, compress_type=zipfile.ZIP_STORED if arc == "[Content_Types].xml" else zipfile.ZIP_DEFLATED)
shutil.move(out, deck)
print(f"animated {total} shapes across {len(list((work / 'ppt' / 'slides').glob('slide*.xml')))} slides")
