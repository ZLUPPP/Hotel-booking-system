"""Generate the English report PDF and source-based UML artifacts.

Requires reportlab and PyMuPDF. Run from any working directory.
"""
from pathlib import Path
import re
from html import escape
import fitz
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.graphics.shapes import Drawing, Rect, String, PolyLine
from reportlab.graphics import renderPDF, renderSVG
from generate_behavioral_uml import generate as generate_behavioral

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'output/pdf'
TEMP = ROOT / 'tmp/pdfs'
DIAGRAM = ROOT / 'docs/diagrams'
for folder in (OUT, TEMP, DIAGRAM):
    folder.mkdir(parents=True, exist_ok=True)
NAVY = colors.HexColor('#17334B')
TEAL = colors.HexColor('#147D92')
GRAY = colors.HexColor('#536476')

d = Drawing(1200, 930)
d.add(Rect(0, 0, 1200, 930, fillColor=colors.white, strokeColor=None))
def txt(x, y, value, size=13, color=NAVY, font='Helvetica'):
    d.add(String(x, y, value, fontName=font, fontSize=size, fillColor=color))
txt(40, 892, 'QONAQ HOTEL | UML DOMAIN MODEL', 23, NAVY, 'Helvetica-Bold')
txt(40, 868, 'SQLAlchemy Core tables represented in UML class notation; selected fields, actual foreign-key relationships.', 13, GRAY)
def box(x, y, w, h, title, fields):
    d.add(Rect(x, y, w, h, fillColor=colors.HexColor('#F5F8FB'), strokeColor=NAVY, strokeWidth=1.2))
    d.add(Rect(x, y+h-49, w, 49, fillColor=NAVY, strokeColor=NAVY))
    txt(x+14, y+h-19, '<<table>>', 10, colors.HexColor('#9DD9E3'))
    txt(x+14, y+h-39, title, 17, colors.white, 'Helvetica-Bold')
    for i, field in enumerate(fields):
        txt(x+14, y+h-72-i*19, field, 12)
def line(points, labels=()):
    d.add(PolyLine([v for p in points for v in p], strokeColor=TEAL, strokeWidth=1.5))
    for x,y,label in labels:
        txt(x,y,label,12,TEAL,'Helvetica-Bold')

# Associations go behind the boxes.
line([(340,745),(450,745)], [(350,755,'1'),(410,755,'0..*')])
line([(750,745),(860,745)], [(758,755,'0..*'),(842,755,'1')])
line([(190,610),(190,480)], [(200,590,'1'),(200,490,'0..*')])
line([(40,650),(20,650),(20,150),(40,150)], [(23,660,'1'),(23,160,'0..*')])
line([(600,580),(600,440)], [(610,560,'1'),(610,450,'0..*')])
line([(750,620),(800,620),(800,390),(860,390)], [(758,630,'1'),(818,400,'0..1')])
line([(1010,610),(1010,420)], [(1020,590,'1'),(1020,430,'0..*')])
line([(340,630),(375,630),(375,42),(1010,42),(1010,200)], [(350,640,'1'),(1020,175,'0..*')])
box(40,610,300,220,'Guests', ['id: UUID [PK]', 'email: string [unique]', 'password_hash: string', 'full_name: string', 'role: guest | receptionist | admin', 'is_active: boolean', 'profile fields / created_at'])
box(450,580,300,250,'Bookings', ['id: UUID [PK]', 'guest_id: UUID [FK]', 'room_id: UUID [FK]', 'check_in / check_out: date', 'guest_count: int [nullable]', 'status: pending | confirmed | cancelled', 'total_amount: Decimal(12,2)', 'currency: string / created_at'])
box(860,610,300,220,'Rooms', ['id: UUID [PK]', 'number: string [unique]', 'room_type: string', 'capacity: int > 0', 'price_per_night: Decimal(12,2)', 'currency: string', 'is_active: boolean'])
box(40,310,300,170,'RefreshTokens', ['id: UUID [PK]', 'guest_id: UUID [FK]', 'token_hash: string [unique]', 'expires_at: datetime', 'revoked_at: datetime [nullable]'])
box(40,80,300,170,'PasswordResetTokens', ['id: UUID [PK]', 'guest_id: UUID [FK]', 'token_hash: string [unique]', 'expires_at: datetime', 'used_at: datetime [nullable]'])
box(450,200,300,240,'Payments', ['id: UUID [PK]', 'booking_id: UUID [FK]', 'idempotency_key: UUID [unique]', 'amount: Decimal(12,2)', 'currency: string', 'status: pending | succeeded | failed', 'method: card | kaspi | wallet', 'failure_reason / created_at'])
box(860,200,300,220,'Reviews', ['id: UUID [PK]', 'booking_id: UUID [FK, unique]', 'room_id: UUID [FK]', 'guest_id: UUID [FK]', 'rating: int [1..5]', 'comment: string [nullable]', 'created_at / updated_at'])
txt(450,135,'Booking dates: [check_in, check_out); checkout is exclusive.',12,GRAY)
txt(450,115,'Pending and confirmed stays cannot overlap for the same room.',12,GRAY)
txt(450,95,'At most one succeeded payment and one review per booking.',12,GRAY)
txt(40,18,'Source: backend/models/*.py | PK = primary key; FK = foreign key | No ORM inheritance is implied.',11,GRAY)
renderSVG.drawToFile(d, str(DIAGRAM / 'domain-model.svg'))
diagram_pdf = OUT / 'HOTEL_UML_DIAGRAM.pdf'
renderPDF.drawToFile(d, str(diagram_pdf))
with fitz.open(diagram_pdf) as doc:
    doc[0].get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(str(DIAGRAM / 'domain-model.png'))

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name='ReportBody', fontName='Helvetica', fontSize=10.2, leading=15.4, textColor=NAVY, spaceAfter=9))
styles.add(ParagraphStyle(name='Section', parent=styles['Heading2'], fontSize=14, leading=18, textColor=TEAL, spaceBefore=15, spaceAfter=9, keepWithNext=True))
styles.add(ParagraphStyle(name='CellText', parent=styles['ReportBody'], fontSize=8, leading=11, spaceAfter=0))
def inline(s):
    s = s.replace('\u2014','-').replace('\u2013','-').replace('\u2011','-').replace('\u2019',"'").replace('\u201c','"').replace('\u201d','"')
    s = escape(s)
    s = re.sub(r'\*\*(.+?)\*\*',r'<b>\1</b>',s)
    return re.sub(r'`([^`]+)`',r'<font face="Courier" size="8.5">\1</font>',s)
story = []
story += [Spacer(1,95), Paragraph('INDIVIDUAL PROJECT REPORT', ParagraphStyle(name='CoverLabel', fontSize=12, textColor=TEAL, spaceAfter=20)), Paragraph('Hotel Booking<br/>System', ParagraphStyle(name='CoverTitle', fontName='Helvetica-Bold', fontSize=38, leading=45, textColor=NAVY, spaceAfter=26)), Paragraph('Qonaq Hotel', styles['Heading2']), Spacer(1,25)]
for value in ['<b>Sachkov Ilya</b>', 'Student ID: 24B032008', 'Responsibility: Architecture &amp; Security', '4 December 2026', 'Individual contribution, implementation evidence and user flow testing']:
    story.append(Paragraph(value,styles['ReportBody']))
story += [Spacer(1,35), Paragraph('Includes UML domain, sequence and use case diagrams in Appendices A-C.',styles['ReportBody']),PageBreak()]
lines = (ROOT / 'docs/INDIVIDUAL_REPORT_SACHKOV_ILYA.md').read_text(encoding='utf-8').splitlines()
i = next(i for i,l in enumerate(lines) if l.startswith('## 1.'))
while i < len(lines):
    s = lines[i].strip()
    if not s:
        i += 1; continue
    if s.startswith('## '):
        story.append(Paragraph(inline(s[3:]),styles['Section'])); i += 1; continue
    if s.startswith('|'):
        rows=[]
        while i < len(lines) and lines[i].strip().startswith('|'):
            vals=[c.strip() for c in lines[i].strip().strip('|').split('|')]
            if not all(re.fullmatch(r'[:\- ]+',v) for v in vals):
                rows.append([Paragraph(inline(v),styles['CellText']) for v in vals])
            i+=1
        table=Table(rows,colWidths=[113,214,160],repeatRows=1,hAlign='LEFT')
        table.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor('#DCECF1')),('VALIGN',(0,0),(-1,-1),'TOP'),('GRID',(0,0),(-1,-1),0.4,colors.HexColor('#C7D6DF')),('LEFTPADDING',(0,0),(-1,-1),8),('RIGHTPADDING',(0,0),(-1,-1),8),('TOPPADDING',(0,0),(-1,-1),8),('BOTTOMPADDING',(0,0),(-1,-1),8)]))
        story.extend([table,Spacer(1,10)]); continue
    para=[s]; i+=1
    while i<len(lines) and lines[i].strip() and not lines[i].startswith(('## ','|')):
        para.append(lines[i].strip()); i+=1
    story.append(Paragraph(inline(' '.join(para)),styles['ReportBody']))
def footer(c, doc):
    w,h=A4
    c.setStrokeColor(colors.HexColor('#CBD7DF')); c.line(54,45,w-54,45)
    c.setFont('Helvetica',8); c.setFillColor(GRAY)
    c.drawString(54,30,'SACHKOV ILYA | 24B032008 | HOTEL BOOKING SYSTEM')
    c.drawRightString(w-54,30,str(doc.page))
    if doc.page>1:
        c.drawString(54,h-32,'INDIVIDUAL PROJECT REPORT')
main=TEMP/'report-body.pdf'
SimpleDocTemplate(str(main),pagesize=A4,rightMargin=54,leftMargin=54,topMargin=58,bottomMargin=62,title='Hotel Booking System - Individual Report - Sachkov Ilya',author='Sachkov Ilya').build(story,onFirstPage=footer,onLaterPages=footer)
final=OUT/'INDIVIDUAL_REPORT_SACHKOV_ILYA.pdf'
sequence_pdf, use_case_pdf = generate_behavioral()
with fitz.open(main) as doc:
    for title, path, size in [
        ('Appendix A - UML domain model', diagram_pdf, landscape(A4)),
        ('Appendix B - UML sequence diagram', sequence_pdf, A4),
        ('Appendix C - UML use case diagram', use_case_pdf, landscape(A4)),
    ]:
        p=doc.new_page(width=size[0],height=size[1])
        p.insert_text((34,32),title,fontsize=17,color=(.09,.2,.29))
        with fitz.open(path) as source:
            p.show_pdf_page(fitz.Rect(25,48,p.rect.width-25,p.rect.height-34),source,0)
        p.insert_text((34,p.rect.height-18),f'Sachkov Ilya | 24B032008 | Page {len(doc)}',fontsize=8)
    doc.set_metadata({'title':'Individual Report - Hotel Booking System','author':'Sachkov Ilya','subject':'Architecture, security, individual contribution and user flow testing'})
    doc.save(final)
    for n,page in enumerate(doc):
        page.get_pixmap(matrix=fitz.Matrix(1,1)).save(str(TEMP/f'page-{n+1:02d}.png'))
    print(f'Created {final}; {len(doc)} pages')
print('Created UML: SVG, PNG, PDF; editable Mermaid source is domain-model.mmd')
