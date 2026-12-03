"""Render source-aligned UML sequence and use-case diagrams without a remote service."""
from pathlib import Path
from math import atan2, cos, sin
import fitz
from reportlab.graphics.shapes import Drawing, Rect, String, Line, Polygon, Circle, Ellipse
from reportlab.graphics import renderPDF, renderSVG
from reportlab.lib import colors

ROOT=Path(__file__).resolve().parents[1]
NAVY=colors.HexColor('#17334B'); TEAL=colors.HexColor('#147D92'); GRAY=colors.HexColor('#536476')
PALE=colors.HexColor('#F1F7FA')
def label(d,x,y,text,size=15,center=False,color=NAVY,bold=False):
    d.add(String(x,y,text,fontName='Helvetica-Bold' if bold else 'Helvetica',fontSize=size,fillColor=color,textAnchor='middle' if center else 'start'))
def edge(d,x1,y1,x2,y2,dashed=False,triangle=False):
    d.add(Line(x1,y1,x2,y2,strokeColor=TEAL,strokeWidth=1.5,strokeDashArray=[5,4] if dashed else None))
    a=atan2(y2-y1,x2-x1); n=12 if triangle else 8
    points=[x2,y2,x2-n*cos(a)+n*.48*sin(a),y2-n*sin(a)-n*.48*cos(a),x2-n*cos(a)-n*.48*sin(a),y2-n*sin(a)+n*.48*cos(a)]
    if triangle: d.add(Polygon(points,strokeColor=TEAL,fillColor=colors.white,strokeWidth=1.5))
    else:
        d.add(Line(points[0],points[1],points[2],points[3],strokeColor=TEAL,strokeWidth=1.5))
        d.add(Line(points[0],points[1],points[4],points[5],strokeColor=TEAL,strokeWidth=1.5))
def save(d,stem,pdfname):
    folder=ROOT/'docs/diagrams'; out=ROOT/'output/pdf'; folder.mkdir(parents=True,exist_ok=True); out.mkdir(parents=True,exist_ok=True)
    renderSVG.drawToFile(d,str(folder/f'{stem}.svg'))
    pdf=out/pdfname; renderPDF.drawToFile(d,str(pdf))
    with fitz.open(pdf) as doc: doc[0].get_pixmap(matrix=fitz.Matrix(1.3,1.3)).save(str(folder/f'{stem}.png'))
    return pdf
def generate():
    d=Drawing(930,1350); d.add(Rect(0,0,930,1350,fillColor=colors.white,strokeColor=None))
    label(d,30,1313,'UML SEQUENCE | BOOKING & PAYMENT',23,bold=True)
    label(d,30,1286,'Logical UI scenario aligned with tested API behavior; browser interactions were not executed.',12,color=GRAY)
    xs=[80,305,590,825]
    for x,name in zip(xs,['Guest','React UI','FastAPI','PostgreSQL']):
        d.add(Rect(x-65,1210,130,42,fillColor=NAVY,strokeColor=NAVY)); label(d,x,1225,name,16,True,colors.white,True)
        d.add(Line(x,1210,x,80,strokeColor=GRAY,strokeWidth=.8,strokeDashArray=[5,5]))
    def msg(a,b,y,text,reply=False):
        edge(d,xs[a],y,xs[b],y,reply)
        label(d,(xs[a]+xs[b])/2,y+9,text,13,True)
    msg(0,1,1170,'Register / log in')
    msg(1,2,1130,'POST /auth/register; /auth/login')
    msg(2,3,1090,'Create guest; read hash; store session')
    msg(3,2,1050,'Account / refresh-token record',True)
    msg(2,1,1010,'Profile; access + refresh tokens',True)
    msg(0,1,970,'Select room and stay')
    msg(1,2,930,'GET /rooms/available')
    msg(2,3,890,'Query rooms; exclude overlaps')
    msg(3,2,850,'Available rooms and prices',True)
    msg(2,1,810,'Search results',True)
    msg(0,1,770,'Confirm reservation')
    msg(1,2,730,'POST /bookings + Bearer JWT')
    msg(2,3,690,'TX: lock room; recheck; insert pending')
    msg(3,2,650,'Commit; calculated total',True)
    msg(2,1,610,'201; pending booking',True)
    d.add(Rect(25,278,875,295,fillColor=None,strokeColor=TEAL,strokeWidth=1))
    label(d,37,551,'loop: payment attempts with UUID Idempotency-Key',14,bold=True)
    msg(0,1,520,'Submit simulated payment')
    msg(1,2,483,'POST /bookings/{id}/payments')
    msg(2,3,446,'TX: lock booking; owner + key check')
    d.add(Rect(332,299,553,125,fillColor=PALE,strokeColor=TEAL))
    label(d,345,403,'alt',13,bold=True)
    label(d,345,381,'[matching existing key] Return stored payment; no insert.',12)
    d.add(Line(332,370,885,370,strokeColor=TEAL,strokeWidth=1,strokeDashArray=[5,4]))
    label(d,345,351,'[new key + pending] Insert payment; succeeded => confirmed;',12)
    label(d,345,331,'failed => keep pending. Commit payment and booking together.',12)
    label(d,345,311,'Return 200 with payment and current booking status.',12)
    msg(0,1,240,'Cancel own booking')
    msg(1,2,202,'POST /bookings/{id}/cancel')
    msg(2,3,164,'TX: lock; check access; cancel; commit')
    msg(2,1,122,'200; cancelled; room available again',True)
    label(d,30,48,'Precondition: valid dates and active room. Invalid requests may return 401 / 403 / 404 / 409 / 422.',12,color=GRAY)
    label(d,30,28,'Amounts calculated server-side. Payment history retained; no real gateway or refund. TX = transaction.',12,color=GRAY)
    seq=save(d,'booking-sequence','HOTEL_SEQUENCE_UML.pdf')

    d=Drawing(1400,1100); d.add(Rect(0,0,1400,1100,fillColor=colors.white,strokeColor=None))
    label(d,35,1060,'UML USE CASE | PRINCIPAL USER GOALS',25,bold=True)
    label(d,35,1030,'Application roles and authorization boundaries; selected primary workflows.',15,color=GRAY)
    d.add(Rect(235,65,950,930,fillColor=PALE,strokeColor=NAVY,strokeWidth=1.5))
    label(d,710,966,'Hotel Booking System',21,True,bold=True)
    def actor(x,y,name):
        d.add(Circle(x,y+35,13,fillColor=None,strokeColor=NAVY,strokeWidth=2))
        for a,b,c,e in [(x,y+22,x,y-18),(x-24,y+7,x+24,y+7),(x,y-18,x-22,y-48),(x,y-18,x+22,y-48)]:
            d.add(Line(a,b,c,e,strokeColor=NAVY,strokeWidth=2))
        label(d,x,y-72,name,16,True,bold=True)
    def uc(x,y,lines):
        d.add(Ellipse(x,y,177,34,fillColor=colors.white,strokeColor=TEAL,strokeWidth=1.3))
        for i,t in enumerate(lines): label(d,x,y+(len(lines)-1)*8-i*17-5,t,15,True)
    # Associations: plain solid UML lines, without direction arrows.
    def assoc(a,b): d.add(Line(*a,*b,strokeColor=GRAY,strokeWidth=1.2))
    for y in [885,785,685]: assoc((120,850),(303,y))
    for y in [545,445,345,245,145]: assoc((120,365),(303,y))
    for y in [865,755]: assoc((1290,850),(1137,y))
    for y in [525,415,305]: assoc((1290,365),(1137,y))
    # Admin generalizes receptionist, inheriting view/cancel-all permissions.
    edge(d,1320,430,1320,760,triangle=True)
    actor(90,850,'Visitor'); actor(90,365,'Guest')
    actor(1320,850,'Receptionist'); actor(1320,365,'Administrator')
    for y,lines in [(885,['Browse rooms / availability','and public reviews']),(785,['Register guest account']),(685,['Log in / reset password']),(545,['Create own booking']),(445,['View / cancel own bookings']),(345,['Simulate own payment;','view payment history']),(245,['Manage profile / password']),(145,['Review completed own stay'])]: uc(480,y,lines)
    for y,lines in [(865,['View all bookings']),(755,['Cancel any booking']),(525,['Create / edit /','deactivate rooms']),(415,['Manage user roles / activity']),(305,['View occupancy calendar;','filter reports / export CSV'])]: uc(960,y,lines)
    label(d,770,199,'Protected goals require authentication.',13,color=GRAY)
    label(d,770,179,'Only the owner may simulate a payment.',13,color=GRAY)
    label(d,770,159,'Reviews require a completed confirmed stay.',13,color=GRAY)
    label(d,35,35,'Receptionist links show API permissions; the management UI is administrator-only. Hollow triangle = actor generalization.',13,color=GRAY)
    use=save(d,'hotel-use-cases','HOTEL_USE_CASE_UML.pdf')
    return seq,use

if __name__=='__main__':
    for path in generate(): print(path)
