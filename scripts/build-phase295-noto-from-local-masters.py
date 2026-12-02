#!/usr/bin/env python3
"""Phase295: build *local* OFL Noto WOFF2 variable subsets from compatible master TTFs.
No network access. Font binaries are deliberately not distributed in the source ZIP.
Requires: python -m pip install fonttools brotli
Inputs from an authorised OFL Noto installation:
  NotoSansDevanagari-{Thin,Regular,Medium,Bold,Black}.ttf
  NotoSans-{Thin,Regular,Medium,Bold,Black}.ttf
The Devanagari normal weight TTF is also used for existing PDF output.
"""
import argparse
import hashlib
import json
import shutil
from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory
from fontTools.designspaceLib import DesignSpaceDocument, AxisDescriptor, SourceDescriptor
from fontTools.ttLib import TTFont
from fontTools import varLib

ROOT = Path(__file__).resolve().parent.parent
MASTERS = (("Thin", 100), ("Regular", 400), ("Medium", 500), ("Bold", 700), ("Black", 900))
SKIP_TABLES = ("GDEF", "GPOS", "GSUB")


def variable_from_masters(src_dir: Path, family: str, out: Path) -> dict:
    masters = [(name, weight, src_dir / f"{family}-{name}.ttf") for name, weight in MASTERS]
    for _, _, path in masters:
        if not path.is_file():
            raise FileNotFoundError(f"Missing original OFL font: {path}")
    tt = [TTFont(str(p)) for _, _, p in masters]
    glyph_order = tt[1].getGlyphOrder()
    if any(font.getGlyphOrder() != glyph_order for font in tt):
        raise ValueError(f"{family}: glyph orders differ. Cannot safely interpolate.")
    if any(font["head"].unitsPerEm != tt[1]["head"].unitsPerEm for font in tt):
        raise ValueError(f"{family}: UPM differs.")
    with TemporaryDirectory(prefix="jgb295-noto-") as scratch:
        temp = Path(scratch)
        document = DesignSpaceDocument()
        axis = AxisDescriptor()
        axis.name, axis.tag, axis.minimum, axis.default, axis.maximum = (
            "Weight", "wght", 100, 400, 900
        )
        document.addAxis(axis)
        for (name, weight, _), font in zip(masters, tt):
            # The distributions' static GSUB/GPOS tables have per-weight
            # lookup numbering differences; keep the shaping tables from
            # Regular intact, while interpolating the outlines/metrics.
            for tag in SKIP_TABLES:
                if tag in font:
                    del font[tag]
            path = temp / (name + ".ttf")
            font.save(path)
            source = SourceDescriptor()
            source.name, source.path, source.location = name, str(path), {"Weight": weight}
            source.familyName, source.styleName = family, name
            document.addSource(source)
        ds_path = temp / "sources.designspace"
        document.write(ds_path)
        variable, _, _ = varLib.build(str(ds_path), optimize=True)
    regular = TTFont(str(src_dir / f"{family}-Regular.ttf"))
    for tag in SKIP_TABLES:
        if tag in regular:
            variable[tag] = deepcopy(regular[tag])
    axes = variable["fvar"].axes
    if len(axes) != 1 or axes[0].axisTag != "wght" or (axes[0].minValue, axes[0].maxValue) != (100, 900):
        raise ValueError(f"{family}: variable weight axis invalid")
    out.parent.mkdir(parents=True, exist_ok=True)
    variable.flavor = "woff2"
    variable.save(str(out))
    checked = TTFont(str(out))
    if "fvar" not in checked or "GSUB" not in checked or "GPOS" not in checked:
        raise ValueError(f"{family}: font missing weight variation or shaping tables")
    cmap = checked.getBestCmap()
    representative = (0x0915, 0x093F, 0x0924) if family == "NotoSansDevanagari" else (0x0041, 0x0061, 0x0030)
    if not all(ch in cmap for ch in representative):
        raise ValueError(f"{family}: required Devanagari/Latin sample glyphs absent")
    return {"name":out.name,"sha256":hashlib.sha256(out.read_bytes()).hexdigest(),
            "bytes":out.stat().st_size,"family_source":family,"weights":[100,400,500,700,900]}


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--font-dir", type=Path, required=True, help="Directory with 10 authorised Noto static TTF masters")
    p.add_argument("--license-file", type=Path, required=True, help="Accompanying OFL license text")
    p.add_argument("--root", type=Path, default=ROOT)
    a = p.parse_args()
    lic = a.license_file.read_text(encoding="utf-8")
    if "Open Font License" not in lic and "OFL-1.1" not in lic:
        raise ValueError("A genuine source OFL license must be supplied")
    dest = a.root / "public/assets/fonts"
    files = [variable_from_masters(a.font_dir, "NotoSansDevanagari", dest/"NotoSansDevanagari-Variable.woff2"),
             variable_from_masters(a.font_dir, "NotoSans", dest/"NotoSansDevanagari-Latin-Variable.woff2")]
    ttf = a.font_dir/"NotoSansDevanagari-Regular.ttf"
    pdf = a.root/"public/fonts/NotoSansDevanagari-Regular.ttf"
    pdf.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(ttf,pdf)
    files.append({"name":str(pdf.relative_to(a.root)),
                  "sha256":hashlib.sha256(pdf.read_bytes()).hexdigest(),"bytes":pdf.stat().st_size,
                  "family_source":"NotoSansDevanagari"})
    notice = a.root/"public/fonts/NOTO_LICENSE_AND_NOTICES.txt"
    notice.write_text(lic,encoding="utf-8")
    manifest = a.root/"validation/PHASE295_LOCAL_NOTO_PROVENANCE.json"
    manifest.parent.mkdir(parents=True,exist_ok=True)
    manifest.write_text(json.dumps({
        "source":"local OFL-licensed static master TTFs; not the official Google Fonts variable downloads",
        "generated_with":"fontTools.varLib; GSUB/GPOS/GDEF copied from regular master",
        "license":"public/fonts/NOTO_LICENSE_AND_NOTICES.txt","files":files},ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(f"Noto local files: {len(files)}/3 generated and validated; {manifest}")


if __name__ == "__main__":
    main()
