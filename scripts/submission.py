"""Create the public submission PDF from verified production evidence."""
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

ROOT = Path(__file__).resolve().parent.parent
EVIDENCE = ROOT / 'evidence'
PROD = 'https://quorumharbor.vercel.app/'
REPO = 'https://github.com/RIFAT5666/quorumharbor'
PIN = '15eb8a37d10edbfc63164f2474f2ebb0bd490917'
UPSTREAM = f'https://github.com/primus-labs/primus-fhe/tree/{PIN}'
verified = json.loads((EVIDENCE / 'production-test.json').read_text())
assert verified['status'] == 'PASS' and verified['origin'].rstrip('/') == PROD.rstrip('/')
replay = json.loads((ROOT / 'QuorumHarbor-Feasibility/evidence/replay.json').read_text())
assert replay['status'] == 'PASS'
font_dir = Path(os.environ.get('QUORUM_FONT_DIR', '/System/Library/Fonts/Supplemental'))
for label, filename in [('Serif','Georgia.ttf'),('SerifItalic','Georgia Italic.ttf'),('Sans','Arial.ttf'),('SansBold','Arial Bold.ttf')]:
    pdfmetrics.registerFont(TTFont(label, str(font_dir / filename)))
pdfmetrics.registerFontFamily('Sans', normal='Sans', bold='SansBold', italic='Sans', boldItalic='SansBold')
W,H = A4
M = 42
CW = W-2*M
PAPER = HexColor('#F5F3EB'); INK = HexColor('#173639'); MUTED = HexColor('#526E67')
DEEP = HexColor('#102E31'); MINT = HexColor('#DCEABB'); LINE = HexColor('#CDD8CC'); WHITE = HexColor('#FFFEFA')
RUST = HexColor('#9A5141'); PALE = HexColor('#E8EEE1'); PALE_RUST = HexColor('#F4E5D8')
output=ROOT/'QuorumHarbor.pdf'
c=canvas.Canvas(str(output), pagesize=A4, pageCompression=1)
c.setTitle('QuorumHarbor | Confidential recovery readiness')
c.setCreator('QuorumHarbor submission document')
c.setAuthor('QuorumHarbor project · RIFAT5666 (Codex-assisted)')
c.setSubject('Synthetic guardian recovery readiness using genuine Primus BFV')

def box(x, top, w, h, fill=WHITE, stroke=None, radius=10):
    c.setFillColor(fill)
    if stroke: c.setStrokeColor(stroke)
    c.roundRect(x,H-top-h,w,h,radius,stroke=int(stroke is not None),fill=1)

def txt(x, top, text, size=11, font='Sans', color=INK):
    c.setFont(font,size);c.setFillColor(color);c.drawString(x,H-top-size,text)

def paragraph(x, top, width, text, size=10.5, leading=None, color=MUTED, font='Sans'):
    style=ParagraphStyle('custom',fontName=font,fontSize=size,leading=leading or size*1.45,textColor=color,spaceAfter=0)
    p=Paragraph(text,style); _,height=p.wrap(width,H)
    p.drawOn(c,x,H-top-height)
    return top+height

def eyebrow(x,top,text,color=MUTED):
    c.saveState()
    c.setFillColor(color);c.setFont('SansBold',9)
    t=c.beginText(x,H-top-9);t.setCharSpace(1.05);t.textLine(text.upper());c.drawText(t)
    c.restoreState()

def rule(x,top,w=CW,color=LINE):
    c.setStrokeColor(color);c.setLineWidth(.7);c.line(x,H-top,x+w,H-top)

def picture(path,x,top,w,h,crop=None):
    im=Image.open(path).convert('RGB')
    if crop: im=im.crop(crop)
    ratio=min(w/im.width,h/im.height); iw,ih=im.width*ratio,im.height*ratio
    buf=BytesIO();im.save(buf,format='PNG');buf.seek(0)
    c.drawImage(ImageReader(buf),x+(w-iw)/2,H-top-(h-ih)/2-ih,iw,ih,mask='auto')


def header(page,section):
    c.setFillColor(PAPER);c.rect(0,0,W,H,fill=1,stroke=0)
    c.drawImage(str(ROOT/'public/brand/mark.png'),M,H-59,30,30,mask='auto')
    txt(M+39,35,'QuorumHarbor.',19,'Serif',INK)
    c.setFont('SansBold',9);c.setFillColor(MUTED);c.drawRightString(W-M,H-46,section.upper())
    rule(M,70)
    rule(M,H-50)
    txt(M,H-40,'QUORUMHARBOR  /  SYNTHETIC READINESS REHEARSAL',8,'SansBold',MUTED)
    c.setFillColor(MUTED);c.setFont('SansBold',9);c.drawRightString(W-M,32,f'{page:02d} / 03')

def link(x,top,label,url,size=11):
    txt(x,top,label,size,'SansBold',INK)
    width=pdfmetrics.stringWidth(label,'SansBold',size)
    c.setStrokeColor(INK);c.setLineWidth(.5);c.line(x,H-top-size-2,x+width,H-top-size-2)
    c.linkURL(url,(x,H-top-size-4,x+width,H-top+2),relative=0,thickness=0)

# Page 1: practical problem, exact purpose, product screenshot.
header(1,'Product & purpose')
eyebrow(M,90,'Confidential recovery rehearsal')
txt(M,110,'Recovery readiness,',35,'Serif')
txt(M,153,'without revealing the details.',28,'SerifItalic',MUTED)
paragraph(M,202,CW,'Households and small self-custody groups can have a recovery plan but still be unsure whether enough guardians could coordinate in a fallback situation. QuorumHarbor lets a group rehearse two fixed scenarios using private synthetic responses and learn whether its 2-of-3 policy is satisfied.',12.2,17.8,INK)
box(M,286,CW,283,WHITE,LINE,12)
picture(EVIDENCE/'production-desktop.png',M+9,295,CW-18,247,(0,0,1280,690))
eyebrow(M+14,550,'Actual production desktop · readiness studio')
box(M,583,(CW-12)/2,97,PALE,None,9);box(M+(CW+12)/2,583,(CW-12)/2,97,MINT,None,9)
txt(M+14,598,'Routine contact',15,'Serif')
paragraph(M+14,621,(CW-12)/2-28,'Can at least two guardians coordinate through the usual channel?',10.5,14.5,INK)
x2=M+(CW+12)/2
txt(x2+14,598,'Fallback channel',15,'Serif')
paragraph(x2+14,621,(CW-12)/2-28,'Can at least two guardians respond when the primary channel is unavailable?',10.5,14.5,INK)
paragraph(M,695,CW,'The product reveals only the two final outcomes. This allows a group to identify a weak fallback plan while limiting the ordinary disclosure of individual responses.',10.6,14.8)
link(M,745,'Open production application',PROD);link(M+250,745,'Public source repository',REPO)
c.showPage()

# Page 2: role separation, computation and trust.
header(2,'Encrypted architecture')
eyebrow(M,89,'Genuine Primus BFV')
txt(M,109,'Three roles. Two verdicts.',30,'Serif')
paragraph(M,154,CW,'Each guardian encrypts two bits with a fresh public-key setup. The separate evaluator computes both exact majority circuits over six ciphertexts. Only the organizer opens the two resulting bits.',11.5,16.5,INK)
box(M,216,CW,254,DEEP,None,14)
# Role cards are laid out as a readable data-flow, with ciphertext and digest paths distinguished.
role_w=144; ox=M+16; gx=M+184; ex=M+352
for j,(x,heading,description) in enumerate([(ox,'Organizer','Fresh local secret key'),(gx,'Guardians A / B / C','Independent public-key sessions'),(ex,'Evaluator','Ciphertext-only worker')]):
    box(x,237,role_w,58,HexColor('#275354'),HexColor('#55796F'),7)
    txt(x+10,246,heading,11,'SansBold',WHITE)
    paragraph(x+10,263,role_w-20,description,9.3,12,HexColor('#D7E8DA'))
for x,y in [(ox+role_w,267),(gx+role_w,267)]:
    c.setStrokeColor(MINT);c.setLineWidth(1.2);c.line(x,H-y,x+24,H-y);c.line(x+19,H-y+4,x+24,H-y);c.line(x+19,H-y-4,x+24,H-y)
for x, label in [(ox,'Public key / context'),(gx,'Six sealed ciphertexts'),(ex,'Two encrypted results')]:
    txt(x,309,label,9.2,'SansBold',MINT)
txt(M+16,322,'Organizer → evaluator: public relinearization key · Evaluator → organizer: encrypted verdicts',8.1,'Sans',HexColor('#C9DCCD'))
rule(M+16,336,CW-32,HexColor('#4B6D67'))
txt(M+16,352,'ab + c(a + b - 2ab)',23,'Serif',WHITE)
paragraph(M+16,386,CW-32,'For each scenario, two ciphertext multiplications with radix relinearization execute the 2-of-3 Boolean majority. The exact backend performs addition, subtraction and multiplication by plaintext 2. Across both scenarios the evaluator produces two encrypted verdicts, and the organizer validates bit values and zero padding.',10.4,14.5,HexColor('#DBEAE0'))
link(M,484,'Official pinned Primus FHE source',UPSTREAM,10.5)
paragraph(M,507,CW,f'primus_bfv 0.1.0 · revision <font size="8.3">{PIN}</font><br/>Verified role binaries: organizer, guardian and evaluator. The release bundles the Rust wrapper, upstream archive, lockfile, build script, licenses and original evidence.',9.8,14,INK)
box(M,577,CW,65,PALE,LINE,9)
eyebrow(M+13,588,'Experimental configuration')
paragraph(M+13,606,CW-26,'Ring degree 32 · plaintext modulus 193 · two ciphertext primes · Gaussian error σ = 0.849 · sparse ternary secret · Exact backend at level zero, radix log base 8.',9.7,13.5,INK)
txt(M,658,'Security and trust boundaries',18,'Serif')
paragraph(M,683,CW,'Synthetic only. Parameters have no validated security level. Honest participants, authenticated file delivery, a trusted evaluator and organizer-evaluator non-collusion are assumed. Digests check consistency, not identity or proof of computation. Side information and repeated drills can expose answers. No wallet key, recovery operation, transaction or independently certified remote evaluation is involved.',10,14.2,INK)
c.showPage()

# Page 3: evidence, actual mobile and desktop crops, and immediate reproduction instructions.
header(3,'Verification & reviewer workflow')
eyebrow(M,88,'Tested on the production release')
txt(M,107,'Reproducible, end to end.',30,'Serif')
metric_width=(CW-20)/3
for i,(value,label,sub) in enumerate([('52/52','Encrypted verdicts','26 drills, reference oracle'),('18/18','Expected rejections','Preserved gate replay'),(f'{len(verified["checks"])}/{len(verified["checks"])}','Product workflows','Live Chrome browser tests')]):
    x=M+i*(metric_width+10);box(x,157,metric_width,79,PALE,LINE,9)
    txt(x+11,165,value,25,'Serif',INK);txt(x+11,197,label,10,'SansBold',INK);paragraph(x+11,212,metric_width-18,sub,8.6,11,MUTED)
# Use cropped views of the real production screenshots to keep verdict and mobile details legible.
lw=336;rw=CW-lw-12
box(M,250,lw,263,WHITE,LINE,10);picture(EVIDENCE/'production-results.png',M+7,255,lw-14,230,(53,740,1228,1490));eyebrow(M+12,492,'Actual desktop · mixed result')
box(M+lw+12,250,rw,263,WHITE,LINE,10)
mobile=Image.open(EVIDENCE/'production-mobile-results.png'); mw,mh=mobile.size
picture(EVIDENCE/'production-mobile-results.png',M+lw+19,255,rw-14,230,(0,int(mh*.42),mw,int(mh*.75)))
eyebrow(M+lw+23,492,'Actual mobile result')
paragraph(M,526,CW,'The browser replay checked exact threshold boundaries and every verdict combination. The production test exercised separate guardian handoffs, organizer-only opening, malformed/duplicate/incompatible/stale packets, minimized exports, milestones, keyboard navigation and reduced-motion Pixel 7 emulation. Prior source rebuilds matched the three role binaries.',10.0,14.2,INK)
txt(M,595,'Reviewer walkthrough',19,'Serif')
steps=[('01','Run the guided example.','Observe routine satisfied and fallback not satisfied.'),('02','Try an independent rehearsal.','Create a session and use three guardian portals + a separate evaluator.'),('03','Open and export the verdicts.','Import digest notices and the encrypted result. Compare fresh sessions.')]
y=624
for n,title,body in steps:
    box(M,y,27,27,DEEP,None,6);txt(M+7,y+7,n,10,'SansBold',WHITE)
    txt(M+38,y,title,10.4,'SansBold',INK);txt(M+38,y+15,body,9.1,'Sans',MUTED);y+=37
link(M,743,'Reviewer instructions',REPO+'/blob/main/docs/reviewer.md',10);link(M+160,743,'Test evidence',REPO+'/tree/main/evidence',10);link(M+292,743,'Public application',PROD,10)
paragraph(M,762,CW,'Concept, research and feasibility checkpoint supplied by the project owner and research collaborator. Product implementation and release verification in the independent RIFAT5666 workspace with Codex assistance. Primus Labs authored the upstream FHE library.',7.7,10.5,MUTED)
c.showPage();c.save()
print(output)
