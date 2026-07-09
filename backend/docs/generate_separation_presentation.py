#!/usr/bin/env python3
"""Generate HRMS Separation Management Module PowerPoint presentation."""

from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_AUTO_SHAPE_TYPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.util import Inches, Pt

# Theme colors
BLUE = RGBColor(0x0F, 0x4C, 0x81)
BLUE_LIGHT = RGBColor(0x3B, 0x82, 0xF6)
GREY = RGBColor(0x6B, 0x72, 0x80)
GREY_LIGHT = RGBColor(0xF2, 0xF4, 0xF7)
GREY_DARK = RGBColor(0x37, 0x41, 0x51)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
GREEN = RGBColor(0x05, 0x96, 0x69)
AMBER = RGBColor(0xD9, 0x77, 0x06)
RED = RGBColor(0xDC, 0x26, 0x26)

FONT = "Calibri"
OUTPUT = Path(__file__).parent / "HRMS_Separation_Management_Module.pptx"


def set_slide_bg(slide, color=WHITE):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_header_bar(slide, title, subtitle=None):
    bar = slide.shapes.add_shape(
        MSO_AUTO_SHAPE_TYPE.RECTANGLE, Inches(0), Inches(0), Inches(13.333), Inches(1.05)
    )
    bar.fill.solid()
    bar.fill.fore_color.rgb = BLUE
    bar.line.fill.background()

    tb = slide.shapes.add_textbox(Inches(0.5), Inches(0.18), Inches(12), Inches(0.55))
    p = tb.text_frame.paragraphs[0]
    p.text = title
    p.font.name = FONT
    p.font.size = Pt(28)
    p.font.bold = True
    p.font.color.rgb = WHITE

    if subtitle:
        sb = slide.shapes.add_textbox(Inches(0.5), Inches(0.68), Inches(12), Inches(0.35))
        sp = sb.text_frame.paragraphs[0]
        sp.text = subtitle
        sp.font.name = FONT
        sp.font.size = Pt(14)
        sp.font.color.rgb = RGBColor(0xDB, 0xEA, 0xFE)


def add_bullets(text_frame, items, size=14, color=GREY_DARK, bold_first=False):
    text_frame.clear()
    for i, item in enumerate(items):
        p = text_frame.paragraphs[0] if i == 0 else text_frame.add_paragraph()
        p.text = item
        p.font.name = FONT
        p.font.size = Pt(size)
        p.font.color.rgb = color
        p.level = 0
        p.space_after = Pt(6)
        if bold_first and i == 0:
            p.font.bold = True


def add_footer(slide, text="Simbiotik HRMS  |  Separation Management Module  |  Confidential"):
    fb = slide.shapes.add_textbox(Inches(0.5), Inches(7.05), Inches(12.3), Inches(0.3))
    p = fb.text_frame.paragraphs[0]
    p.text = text
    p.font.name = FONT
    p.font.size = Pt(9)
    p.font.color.rgb = GREY
    p.alignment = PP_ALIGN.CENTER


def add_card(slide, left, top, width, height, title, items, accent=BLUE):
    card = slide.shapes.add_shape(
        MSO_AUTO_SHAPE_TYPE.ROUNDED_RECTANGLE, left, top, width, height
    )
    card.fill.solid()
    card.fill.fore_color.rgb = GREY_LIGHT
    card.line.color.rgb = RGBColor(0xE5, 0xE7, 0xEB)

    accent_bar = slide.shapes.add_shape(
        MSO_AUTO_SHAPE_TYPE.RECTANGLE, left, top, Inches(0.08), height
    )
    accent_bar.fill.solid()
    accent_bar.fill.fore_color.rgb = accent
    accent_bar.line.fill.background()

    tb = slide.shapes.add_textbox(left + Inches(0.2), top + Inches(0.12), width - Inches(0.35), height - Inches(0.2))
    tf = tb.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = title
    p.font.name = FONT
    p.font.size = Pt(14)
    p.font.bold = True
    p.font.color.rgb = BLUE
    p.space_after = Pt(8)

    for item in items:
        bp = tf.add_paragraph()
        bp.text = f"• {item}"
        bp.font.name = FONT
        bp.font.size = Pt(11)
        bp.font.color.rgb = GREY_DARK
        bp.space_after = Pt(3)


def add_flow_box(slide, left, top, width, height, text, fill=BLUE_LIGHT):
    box = slide.shapes.add_shape(
        MSO_AUTO_SHAPE_TYPE.ROUNDED_RECTANGLE, left, top, width, height
    )
    box.fill.solid()
    box.fill.fore_color.rgb = fill
    box.line.fill.background()
    tf = box.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]
    p.text = text
    p.font.name = FONT
    p.font.size = Pt(10)
    p.font.bold = True
    p.font.color.rgb = WHITE
    p.alignment = PP_ALIGN.CENTER


def add_arrow_down(slide, left, top):
    arrow = slide.shapes.add_shape(
        MSO_AUTO_SHAPE_TYPE.DOWN_ARROW, left, top, Inches(0.35), Inches(0.28)
    )
    arrow.fill.solid()
    arrow.fill.fore_color.rgb = GREY
    arrow.line.fill.background()


def build_presentation():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    # ── Slide 1: Title ──
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    hero = slide.shapes.add_shape(
        MSO_AUTO_SHAPE_TYPE.RECTANGLE, Inches(0), Inches(0), Inches(13.333), Inches(7.5)
    )
    hero.fill.solid()
    hero.fill.fore_color.rgb = BLUE
    hero.line.fill.background()

    accent = slide.shapes.add_shape(
        MSO_AUTO_SHAPE_TYPE.RECTANGLE, Inches(0), Inches(0), Inches(0.25), Inches(7.5)
    )
    accent.fill.solid()
    accent.fill.fore_color.rgb = BLUE_LIGHT
    accent.line.fill.background()

    title = slide.shapes.add_textbox(Inches(0.8), Inches(2.0), Inches(8.5), Inches(1.2))
    tp = title.text_frame.paragraphs[0]
    tp.text = "HRMS – Separation Management Module"
    tp.font.name = FONT
    tp.font.size = Pt(40)
    tp.font.bold = True
    tp.font.color.rgb = WHITE

    sub = slide.shapes.add_textbox(Inches(0.8), Inches(3.3), Inches(8), Inches(0.6))
    sp = sub.text_frame.paragraphs[0]
    sp.text = "Automating the Employee Exit Lifecycle"
    sp.font.name = FONT
    sp.font.size = Pt(22)
    sp.font.color.rgb = RGBColor(0xDB, 0xEA, 0xFE)

    meta = slide.shapes.add_textbox(Inches(0.8), Inches(4.2), Inches(6), Inches(1.2))
    mp = meta.text_frame.paragraphs[0]
    mp.text = "Simbiotik Solutions\nHR Leadership  ·  Management Review  ·  July 2026"
    mp.font.name = FONT
    mp.font.size = Pt(14)
    mp.font.color.rgb = WHITE

    # Workflow placeholder on right
    wf = slide.shapes.add_shape(
        MSO_AUTO_SHAPE_TYPE.ROUNDED_RECTANGLE, Inches(9.2), Inches(1.5), Inches(3.6), Inches(4.5)
    )
    wf.fill.solid()
    wf.fill.fore_color.rgb = RGBColor(0x1E, 0x5A, 0x8E)
    wf.line.color.rgb = BLUE_LIGHT
    wft = wf.text_frame
    wft.paragraphs[0].text = "Exit Workflow"
    wft.paragraphs[0].font.name = FONT
    wft.paragraphs[0].font.size = Pt(14)
    wft.paragraphs[0].font.bold = True
    wft.paragraphs[0].font.color.rgb = WHITE
    wft.paragraphs[0].alignment = PP_ALIGN.CENTER
    steps = ["Resign", "Approve", "Notice", "Clearance", "Separate"]
    for s in steps:
        p = wft.add_paragraph()
        p.text = f"→  {s}"
        p.font.name = FONT
        p.font.size = Pt(12)
        p.font.color.rgb = WHITE
        p.alignment = PP_ALIGN.CENTER

    # ── Slide 2: Purpose & Vision ──
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_header_bar(slide, "Purpose of Separation Management")
    add_card(
        slide, Inches(0.5), Inches(1.35), Inches(6.2), Inches(5.2),
        "Strategic Purpose",
        [
            "Automate the complete resignation process",
            "Standardize employee exit procedures",
            "Improve compliance with organizational policies",
            "Reduce manual HR workload",
            "Enhance employee experience during exit",
            "Generate analytical insights for retention",
        ],
    )
    # Timeline visual
    tl_title = slide.shapes.add_textbox(Inches(7.0), Inches(1.35), Inches(5.8), Inches(0.4))
    tl_title.text_frame.paragraphs[0].text = "Employee → Separation Timeline"
    tl_title.text_frame.paragraphs[0].font.name = FONT
    tl_title.text_frame.paragraphs[0].font.size = Pt(14)
    tl_title.text_frame.paragraphs[0].font.bold = True
    tl_title.text_frame.paragraphs[0].font.color.rgb = BLUE

    timeline_steps = [
        ("Join", BLUE_LIGHT),
        ("Active", GREEN),
        ("Resign", AMBER),
        ("Notice", AMBER),
        ("Clearance", BLUE),
        ("Separated", GREY),
    ]
    x = Inches(7.0)
    for i, (label, color) in enumerate(timeline_steps):
        add_flow_box(slide, x, Inches(2.0), Inches(1.5), Inches(0.55), label, color)
        if i < len(timeline_steps) - 1:
            arr = slide.shapes.add_shape(
                MSO_AUTO_SHAPE_TYPE.RIGHT_ARROW, x + Inches(1.55), Inches(2.15), Inches(0.35), Inches(0.25)
            )
            arr.fill.solid()
            arr.fill.fore_color.rgb = GREY
            arr.line.fill.background()
        x += Inches(1.0)

    vision = slide.shapes.add_textbox(Inches(7.0), Inches(3.2), Inches(5.8), Inches(3.2))
    vf = vision.text_frame
    vf.word_wrap = True
    vp = vf.paragraphs[0]
    vp.text = "Vision Statement"
    vp.font.name = FONT
    vp.font.size = Pt(14)
    vp.font.bold = True
    vp.font.color.rgb = BLUE
    vp2 = vf.add_paragraph()
    vp2.text = (
        "A unified, policy-driven exit platform that ensures every employee separation "
        "is compliant, transparent, and completed efficiently — from first resignation "
        "to final relieving letter."
    )
    vp2.font.name = FONT
    vp2.font.size = Pt(13)
    vp2.font.color.rgb = GREY_DARK
    add_footer(slide)

    # ── Slide 3: Business Objectives ──
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_header_bar(slide, "Business Objectives")
    objectives = [
        ("Automated\nResignation", "Digital submission & validation"),
        ("Standardized\nWorkflow", "Consistent exit across org"),
        ("Department\nClearances", "Multi-dept sign-off automation"),
        ("Retention\nDiscussions", "Negotiate before acceptance"),
        ("Document\nGeneration", "Auto PDF exit letters"),
        ("Attrition\nAnalytics", "Data-driven HR insights"),
    ]
    col, row = 0, 0
    for i, (title, desc) in enumerate(objectives):
        left = Inches(0.6 + col * 4.2)
        top = Inches(1.5 + row * 2.6)
        card = slide.shapes.add_shape(
            MSO_AUTO_SHAPE_TYPE.ROUNDED_RECTANGLE, left, top, Inches(3.8), Inches(2.2)
        )
        card.fill.solid()
        card.fill.fore_color.rgb = GREY_LIGHT
        card.line.color.rgb = RGBColor(0xE5, 0xE7, 0xEB)
        icon = slide.shapes.add_shape(
            MSO_AUTO_SHAPE_TYPE.OVAL, left + Inches(0.25), top + Inches(0.25), Inches(0.55), Inches(0.55)
        )
        icon.fill.solid()
        icon.fill.fore_color.rgb = BLUE
        icon.line.fill.background()
        num = slide.shapes.add_textbox(left + Inches(0.38), top + Inches(0.32), Inches(0.3), Inches(0.3))
        num.text_frame.paragraphs[0].text = str(i + 1)
        num.text_frame.paragraphs[0].font.name = FONT
        num.text_frame.paragraphs[0].font.size = Pt(14)
        num.text_frame.paragraphs[0].font.bold = True
        num.text_frame.paragraphs[0].font.color.rgb = WHITE
        tt = slide.shapes.add_textbox(left + Inches(0.25), top + Inches(0.95), Inches(3.3), Inches(1.1))
        tf = tt.text_frame
        tf.word_wrap = True
        p1 = tf.paragraphs[0]
        p1.text = title.replace("\n", " ")
        p1.font.name = FONT
        p1.font.size = Pt(14)
        p1.font.bold = True
        p1.font.color.rgb = BLUE
        p2 = tf.add_paragraph()
        p2.text = desc
        p2.font.name = FONT
        p2.font.size = Pt(11)
        p2.font.color.rgb = GREY
        col += 1
        if col >= 3:
            col = 0
            row += 1
    add_footer(slide)

    # ── Slide 4: Stakeholders ──
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_header_bar(slide, "Key Stakeholders")
    rows = [
        ("Employee", "Submit resignation, complete exit formalities"),
        ("Reporting Manager", "Review, retention discussion, approve handover"),
        ("HR", "Configure policies, exit interview, approve separation"),
        ("Finance", "Verify dues, loans, final settlement approval"),
        ("Payroll", "Process final salary and statutory benefits"),
        ("IT", "Recover assets and revoke system access"),
        ("Administration", "Collect company assets and facility clearance"),
    ]
    tbl = slide.shapes.add_table(len(rows) + 1, 2, Inches(0.5), Inches(1.4), Inches(8.5), Inches(5.0)).table
    tbl.columns[0].width = Inches(2.2)
    tbl.columns[1].width = Inches(6.3)
    headers = ["Role", "Responsibilities"]
    for c, h in enumerate(headers):
        cell = tbl.cell(0, c)
        cell.text = h
        cell.fill.solid()
        cell.fill.fore_color.rgb = BLUE
        for p in cell.text_frame.paragraphs:
            p.font.name = FONT
            p.font.size = Pt(12)
            p.font.bold = True
            p.font.color.rgb = WHITE
    for r, (role, resp) in enumerate(rows, 1):
        tbl.cell(r, 0).text = role
        tbl.cell(r, 1).text = resp
        for c in range(2):
            for p in tbl.cell(r, c).text_frame.paragraphs:
                p.font.name = FONT
                p.font.size = Pt(11)
                p.font.color.rgb = GREY_DARK

    # Org hierarchy visual
    org = slide.shapes.add_textbox(Inches(9.3), Inches(1.5), Inches(3.5), Inches(4.8))
    of = org.text_frame
    of.paragraphs[0].text = "Organization Hierarchy"
    of.paragraphs[0].font.name = FONT
    of.paragraphs[0].font.size = Pt(13)
    of.paragraphs[0].font.bold = True
    of.paragraphs[0].font.color.rgb = BLUE
    hierarchy = ["HR Leadership", "  ↓", "HR / Manager", "  ↓", "Employee", "  ↓", "Exit Workflow", "  ↓", "Dept Teams"]
    for h in hierarchy:
        p = of.add_paragraph()
        p.text = h
        p.font.name = FONT
        p.font.size = Pt(12)
        p.font.color.rgb = GREY_DARK
    add_footer(slide)

    # ── Slide 5: End-to-End Process ──
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_header_bar(slide, "Employee Separation Workflow")
    steps = [
        "Employee\nResignation",
        "Manager\nReview",
        "HR\nApproval",
        "Notice\nPeriod",
        "Department\nClearances",
        "Exit\nInterview",
        "Final\nSettlement",
        "Document\nGeneration",
        "Employee\nSeparation",
    ]
    x = Inches(0.35)
    for i, step in enumerate(steps):
        add_flow_box(slide, x, Inches(2.8), Inches(1.25), Inches(0.85), step, BLUE if i % 2 == 0 else BLUE_LIGHT)
        if i < len(steps) - 1:
            arr = slide.shapes.add_shape(
                MSO_AUTO_SHAPE_TYPE.RIGHT_ARROW, x + Inches(1.28), Inches(3.1), Inches(0.22), Inches(0.22)
            )
            arr.fill.solid()
            arr.fill.fore_color.rgb = GREY
            arr.line.fill.background()
        x += Inches(1.42)

    note = slide.shapes.add_textbox(Inches(0.5), Inches(4.2), Inches(12.3), Inches(2.5))
    nf = note.text_frame
    nf.paragraphs[0].text = "Automated end-to-end workflow ensures policy compliance at every stage"
    nf.paragraphs[0].font.name = FONT
    nf.paragraphs[0].font.size = Pt(14)
    nf.paragraphs[0].font.color.rgb = GREY_DARK
    for item in [
        "✓  Sequential approvals with audit trail",
        "✓  Parallel department clearances after notice period",
        "✓  Auto-generated exit documents upon completion",
    ]:
        p = nf.add_paragraph()
        p.text = item
        p.font.name = FONT
        p.font.size = Pt(13)
        p.font.color.rgb = GREEN
    add_footer(slide)

    # ── Slide 6: Resignation Lifecycle ──
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_header_bar(slide, "Resignation Lifecycle")
    statuses = [
        ("Draft", GREY),
        ("Submitted", BLUE_LIGHT),
        ("Pending Manager\nApproval", AMBER),
        ("Pending HR\nApproval", AMBER),
        ("Approved", GREEN),
        ("Notice Period", BLUE_LIGHT),
        ("Clearance", BLUE),
        ("Separated", GREY_DARK),
    ]
    y = Inches(1.5)
    for i, (status, color) in enumerate(statuses):
        add_flow_box(slide, Inches(5.2), y, Inches(2.8), Inches(0.6), status, color)
        if i < len(statuses) - 1:
            add_arrow_down(slide, Inches(6.45), y + Inches(0.62))
        y += Inches(0.72)

    legend = slide.shapes.add_textbox(Inches(0.5), Inches(1.5), Inches(4.5), Inches(5))
    lf = legend.text_frame
    lf.paragraphs[0].text = "Status Color Key"
    lf.paragraphs[0].font.name = FONT
    lf.paragraphs[0].font.size = Pt(14)
    lf.paragraphs[0].font.bold = True
    lf.paragraphs[0].font.color.rgb = BLUE
    for label, color in [("Draft / Closed", GREY), ("In Progress", AMBER), ("Active / Approved", GREEN), ("System Processing", BLUE)]:
        p = lf.add_paragraph()
        p.text = f"■  {label}"
        p.font.name = FONT
        p.font.size = Pt(12)
        p.font.color.rgb = color
    add_footer(slide)

    # ── Slide 7: Retention Management ──
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_header_bar(slide, "Employee Retention & Negotiation")
    add_flow_box(slide, Inches(5.5), Inches(1.5), Inches(2.5), Inches(0.55), "Employee Resigns", RED)
    add_arrow_down(slide, Inches(6.55), Inches(2.08))
    add_flow_box(slide, Inches(5.0), Inches(2.4), Inches(3.5), Inches(0.55), "Manager Retention Discussion", AMBER)
    add_arrow_down(slide, Inches(6.55), Inches(2.98))

    offers = ["Salary Revision", "Promotion", "Dept Transfer", "Flexible Work"]
    ox = Inches(3.8)
    for offer in offers:
        add_flow_box(slide, ox, Inches(3.5), Inches(1.35), Inches(0.65), offer, BLUE_LIGHT)
        ox += Inches(1.45)

    add_arrow_down(slide, Inches(6.55), Inches(4.2))
    add_flow_box(slide, Inches(5.5), Inches(4.55), Inches(2.5), Inches(0.55), "Outcome", BLUE)

    add_card(slide, Inches(0.5), Inches(5.3), Inches(5.5), Inches(1.4), "Withdraw Resignation", ["Employee stays; separation cancelled"], GREEN)
    add_card(slide, Inches(6.8), Inches(5.3), Inches(5.5), Inches(1.4), "Continue Separation", ["Proceed to manager approval workflow"], RED)
    add_footer(slide)

    # ── Slide 8: Notice Period ──
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_header_bar(slide, "Notice Period Tracking")
    cards = [
        ("Notice Start Date", "Auto-calculated on HR approval"),
        ("Last Working Day", "Based on policy & category"),
        ("Remaining Days", "Live countdown tracker"),
        ("Attendance Tracking", "Present/Absent during notice"),
        ("Auto Notifications", "7-day & 1-day reminders"),
    ]
    cx = Inches(0.5)
    for title, desc in cards:
        add_card(slide, cx, Inches(1.5), Inches(2.35), Inches(2.0), title, [desc])
        cx += Inches(2.5)

    prog = slide.shapes.add_textbox(Inches(0.5), Inches(4.0), Inches(12.3), Inches(2.5))
    pf = prog.text_frame
    pf.paragraphs[0].text = "Notice Period Progress Tracker"
    pf.paragraphs[0].font.name = FONT
    pf.paragraphs[0].font.size = Pt(14)
    pf.paragraphs[0].font.bold = True
    pf.paragraphs[0].font.color.rgb = BLUE
    bar_bg = slide.shapes.add_shape(
        MSO_AUTO_SHAPE_TYPE.ROUNDED_RECTANGLE, Inches(0.5), Inches(4.6), Inches(12.3), Inches(0.45)
    )
    bar_bg.fill.solid()
    bar_bg.fill.fore_color.rgb = GREY_LIGHT
    bar_bg.line.fill.background()
    bar_fill = slide.shapes.add_shape(
        MSO_AUTO_SHAPE_TYPE.ROUNDED_RECTANGLE, Inches(0.5), Inches(4.6), Inches(8.2), Inches(0.45)
    )
    bar_fill.fill.solid()
    bar_fill.fill.fore_color.rgb = BLUE
    bar_fill.line.fill.background()
    lbl = slide.shapes.add_textbox(Inches(0.5), Inches(5.2), Inches(12), Inches(0.4))
    lbl.text_frame.paragraphs[0].text = "Day 1 ──────────────────────────────── Day 30  |  20 days remaining"
    lbl.text_frame.paragraphs[0].font.name = FONT
    lbl.text_frame.paragraphs[0].font.size = Pt(12)
    lbl.text_frame.paragraphs[0].font.color.rgb = GREY
    add_footer(slide)

    # ── Slide 9: Clearance Swimlane ──
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_header_bar(slide, "Automated Clearance Process", "Parallel department task assignment on HR approval")
    depts = ["HR", "Manager", "IT", "Finance", "Administration", "Payroll"]
    y = Inches(1.5)
    for dept in depts:
        lane = slide.shapes.add_shape(
            MSO_AUTO_SHAPE_TYPE.ROUNDED_RECTANGLE, Inches(0.5), y, Inches(12.3), Inches(0.75)
        )
        lane.fill.solid()
        lane.fill.fore_color.rgb = GREY_LIGHT
        lane.line.color.rgb = RGBColor(0xE5, 0xE7, 0xEB)
        label = slide.shapes.add_textbox(Inches(0.65), y + Inches(0.15), Inches(1.5), Inches(0.45))
        label.text_frame.paragraphs[0].text = dept
        label.text_frame.paragraphs[0].font.name = FONT
        label.text_frame.paragraphs[0].font.size = Pt(12)
        label.text_frame.paragraphs[0].font.bold = True
        label.text_frame.paragraphs[0].font.color.rgb = BLUE
        task = slide.shapes.add_textbox(Inches(2.3), y + Inches(0.15), Inches(9.5), Inches(0.45))
        task.text_frame.paragraphs[0].text = "→  Auto-assigned clearance tasks  |  Email + in-app notification sent"
        task.text_frame.paragraphs[0].font.name = FONT
        task.text_frame.paragraphs[0].font.size = Pt(11)
        task.text_frame.paragraphs[0].font.color.rgb = GREY_DARK
        y += Inches(0.9)
    add_footer(slide)

    # ── Slide 10: Clearance Checklist Matrix ──
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_header_bar(slide, "Department-wise Clearance")
    matrix = [
        ("IT", "✓ Laptop Return  ✓ Email Disable  ✓ VPN Removal  ✓ ID Card  ✓ Licenses"),
        ("Finance", "✓ Expense Claims  ✓ Loan Clearance  ✓ Advance Settlement  ✓ F&F Approved"),
        ("Administration", "✓ Access Card  ✓ Locker Key  ✓ Parking Pass"),
        ("Manager", "✓ Knowledge Transfer  ✓ Project Handover  ✓ Pending Tasks Closed"),
        ("HR", "✓ Exit Interview  ✓ Documents Generated  ✓ Employee Status Updated"),
        ("Payroll", "✓ Final Salary  ✓ Statutory Benefits  ✓ Settlement Processed"),
    ]
    tbl = slide.shapes.add_table(len(matrix) + 1, 2, Inches(0.5), Inches(1.4), Inches(12.3), Inches(5.2)).table
    tbl.columns[0].width = Inches(2.0)
    tbl.columns[1].width = Inches(10.3)
    for c, h in enumerate(["Department", "Checklist Items"]):
        cell = tbl.cell(0, c)
        cell.text = h
        cell.fill.solid()
        cell.fill.fore_color.rgb = BLUE
        for p in cell.text_frame.paragraphs:
            p.font.name = FONT
            p.font.size = Pt(12)
            p.font.bold = True
            p.font.color.rgb = WHITE
    for r, (dept, items) in enumerate(matrix, 1):
        tbl.cell(r, 0).text = dept
        tbl.cell(r, 1).text = items
        for c in range(2):
            for p in tbl.cell(r, c).text_frame.paragraphs:
                p.font.name = FONT
                p.font.size = Pt(11)
                p.font.color.rgb = GREY_DARK if c == 1 else BLUE
                if c == 0:
                    p.font.bold = True
    add_footer(slide)

    # ── Slide 11: Exit Interview & KT ──
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_header_bar(slide, "Exit Interview & Knowledge Transfer")
    add_card(
        slide, Inches(0.5), Inches(1.4), Inches(6.0), Inches(5.3),
        "Exit Interview",
        [
            "Job satisfaction rating",
            "Reason for leaving",
            "Manager feedback",
            "Organization feedback",
            "Suggestions for improvement",
            "Rehire eligibility flag",
        ],
    )
    add_card(
        slide, Inches(6.8), Inches(1.4), Inches(6.0), Inches(5.3),
        "Knowledge Transfer",
        [
            "Upload KT documents (PDF)",
            "Assign replacement employee",
            "Manager review & approval",
            "Completion tracking dashboard",
            "Block separation until KT approved",
        ],
        accent=GREEN,
    )
    add_footer(slide)

    # ── Slide 12: Settlement & Documents ──
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_header_bar(slide, "Automated Employee Exit Documentation")
    add_card(
        slide, Inches(0.5), Inches(1.4), Inches(6.0), Inches(5.3),
        "Final Settlement",
        ["Basic salary", "Leave encashment", "Bonus & incentives", "Recoveries", "Deductions", "Net payable amount"],
    )
    add_card(
        slide, Inches(6.8), Inches(1.4), Inches(6.0), Inches(5.3),
        "Generated Documents (PDF)",
        [
            "Resignation acceptance letter",
            "Relieving letter",
            "Experience certificate",
            "No due certificate",
            "Service certificate",
            "Full & final settlement statement",
        ],
        accent=BLUE_LIGHT,
    )
    add_footer(slide)

    # ── Slide 13: Dashboard & Notifications ──
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_header_bar(slide, "Real-Time HR Dashboard")
    widgets = [
        "Total Resignations", "Pending Approvals", "Serving Notice", "Exit Interviews Due",
        "Pending Clearances", "Settlement Pending", "Avg Exit Time", "Attrition Rate",
    ]
    wx, wy = Inches(0.4), Inches(1.4)
    for i, w in enumerate(widgets):
        box = slide.shapes.add_shape(
            MSO_AUTO_SHAPE_TYPE.ROUNDED_RECTANGLE, wx, wy, Inches(3.0), Inches(1.1)
        )
        box.fill.solid()
        box.fill.fore_color.rgb = GREY_LIGHT
        box.line.color.rgb = RGBColor(0xE5, 0xE7, 0xEB)
        val = slide.shapes.add_textbox(wx + Inches(0.15), wy + Inches(0.1), Inches(2.7), Inches(0.45))
        val.text_frame.paragraphs[0].text = str([12, 5, 8, 3, 6, 2, "18d", "8.2%"][i])
        val.text_frame.paragraphs[0].font.name = FONT
        val.text_frame.paragraphs[0].font.size = Pt(22)
        val.text_frame.paragraphs[0].font.bold = True
        val.text_frame.paragraphs[0].font.color.rgb = BLUE
        lbl = slide.shapes.add_textbox(wx + Inches(0.15), wy + Inches(0.55), Inches(2.7), Inches(0.45))
        lbl.text_frame.paragraphs[0].text = w
        lbl.text_frame.paragraphs[0].font.name = FONT
        lbl.text_frame.paragraphs[0].font.size = Pt(10)
        lbl.text_frame.paragraphs[0].font.color.rgb = GREY
        wx += Inches(3.2)
        if (i + 1) % 4 == 0:
            wx = Inches(0.4)
            wy += Inches(1.3)

    notif = slide.shapes.add_textbox(Inches(0.5), Inches(4.5), Inches(12.3), Inches(2.2))
    nf = notif.text_frame
    nf.paragraphs[0].text = "Notification Flow:  Employee  →  Manager  →  HR  →  Finance  →  IT  →  Admin"
    nf.paragraphs[0].font.name = FONT
    nf.paragraphs[0].font.size = Pt(13)
    nf.paragraphs[0].font.bold = True
    nf.paragraphs[0].font.color.rgb = BLUE
    p2 = nf.add_paragraph()
    p2.text = "Automated email + in-app alerts at every workflow stage — submission, approval, clearance, settlement, completion"
    p2.font.name = FONT
    p2.font.size = Pt(12)
    p2.font.color.rgb = GREY_DARK
    add_footer(slide)

    # ── Slide 14: Analytics & Reports ──
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_header_bar(slide, "HR Analytics & Reporting")
    charts = [
        ("Dept-wise Attrition", Inches(0.5), Inches(1.4)),
        ("Location Attrition", Inches(4.5), Inches(1.4)),
        ("Monthly Trend", Inches(8.5), Inches(1.4)),
        ("Voluntary vs Involuntary", Inches(0.5), Inches(3.8)),
        ("Top Reasons", Inches(4.5), Inches(3.8)),
        ("Experience-wise", Inches(8.5), Inches(3.8)),
    ]
    for title, left, top in charts:
        chart_box = slide.shapes.add_shape(
            MSO_AUTO_SHAPE_TYPE.ROUNDED_RECTANGLE, left, top, Inches(3.7), Inches(2.0)
        )
        chart_box.fill.solid()
        chart_box.fill.fore_color.rgb = GREY_LIGHT
        chart_box.line.color.rgb = RGBColor(0xE5, 0xE7, 0xEB)
        ct = slide.shapes.add_textbox(left + Inches(0.15), top + Inches(0.15), Inches(3.4), Inches(0.4))
        ct.text_frame.paragraphs[0].text = title
        ct.text_frame.paragraphs[0].font.name = FONT
        ct.text_frame.paragraphs[0].font.size = Pt(12)
        ct.text_frame.paragraphs[0].font.bold = True
        ct.text_frame.paragraphs[0].font.color.rgb = BLUE
        # Simple bar placeholder
        for bi in range(4):
            bar = slide.shapes.add_shape(
                MSO_AUTO_SHAPE_TYPE.RECTANGLE,
                left + Inches(0.3 + bi * 0.75),
                top + Inches(1.3 - bi * 0.15),
                Inches(0.45),
                Inches(0.4 + bi * 0.15),
            )
            bar.fill.solid()
            bar.fill.fore_color.rgb = BLUE_LIGHT
            bar.line.fill.background()

    reports = slide.shapes.add_textbox(Inches(0.5), Inches(6.0), Inches(12.3), Inches(0.8))
    rf = reports.text_frame
    rf.paragraphs[0].text = "Reports: Separation  ·  Notice Period  ·  Clearance Status  ·  Exit Interview  ·  Settlement  ·  Attrition  ·  Exit Timeline"
    rf.paragraphs[0].font.name = FONT
    rf.paragraphs[0].font.size = Pt(11)
    rf.paragraphs[0].font.color.rgb = GREY_DARK
    add_footer(slide)

    # ── Slide 15: Benefits & Future ──
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_header_bar(slide, "Business Benefits & Future Scope")
    add_card(
        slide, Inches(0.5), Inches(1.4), Inches(6.0), Inches(4.8),
        "Business Benefits",
        [
            "Faster, standardized exit process",
            "Better policy compliance",
            "Fully automated workflows",
            "Paperless documentation",
            "Improved employee experience",
            "Reduced HR manual workload",
            "Real-time reporting & visibility",
            "Higher operational efficiency",
        ],
    )
    add_card(
        slide, Inches(6.8), Inches(1.4), Inches(6.0), Inches(4.8),
        "Future Enhancements",
        [
            "AI attrition prediction",
            "Employee retention risk score",
            "Exit sentiment analysis",
            "Digital asset verification",
            "E-signatures for exit documents",
            "HR chatbot assistance",
            "Predictive workforce analytics",
        ],
        accent=BLUE_LIGHT,
    )
    thanks = slide.shapes.add_textbox(Inches(0.5), Inches(6.4), Inches(12.3), Inches(0.8))
    tp = thanks.text_frame.paragraphs[0]
    tp.text = "Thank You  |  Simbiotik HRMS  |  contact@simbiotiktech.com  |  www.simbiotiktech.com"
    tp.font.name = FONT
    tp.font.size = Pt(16)
    tp.font.bold = True
    tp.font.color.rgb = BLUE
    tp.alignment = PP_ALIGN.CENTER
    add_footer(slide)

    prs.save(OUTPUT)
    return OUTPUT


if __name__ == "__main__":
    path = build_presentation()
    print(f"Presentation saved to: {path}")
