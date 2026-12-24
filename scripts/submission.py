"""Render QuorumHarbor’s case study from verified production evidence."""
from pathlib import Path
from io import BytesIO
import json
import os
from PIL import Image
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

root=Path(__file__).resolve().parent.parent
evidence=root/'evidence'
site='https://quorumharbor.vercel.app/'
repo='https://github.com/RIFAT5666/quorumharbor'
pin='15eb8a37d10edbfc63164f2474f2ebb0bd490917'
upstream=f'https://github.com/primus-labs/primus-fhe/tree/{pin}'
product=json.loads((evidence/'production-test.json').read_text())
signing=json.loads((evidence/'signing-test.json').read_text())
assert product['status']=='PASS' and product['origin'].rstrip('/')==site.rstrip('/') and len(product['checks'])==21
assert signing['status']=='PASS' and len(signing['checks'])==13
fonts=Path(os.environ.get('QUORUM_FONT_DIR','/System/Library/Fonts/Supplemental'))
for name,file in [('Body','Arial.ttf'),('Bold','Arial Bold.ttf'),('Display','Arial Bold.ttf')]:
    pdfmetrics.registerFont(TTFont(name,str(fonts/file)))
pdfmetrics.registerFontFamily('Body',normal='Body',bold='Bold',italic='Body',boldItalic='Bold')
W,H=A4; M=42; CW=W-2*M
navy=HexColor('#0B223D'); ocean=HexColor('#17485F'); aqua=HexColor('#7BE1D1'); ivory=HexColor('#F7F6F0'); ink=HexColor('#122C44'); muted=HexColor('#526B7A'); line=HexColor('#CCDCD7'); white=HexColor('#FFFEFA'); pale=HexColor('#E3F1EC')
c=canvas.Canvas(str(root/'QuorumHarbor.pdf'),pagesize=A4,pageCompression=1)
c.setTitle('QuorumHarbor | A recovery readiness case study');c.setAuthor('QuorumHarbor project · RIFAT5666 (Codex-assisted)');c.setCreator('QuorumHarbor release document')

def t(x,y,text,size=11,font='Body',color=ink):
    c.setFont(font,size);c.setFillColor(color);c.drawString(x,H-y-size,text)

def p(x,y,w,text,size=10.5,leading=None,color=muted,font='Body'):
    style=ParagraphStyle('p',fontName=font,fontSize=size,leading=leading or size*1.42,textColor=color)
    node=Paragraph(text,style);_,h=node.wrap(w,H);node.drawOn(c,x,H-y-h);return y+h

def rect(x,y,w,h,color):
    c.setFillColor(color);c.rect(x,H-y-h,w,h,fill=1,stroke=0)

def stroke(x,y,x2,y2,color=line,width=.8):
    c.setStrokeColor(color);c.setLineWidth(width);c.line(x,H-y,x2,H-y2)

def photo(name,x,y,w,h,crop=None):
    im=Image.open(evidence/name).convert('RGB')
    if crop:im=im.crop(crop)
    ratio=min(w/im.width,h/im.height);iw,ih=im.width*ratio,im.height*ratio
    b=BytesIO();im.save(b,format='PNG');b.seek(0)
    c.drawImage(ImageReader(b),x+(w-iw)/2,H-y-(h-ih)/2-ih,iw,ih)

def label(x,y,text,color=muted):t(x,y,text.upper(),9,'Bold',color)
def link(x,y,text,url,color=ink):
    t(x,y,text,10,'Bold',color);w=pdfmetrics.stringWidth(text,'Bold',10)
    stroke(x,y+13,x+w,y+13,color,.6);c.linkURL(url,(x,H-y-15,x+w,H-y+2),relative=0,thickness=0)

def base(page):
    rect(0,0,W,H,ivory);rect(0,0,9,H,navy)
    c.drawImage(str(root/'public/brand/mark.png'),M,H-57,29,29,mask='auto')
    t(M+38,33,'QuorumHarbor.',16,'Bold');stroke(M,66,W-M,66)
    stroke(M,H-43,W-M,H-43);label(M,H-33,'QUORUMHARBOR / SYNTHETIC READINESS')
    c.setFillColor(muted);c.setFont('Bold',9);c.drawRightString(W-M,25,f'{page:02d} / 03')

# Case study: the scenario, observed group outcomes and actionable follow-up.
base(1)
label(M,87,'CASE STUDY / HOUSEHOLD RECOVERY')
t(M,109,'When the usual contact',32,'Display');t(M,147,'route fails.',32,'Display',ocean)
p(M,194,CW,'A household practices a hypothetical wallet recovery. Its three assigned guardians usually coordinate through a shared messaging channel. For the fallback drill, they imagine that channel is unavailable and must rely on a previously agreed backup contact plan. Each guardian privately reports whether they could coordinate in both scenarios.',11,15.6,ink)
# The public fixture runs genuine computation and emits two group outcomes only.
label(M,277,'ACTUAL CASE OUTCOMES')
cardw=(CW-12)/2
rect(M,296,cardw,112,pale);rect(M+cardw+12,296,cardw,112,HexColor('#F7E9DC'))
label(M+13,307,'ROUTINE CONTACT',HexColor('#32675F'));label(M+cardw+25,307,'BACKUP CONTACT',HexColor('#925536'))
t(M+13,327,'Policy met',22,'Display',ink);t(M+cardw+25,327,'Policy not met',22,'Display',ink)
p(M+13,358,cardw-26,'The routine 2-of-3 threshold was satisfied. Arrange a repeat practice.',10.2,14,ink)
p(M+cardw+25,358,cardw-26,'The fallback threshold was not satisfied. Agree and rehearse another contact route.',10.2,14,ink)
photo('production-results.png',M,420,CW,276,(0,88,1280,1040));label(M,700,'ACTUAL PRODUCTION SCREEN / GROUP FINDINGS')
p(M,720,CW,'The group can improve its backup coordination without learning individual readiness answers in the ordinary flow. These synthetic outcomes establish no wallet access or real-world recoverability.',10.5,14.5,ink)
link(M,769,'Try the live case study',site);link(M+255,769,'Project source',repo);c.showPage()

# Diagram: public invitation/roster, encrypted transport and independent signed notices.
base(2);label(M,87,'TECHNICAL CASE / SIGNED TRANSPORT + PRIMUS BFV');t(M,108,'Two decisions, sealed end to end.',27,'Display')
p(M,151,CW,'Every rehearsal uses a fresh encryption context and separate signing keys. The organizer accepts one confirmed guardian key per slot. The evaluator verifies the fixed roster and calculates the two policies over ciphertext.',10.8,15,ink)

def arrow(points,color=aqua,dashed=False):
    import math
    c.setStrokeColor(color);c.setLineWidth(1.2);c.setDash(3,3) if dashed else c.setDash()
    path=c.beginPath();path.moveTo(points[0][0],H-points[0][1])
    for x,y in points[1:]:path.lineTo(x,H-y)
    c.drawPath(path);c.setDash()
    a,b=points[-2:];theta=math.atan2(b[1]-a[1],b[0]-a[0])
    for d in (-.48,.48):stroke(b[0],b[1],b[0]-7*math.cos(theta+d),b[1]-7*math.sin(theta+d),color,1.2)

rect(M,205,CW,302,navy)
# Organizer on left; guardians in center; evaluator to right, with an explicit return route.
ox=M+14; gx=M+185; ex=M+355; by=253
for x,title,desc in [(ox,'Organizer','Local BFV secret'),(gx,'Guardian sessions','A · B · C'),(ex,'Evaluator','Public material only')]:
    rect(x,by,142,63,ocean);t(x+9,by+10,title,12,'Bold',white);p(x+9,by+29,124,desc,9.4,12,HexColor('#D3E8EB'))
# Separate arrows prevent any individual ciphertext route entering the organizer.
arrow([(ox+142,by+12),(gx,by+12)]);arrow([(gx+142,by+30),(ex,by+30)])
arrow([(gx,by+48),(ox+142,by+48)],HexColor('#E5BE85'),True)
label(ox,231,'PUBLIC INVITATION',aqua);label(gx,231,'SIGNED CIPHERTEXTS',aqua);label(ex,231,'FIXED 2-OF-3',aqua)
arrow([(ox+71,by),(ox+71,215),(ex+71,215),(ex+71,by)],HexColor('#9BBFCC'))
arrow([(gx+71,by+63),(gx+71,337),(ox+71,337),(ox+71,by+63)],HexColor('#E5BE85'),True)
arrow([(ex+71,by+63),(ex+71,399),(ox+71,399),(ox+71,by+63)],aqua)
t(ox+20,344,'Confirmed public registrations + separate signed digest notices',8.7,'Bold',HexColor('#E5BE85'))
t(ox+20,405,'Two encrypted verdicts returned to organizer; local opening only',9.1,'Bold',aqua)
p(M+14,435,CW-28,'Public setup also includes relinearization material and the registered roster. Each sealed reply is signed over the session and policy context, slot and ciphertext digest. Only the evaluator receives the six answer ciphertexts.',9.7,13.8,white)
# Exact computation and concise trust model.
t(M,521,'ab + c(a + b - 2ab)',24,'Display',ocean)
p(M,555,CW,'Each scenario uses two exact BFV ciphertext multiplications with relinearization. The organizer opens only the final bits. The three deployed Wasm binaries match the pinned Primus checkpoint. Experimental fixture: degree 32, plaintext modulus 193, two ciphertext primes, Gaussian error 0.849, sparse ternary secret, radix log base 8.',10.2,14.2,ink)
link(M,618,'Pinned Primus source',upstream)
stroke(M,646,W-M,646);t(M,660,'What the evidence establishes',17,'Bold')
p(M,684,CW,'Signing authenticates packets relative to registered keys. It does not establish guardian identity, truthful answers, valid plaintext bits or correct evaluator execution. Trusted key registration, authenticated routing, honest participants and organizer-evaluator non-collusion are required. Experimental parameters have no validated production security level. Side information and repeated drills can reveal individual answers.',10.2,14.3,ink);c.showPage()

# Verification and reproduction: evidence before reviewer instructions.
base(3);label(M,87,'REPRODUCTION / RELEASE EVIDENCE');t(M,108,'Inspect the live rehearsal.',31,'Display')
metrics=[('52/52','BFV verdicts'),('18/18','Gate rejections'),('13/13','Signing checks'),('21/21','Live workflows')]
for i,(num,caption) in enumerate(metrics):
    x=M+i*CW/4;t(x,153,num,24,'Display');t(x,186,caption,10,'Bold',muted)
stroke(M,206,W-M,206)
# A readable desktop chart and the mobile results crop, both from the live app.
photo('production-desktop.png',M,220,335,208,(0,0,1280,690));mobile=Image.open(evidence/'production-mobile-results.png');mw,mh=mobile.size
photo('production-mobile-results.png',M+347,220,164,208,(0,0,mw,int(mh*.55)))
label(M,436,'LIVE DESKTOP / RECOVERY CHART');label(M+347,436,'LIVE MOBILE / OUTCOMES')
p(M,457,CW,'The preserved BFV gate matched its independent plaintext oracle across 26 drills. Signing tests rejected changed context, slot, digest, stale packets and replacement keys. Production tests exercised registration, signed handoffs, ciphertext evaluation, organizer-only opening, exports, milestone transitions and comparison on desktop and Pixel 7 emulation.',10.1,14.2,ink)
stroke(M,528,W-M,528);t(M,542,'Reproduce the case',20,'Bold')
t(M,573,'Guided',12,'Bold',ocean);p(M+86,571,CW-86,'Open the website and select <b>Try an example</b>. Confirm routine satisfied / fallback not satisfied. Save a readiness report and repeat with fresh keys to compare independent outcomes.',10,13.8,ink)
t(M,629,'Independent',12,'Bold',ocean);p(M+86,627,CW-86,'Create a rehearsal. In separate contexts, register three guardian keys and send encrypted signed replies to a separate evaluator. Send signed notices to the organizer. Evaluate, import the encrypted result and open only the two bits.',10,13.8,ink)
link(M,696,'Detailed reviewer guide',repo+'/blob/main/docs/reviewer.md');link(M+205,696,'Verified test evidence',repo+'/tree/main/evidence');link(M+372,696,'Live website',site)
p(M,727,CW,'Ownership and contribution: concept, research and prior feasibility checkpoint provided by the owner/research collaborator. Product design, signed transport and release implementation in the independent RIFAT5666 workspace with Codex assistance. Primus Labs authored the upstream FHE library.',8.7,12,muted);c.showPage();c.save()
print(root/'QuorumHarbor.pdf')
