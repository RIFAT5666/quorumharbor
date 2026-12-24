"""Render the second QuorumHarbor submission from current production evidence."""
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
c.setTitle('QuorumHarbor | Ready for rough waters');c.setAuthor('QuorumHarbor project · RIFAT5666 (Codex-assisted)');c.setCreator('QuorumHarbor release document')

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

# Opening: editorial masthead and actual product surface.
base(1);rect(M,85,CW,222,navy)
label(M+22,107,'CONSUMER RECOVERY REHEARSAL',aqua)
t(M+22,129,'Ready for',48,'Display',white);t(M+22,183,'rough waters.',48,'Display',aqua)
p(M+22,248,CW-44,'Practice your group’s recovery plan before it is needed.',14.5,19,white)
p(M,325,CW,'A household may have a plan on paper but be unsure whether enough guardians could coordinate when their usual contact route fails. QuorumHarbor helps three participants rehearse two imaginary scenarios and learn the group-level readiness outcomes.',11.6,16.5,ink)
photo('production-desktop.png',M,399,CW,273,(0,0,1280,690));label(M,677,'ACTUAL PRODUCTION DESKTOP · RECOVERY CHART')
# Horizontal rule and two concise scenarios.
stroke(M,698,W-M,698);t(M,710,'01  Routine contact',13,'Bold');p(M,731,CW/2-16,'Can the group use its everyday contact route?',10,13.5,muted)
x=M+CW/2;t(x,710,'02  Fallback contact',13,'Bold');p(x,731,CW/2-5,'Can the group coordinate if the primary route is unavailable?',10,13.5,muted)
link(M,772,'Open application',site);link(M+210,772,'Public source',repo);c.showPage()

# Protocol page: vertically sequenced lanes, no inherited card layout.
base(2);label(M,85,'TRANSPORT + ENCRYPTED POLICY');t(M,108,'A sealed group decision.',31,'Display')
p(M,153,CW,'The organizer registers three independently generated public signing keys. Each guardian seals two synthetic bits and signs the corresponding ciphertext digest. The evaluator checks the fixed roster and computes two encrypted majority decisions.',11,15.5,ink)
rows=[('01','Organizer','Creates BFV context; confirms each guardian’s public-key registration via the agreed channel.'),('02','Three guardians','Generate non-extractable ECDSA P-256 keys, encrypt and sign two responses. Send signed notices separately.'),('03','Evaluator','Verifies signatures against the registered roster, checks the actual ciphertext digest and evaluates both quorums.'),('04','Organizer','Matches signed notices to the result, opens two verdicts locally and prepares an aggregate-only report.')]
y=218
for n,title,desc in rows:
    rect(M,y,43,60,navy);t(M+10,y+15,n,18,'Bold',aqua);t(M+57,y+2,title,14,'Bold');p(M+57,y+22,CW-65,desc,10.1,14,muted);stroke(M+57,y+59,W-M,y+59);y+=68
rect(M,503,CW,99,ocean);t(M+15,516,'ab + c(a + b - 2ab)',24,'Display',white);p(M+15,551,CW-30,'Two exact BFV ciphertext multiplications per scenario with relinearization. Three unchanged role-specific WASM modules use pinned Primus BFV 0.1.0.',10.7,14.5,white)
link(M,615,'Official pinned Primus source',upstream);p(M,637,CW,'Experimental configuration: ring degree 32; plaintext modulus 193; two ciphertext primes; Gaussian error 0.849; sparse ternary secret; Exact backend, radix log base 8.',9.7,13.4,muted)
t(M,683,'Trust boundaries',17,'Bold');p(M,706,CW,'Trusted registration and authenticated delivery are required. Signatures verify packet origin relative to registered keys, not real identities, honest answers or the correct FHE circuit. Parameters are experimental. Organizer-evaluator non-collusion, honest roles and limited aggregate disclosure are assumed. Synthetic only, with no wallet credentials or transactions.',10.2,14.2,ink);c.showPage()

# Verification page: evidence-led column layout with actual results.
base(3);label(M,85,'TESTED INDEPENDENTLY');t(M,106,'Follow the evidence.',33,'Display')
metrics=[('52/52','BFV verdicts'),('18/18','Gate rejections'),('13/13','Signing checks'),('21/21','Product checks')]
for i,(num,caption) in enumerate(metrics):
    x=M+i*CW/4;t(x,155,num,25,'Display');t(x,190,caption,10,'Bold',muted)
stroke(M,210,W-M,210)
photo('production-results.png',M,225,336,234,(0,85,1280,1040));
mobile=Image.open(evidence/'production-mobile-results.png');mw,mh=mobile.size
photo('production-mobile-results.png',M+346,225,165,234,(0,0,mw,int(mh*.55)))
label(M,463,'ACTUAL DESKTOP · OUTCOMES');label(M+346,463,'ACTUAL MOBILE')
p(M,487,CW,'The preserved BFV gate matched an independent plaintext oracle across 26 drills. The signed workflow rejected altered ciphertexts, stale or mismatched sessions, altered registration proofs, duplicate replies and unauthorized replacement signing keys. Live desktop and Pixel 7 emulation verified the signed handoffs, report exports, reduced motion and comparison findings.',10.3,14.4,ink)
stroke(M,568,W-M,568);t(M,582,'Reproduce the workflow',19,'Bold')
for i,(a,b) in enumerate([('Try an example','Observe routine satisfied and fallback not satisfied.'),('Run independently','Register three guardian keys, seal and sign their responses, and evaluate separately.'),('Review findings','Open two outcomes, export the minimized report and compare independent sessions.')]):
    y=615+i*35;t(M,y,f'{i+1:02d}',12,'Bold',ocean);t(M+30,y,a,11,'Bold');p(M+30,y+14,CW-30,b,9.2,12.5,muted)
link(M,730,'Reviewer guide',repo+'/blob/main/docs/reviewer.md');link(M+160,730,'Test evidence',repo+'/tree/main/evidence');link(M+315,730,'Production site',site)
p(M,755,CW,'Concept, research and prior feasibility checkpoint supplied by the owner/research collaborator. Product design, signing integration and release implementation in the independent RIFAT5666 workspace with Codex assistance. Primus Labs authored the upstream library.',7.8,10.5,muted);c.showPage();c.save()
print(root/'QuorumHarbor.pdf')
