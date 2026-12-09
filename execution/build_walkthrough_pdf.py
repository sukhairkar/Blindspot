"""Generate BLINDSPOT_WALKTHROUGH.pdf from WALKTHROUGH.md using ReportLab."""

from __future__ import annotations

import html
import re
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    Preformatted,
    SimpleDocTemplate,
    Spacer,
)

ROOT = Path(__file__).resolve().parent.parent
SRC_MD = ROOT / "WALKTHROUGH.md"
OUT_PDF = ROOT / "BLINDSPOT_WALKTHROUGH.pdf"

DARK_SLATE = colors.HexColor("#141821")
EMERALD = colors.HexColor("#4B8B3B")
BRASS = colors.HexColor("#9B6B24")
INK = colors.HexColor("#1C2026")
MUTED = colors.HexColor("#525B68")
CODE_BG = colors.HexColor("#F3F5F8")
CODE_BORDER = colors.HexColor("#DCE1E8")
CALLOUT_BG = colors.HexColor("#F6F8F5")


def format_inline_md(text: str) -> str:
    """Convert basic inline markdown (**bold**, `code`) to ReportLab XML."""
    escaped = html.escape(text)
    # Inline code
    escaped = re.sub(
        r"`([^`]+)`",
        r'<font name="Courier" size="8.8" color="#1E293B">\1</font>',
        escaped,
    )
    # Bold
    escaped = re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", escaped)
    return escaped


def add_page_number(canvas, doc) -> None:
    canvas.saveState()
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(MUTED)
    canvas.drawString(0.75 * inch, 0.48 * inch, "Blindspot — Architecture & Developer Walkthrough")
    canvas.drawRightString(
        LETTER[0] - 0.75 * inch,
        0.48 * inch,
        f"Page {doc.page}",
    )
    canvas.restoreState()


def build_pdf() -> int:
    md_text = SRC_MD.read_text(encoding="utf-8")
    lines = md_text.splitlines()

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "DocTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=20,
        leading=25,
        textColor=DARK_SLATE,
        spaceAfter=8,
    )
    h2_style = ParagraphStyle(
        "DocH2",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=13.5,
        leading=18,
        textColor=EMERALD,
        spaceBefore=14,
        spaceAfter=6,
        keepWithNext=True,
    )
    h3_style = ParagraphStyle(
        "DocH3",
        parent=styles["Heading3"],
        fontName="Helvetica-Bold",
        fontSize=11,
        leading=15,
        textColor=BRASS,
        spaceBefore=10,
        spaceAfter=4,
        keepWithNext=True,
    )
    body_style = ParagraphStyle(
        "DocBody",
        parent=styles["BodyText"],
        fontName="Helvetica",
        fontSize=9.6,
        leading=14,
        textColor=INK,
        spaceAfter=5,
    )
    bullet_style = ParagraphStyle(
        "DocBullet",
        parent=body_style,
        leftIndent=16,
        firstLineIndent=-9,
        spaceAfter=3.5,
    )
    sub_bullet_style = ParagraphStyle(
        "DocSubBullet",
        parent=body_style,
        leftIndent=30,
        firstLineIndent=-9,
        spaceAfter=3,
    )
    callout_style = ParagraphStyle(
        "DocCallout",
        parent=body_style,
        backColor=CALLOUT_BG,
        borderColor=EMERALD,
        borderWidth=0.6,
        borderPadding=8,
        spaceBefore=4,
        spaceAfter=10,
    )
    code_style = ParagraphStyle(
        "DocCode",
        fontName="Courier",
        fontSize=7.4,
        leading=10.2,
        textColor=INK,
        backColor=CODE_BG,
        borderColor=CODE_BORDER,
        borderWidth=0.5,
        borderPadding=7,
        spaceBefore=4,
        spaceAfter=8,
    )

    story = []
    in_code = False
    code_buf: list[str] = []

    for raw in lines:
        stripped = raw.rstrip()

        if stripped.startswith("```"):
            if in_code:
                story.append(Preformatted("\n".join(code_buf), code_style))
                code_buf = []
                in_code = False
            else:
                in_code = True
            continue

        if in_code:
            ascii_line = (
                stripped.replace("├──", "|--")
                .replace("└──", "`--")
                .replace("│", "|")
                .replace("–", "-")
                .replace("—", "--")
            )
            code_buf.append(ascii_line)
            continue

        if not stripped:
            story.append(Spacer(1, 3))
            continue

        if stripped == "---":
            story.append(Spacer(1, 4))
            story.append(HRFlowable(width="100%", thickness=0.6, color=CODE_BORDER))
            story.append(Spacer(1, 6))
            continue

        if stripped.startswith("# "):
            story.append(Paragraph(format_inline_md(stripped[2:]), title_style))
            continue

        if stripped.startswith("## "):
            story.append(Paragraph(format_inline_md(stripped[3:]), h2_style))
            continue

        if stripped.startswith("### "):
            story.append(Paragraph(format_inline_md(stripped[4:]), h3_style))
            continue

        if stripped.startswith("> "):
            story.append(Paragraph(format_inline_md(stripped[2:]), callout_style))
            continue

        # Indented bullet/numbered sub-item
        sub_match = re.match(r"^\s{2,}(?:-|\d+\.)\s+(.*)$", stripped)
        if sub_match:
            story.append(
                Paragraph(f"• {format_inline_md(sub_match.group(1))}", sub_bullet_style)
            )
            continue

        # Top-level bullet
        if stripped.startswith("- "):
            story.append(
                Paragraph(f"• {format_inline_md(stripped[2:])}", bullet_style)
            )
            continue

        # Top-level numbered item
        num_match = re.match(r"^(\d+\.)\s+(.*)$", stripped)
        if num_match:
            story.append(
                Paragraph(
                    f"<b>{num_match.group(1)}</b> {format_inline_md(num_match.group(2))}",
                    bullet_style,
                )
            )
            continue

        story.append(Paragraph(format_inline_md(stripped), body_style))

    doc = SimpleDocTemplate(
        str(OUT_PDF),
        pagesize=LETTER,
        leftMargin=0.75 * inch,
        rightMargin=0.75 * inch,
        topMargin=0.7 * inch,
        bottomMargin=0.72 * inch,
        title="Blindspot — Architecture & Developer Walkthrough",
        author="Blindspot",
    )
    doc.build(story, onFirstPage=add_page_number, onLaterPages=add_page_number)
    return doc.page


if __name__ == "__main__":
    pages = build_pdf()
    print(f"Generated {OUT_PDF} ({pages} pages, {OUT_PDF.stat().st_size} bytes)")
