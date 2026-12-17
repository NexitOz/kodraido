"""Original editable outlines for the Kod Raido art notebook. No external assets."""
import json,re,math,random
from pathlib import Path
from collections import Counter
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'data/fantasy'
W,H=1024,660
# Shapes are authored in their own design space, then placed as layered vector linework.
def bez(pts,t):
 a=list(pts)
 while len(a)>1:a=[((1-t)*x+t*u,(1-t)*y+t*v) for ((x,y),(u,v)) in zip(a,a[1:])]
 return a[0]
def flatten(d):
 tokens=re.findall(r'[MLCQZ]|-?\d+(?:\.\d+)?',d)
 i=0; buf=[]; paths=[]; p=(0,0)
 def point():
  nonlocal i
  a=(float(tokens[i]),float(tokens[i+1]));i+=2;return a
 while i<len(tokens):
  c=tokens[i];i+=1
  if c=='M':
   if buf:paths.append(buf)
   p=point();buf=[p]
  elif c=='L':p=point();buf.append(p)
  elif c in ('Q','C'):
   pts=[p,point(),point()]
   if c=='C':pts.append(point())
   length=sum(math.dist(a,b) for a,b in zip(pts,pts[1:]));n=max(4,min(28,round(length/9)))
   buf.extend(bez(pts,k/n) for k in range(1,n+1));p=pts[-1]
  else:
   if c!='Z':raise ValueError((d,c))
   if buf[-1]!=buf[0]:buf.append(buf[0])
 if buf:paths.append(buf)
 return paths
def oval(x,y,rx,ry,n=31):
 return [(x+rx*math.cos(math.tau*i/n),y+ry*math.sin(math.tau*i/n)) for i in range(n+1)]
def polygon(*pts):return [*pts,pts[0]]
def circ(x,y,r):return oval(x,y,r,r)
def grid(x1,y1,x2,y2,n,dy,dx=0):
 return [[(x1+i*dx,y1+i*dy),(x2+i*dx,y2+i*dy)] for i in range(n)]
def inside(p,poly):
 x,y=p; hit=False
 for (a,b),(c,d) in zip(poly,poly[1:]):
  if (b>y)!=(d>y) and x<(c-a)*(y-b)/(d-b)+a:hit=not hit
 return hit
def cut(polyline,occluder):
 # Clip the paths rather than painting a rectangle over them. Result remains colorable.
 mnx=min(x for x,y in occluder);mxx=max(x for x,y in occluder);mny=min(y for x,y in occluder);mxy=max(y for x,y in occluder)
 if all(x<mnx for x,y in polyline) or all(x>mxx for x,y in polyline) or all(y<mny for x,y in polyline) or all(y>mxy for x,y in polyline):return [polyline]
 out=[]; active=[]
 for a,b in zip(polyline,polyline[1:]):
  ax,ay=a;bx,by=b;vx=bx-ax;vy=by-ay
  if abs(vx)+abs(vy)<.00001:continue
  t=[0,1]
  if max(ax,bx)>=mnx and min(ax,bx)<=mxx and max(ay,by)>=mny and min(ay,by)<=mxy:
   for c,d in zip(occluder,occluder[1:]):
    wx=d[0]-c[0];wy=d[1]-c[1];den=vx*wy-vy*wx
    if abs(den)<1e-8:continue
    i=((c[0]-ax)*wy-(c[1]-ay)*wx)/den
    j=((c[0]-ax)*vy-(c[1]-ay)*vx)/den
    if .00001<i<.99999 and -.00001<=j<=1.00001:t.append(i)
  t=sorted(set(t))
  for i,j in zip(t,t[1:]):
   q=((i+j)*vx/2+ax,(i+j)*vy/2+ay)
   if inside(q,occluder):
    if len(active)>1:out.append(active)
    active=[]
   else:
    start=(ax+vx*i,ay+vy*i);end=(ax+vx*j,ay+vy*j)
    if active and math.dist(active[-1],start)>1e-5:
     if len(active)>1:out.append(active)
     active=[]
    if not active:active=[start]
    active.append(end)
 if len(active)>1:out.append(active)
 return out
class Art:
 def __init__(self):self.st=[]
 def add(self,path,w=3,stage=2):
  if isinstance(path,str):
   for p in flatten(path):self.add(p,w,stage)
  elif len(path)>1:self.st.append((path,w,stage))
 def many(self,ps,w=3,stage=2):
  for p in ps:self.add(p,w,stage)
 def layer(self,path,details=(),w=5,stage=1):
  p=flatten(path)[0] if isinstance(path,str) else path
  self.st=[(piece,weight,s) for old,weight,s in self.st for piece in cut(old,p) if sum(math.dist(a,b) for a,b in zip(piece,piece[1:]))>3]
  self.add(p,w,stage)
  self.many(details,3,2)
 def render(self):
  data=[]
  for p,w,s in self.st:
   ints=[]
   for x,y in p:
    xy=[min(1013,max(10,round(x))),min(649,max(10,round(y)))]
    if not ints or xy!=ints[-1]:ints.append(xy)
   if len(ints)>=2:
    data.append((max(2,min(12,round(w))),s,[v for pt in ints for v in pt]))
  return data
def place(path,x,y,scale,flip=False):
 ps=flatten(path) if isinstance(path,str) else [path]
 return [[(x+u*scale*(-1 if flip else 1),y+v*scale) for u,v in p] for p in ps]
def glint(x,y,r):
 return polygon((x,y-r),(x+r*.23,y-r*.23),(x+r,y),(x+r*.23,y+r*.23),(x,y+r),(x-r*.23,y+r*.23),(x-r,y),(x-r*.23,y-r*.23))
def repeatflorets(a,coords,r,heavy=False):
 for k,(x,y) in enumerate(coords):
  a.add(glint(x,y,r*(.75+k%3*.15)),4 if heavy else 2,2)
# Each beginner drawing has a bespoke readable outer contour plus its own details.
# Format: slug / title / category / silhouette / detail paths / focus sentence.
BASIC=[
('eye-spark','Аниме-глаз со звездой','Детали','M -155 1 Q -5 -116 158 0 Q 20 112 -155 1 Z','M -59 -38 C -99 76 94 93 66 -42 M -20 -10 C -38 48 38 54 29 -15 Z M -6 -37 L 1 -21 L 19 -17 L 4 -11 L 0 7 L -7 -12 L -22 -18 L -8 -22 Z','Обведи веки, затем радужку и блик.'),
('eyes-blush','Улыбка чиби','Детали','M -147 -38 C -144 -117 132 -121 147 -39 C 176 95 92 143 0 143 C -92 143 -177 92 -147 -38 Z','M -105 14 Q -76 -24 -48 14 M 50 14 Q 79 -24 106 14 M -24 47 Q 0 68 24 47 Q 15 89 0 89 Q -15 89 -24 47 Z M -115 48 L -91 46 M 92 46 L 117 48','Поймай ритм закрытых глаз и маленькой улыбки.'),
('fox-mask','Маска кицунэ','Детали','M -109 13 L -128 -137 Q -75 -134 -39 -57 Q 0 -68 39 -56 Q 72 -133 128 -137 L 106 11 Q 110 86 0 129 Q -110 86 -109 13 Z','M -100 -108 L -65 -53 L -92 -20 Z M 100 -108 L 65 -53 L 92 -20 Z M -87 12 Q -59 -7 -27 22 Q -54 31 -87 12 Z M 87 12 Q 59 -7 27 22 Q 54 31 87 12 Z M -21 67 Q 0 55 21 67 L 0 87 Z M -73 40 L -44 51 M 73 40 L 44 51','Наметь симметрию маски и красные узоры.'),
('hair-bow','Бант на заколке','Детали','M -16 -28 Q -87 -84 -147 -65 Q -163 -16 -145 52 Q -77 76 -19 29 Q 0 46 21 29 Q 82 75 145 52 Q 161 -14 145 -65 Q 84 -84 19 -26 Q 1 -39 -16 -28 Z','M -16 -28 Q -31 0 -19 29 M 19 -26 Q 33 0 21 29 M -138 -41 Q -95 -44 -53 -6 M 137 -41 Q 92 -40 52 -6 M -122 28 Q -89 36 -54 15 M 123 29 Q 88 34 54 15','Сначала две большие петли, потом складки.'),
('moon-pin','Лунная заколка','Детали','M 58 -117 C -59 -119 -113 -26 -92 50 C -67 134 54 153 126 78 C 32 111 -40 50 -30 -21 C -27 -59 5 -103 58 -117 Z','M -83 61 Q -11 140 86 100 M 48 -68 L 60 -34 L 92 -24 L 60 -15 L 48 18 L 38 -15 L 3 -24 L 38 -34 Z M 116 -65 L 121 -52 L 135 -49 L 121 -44 L 116 -29 L 112 -44 L 98 -49 L 112 -52 Z','Построй серп из двух дуг, а звёзды из коротких лучей.'),
('oni-horn','Рог они и талисман','Детали','M -59 119 C -121 76 -136 -29 -112 -103 C -95 -52 -37 -24 2 56 C 17 26 55 -27 87 -87 C 120 -31 112 78 40 122 Q 0 151 -59 119 Z','M -99 -50 Q -94 22 -61 59 M -81 75 Q -57 111 -31 117 M 91 -26 Q 92 40 66 64 M 33 84 L 33 122 L 13 140 L 0 130 L -17 143 L -34 124 L -36 84 Z','Оставь светлую полоску на изгибе рога.'),
('hand-heart','Жест: сердечко','Детали','M -72 120 L -80 45 Q -148 -1 -131 -56 Q -121 -100 -63 -79 L 0 -30 L 61 -80 Q 118 -102 130 -58 Q 144 -8 80 46 L 71 120 Z','M -80 45 Q -35 29 0 -30 Q 32 27 80 46 M -65 -47 Q -39 -28 -23 -11 M 65 -47 Q 39 -28 23 -11 M -72 99 L 72 99','Разметь сердечко и дорисуй рукава.'),
('potion','Зелье храбрости','Предметы','M -38 -129 L 38 -129 L 38 -67 C 101 -39 130 23 115 83 Q 102 129 59 141 L -59 141 Q -102 128 -116 83 C -129 20 -95 -41 -38 -67 Z','M -38 -106 L 38 -106 M -85 34 Q -51 6 -4 33 Q 45 60 100 31 M -23 63 L 0 47 L 25 63 L 19 90 L -19 90 Z M -83 86 Q -77 111 -46 117','Отметь уровень жидкости и блики на стекле.'),
('luck-ticket','Билет на поезд','Предметы','M -158 -86 L 154 -86 L 154 -46 C 107 -42 106 44 154 47 L 154 86 L -158 86 L -158 46 C -116 41 -116 -43 -158 -47 Z','M -88 -65 L -88 67 M -64 -43 L 91 -43 L 91 19 L -64 19 Z M -47 43 L -7 43 M 13 43 L 52 43 M 65 43 L 95 43 M -44 -5 L -18 -27 L 8 -5 L 35 -27 L 62 -5','Раздели билет на корешок и поле для своего знака.'),
('onigiri','Онигири с лицом','Предметы','M -133 82 C -137 47 -110 21 -70 -61 C -29 -140 27 -140 70 -61 C 110 18 138 53 130 84 Q 122 131 0 139 Q -123 130 -133 82 Z','M -47 132 L -47 62 Q -47 42 -26 41 L 29 41 Q 48 44 48 62 L 48 132 M -64 17 Q -53 3 -43 17 M 42 17 Q 53 3 64 17 M -11 16 Q 0 29 13 16','Закрась нори отдельно от риса и добавь румянец.'),
('ramen','Рамэн после школы','Предметы','M -150 5 Q -105 -53 0 -54 Q 105 -54 150 5 L 123 88 Q 98 136 0 139 Q -98 136 -123 88 Z','M -151 5 Q 0 68 151 5 M -109 82 Q 0 110 109 82 M -72 6 C -66 -26 -17 -31 3 -2 Q 19 20 -9 22 Q -42 31 -72 6 Z M 42 -12 Q 52 1 98 4 M 29 -29 Q 43 -16 83 -17 M 26 -20 L 114 -144 L 125 -136 L 52 -18 M 52 8 L 146 -112 L 157 -102 L 74 9','Сделай чашу объёмной двумя дугами, затем нарисуй начинку.'),
('sketchbook','Путевой скетчбук','Предметы','M -161 -95 Q -83 -125 0 -84 Q 83 -125 161 -95 L 161 107 Q 76 83 0 119 Q -78 85 -161 107 Z','M 0 -84 L 0 119 M -140 -69 Q -70 -88 -18 -62 M -140 -41 Q -69 -58 -18 -35 M -140 51 Q -69 27 -18 50 M 18 -59 Q 73 -87 139 -67 M 30 55 L 59 -3 L 82 31 L 109 -26 L 139 54 Z','Повтори изгиб страниц, потом добавь рисунок внутри.'),
('headphones','Наушники диджея','Предметы','M -126 38 L -126 -15 C -126 -147 127 -151 126 -15 L 126 38 L 105 38 L 105 -12 C 103 -120 -102 -121 -105 -12 L -105 38 Z','M -126 30 Q -156 36 -155 72 L -155 103 Q -151 132 -126 135 L -91 135 L -91 30 Z M 126 30 Q 156 36 155 72 L 155 103 Q 151 132 126 135 L 91 135 L 91 30 Z M -133 57 L -133 111 M 133 57 L 133 111','Используй зеркальные формы для двух амбушюров.'),
('wing-key','Ключ с крылышками','Предметы','M -47 -58 Q -87 -129 -154 -105 Q -148 -41 -60 -24 Q -44 8 -15 15 L -15 120 L 18 120 L 18 94 L 43 94 L 43 68 L 18 68 L 18 15 Q 45 4 59 -24 Q 148 -40 154 -104 Q 88 -129 46 -57 Q 0 -97 -47 -58 Z','M -38 -32 Q 0 -61 38 -32 Q 35 -1 0 7 Q -35 -1 -38 -32 Z M -137 -91 Q -114 -63 -72 -53 M 137 -91 Q 114 -63 72 -53','Собери крылья вокруг головки, затем добавь зубцы.'),
('magic-sword','Меч с руной','Предметы','M -29 44 L -29 -96 L 0 -139 L 29 -96 L 29 44 L 84 44 L 84 66 L 21 66 L 21 134 L -21 134 L -21 66 L -84 66 L -84 44 Z','M 0 -104 L 0 44 M -16 83 L 17 74 M -16 102 L 17 93 M -16 121 L 17 112 M -58 51 L 57 51','Наметь острие и гарду, потом укрась рукоять.'),
('lantern','Фонарик у порога','Предметы','M -62 -99 L 62 -99 L 95 -68 L 86 97 L 59 122 L -59 122 L -86 97 L -95 -68 Z','M -95 -68 L 95 -68 M -86 97 L 86 97 M -51 -60 Q -82 7 -47 96 M 51 -60 Q 82 7 47 96 M -10 -99 L -10 -141 Q -10 -154 0 -154 Q 10 -154 10 -141 L 10 -99 M -16 8 L 0 -18 L 16 8 L 0 39 Z','Подбери один тёплый цвет для света и один холодный для корпуса.'),
('chibi-mage','Чиби-маг','Персонажи','M -141 -19 L -97 -40 L -26 -139 L 92 -103 L 107 -49 L 146 -24 Q 111 11 77 13 Q 85 61 47 81 L 69 132 L -70 132 L -46 80 Q -85 62 -77 14 Q -129 12 -141 -19 Z','M -96 -40 Q -12 -24 107 -49 M -104 -21 Q -7 3 110 -26 M -63 29 Q -49 10 -34 30 M 34 30 Q 48 12 62 30 M -20 48 Q 0 65 20 48 M -44 81 Q 0 105 46 81 M 0 105 L 0 131 M 7 -81 L 14 -59 L 36 -54 L 14 -46 L 7 -27 L 0 -46 L -22 -54 L 0 -59 Z','Начни с огромной шляпы: она задаёт силуэт чиби.'),
('chibi-knight','Чиби-рыцарь','Персонажи','M -92 -64 C -81 -143 82 -143 92 -64 L 108 11 L 73 63 L 49 69 L 74 133 L 32 145 L 0 119 L -32 145 L -74 133 L -49 69 L -73 63 L -108 11 Z','M -88 -45 L 88 -45 L 76 12 L 42 30 L -41 30 L -76 12 Z M -61 -20 L -19 -20 M 20 -20 L 61 -20 M -47 72 L 47 72 L 38 106 L 0 117 L -38 105 Z M 0 78 L 0 110 M -22 91 L 22 91','Отдели забрало и щит, не перегружая мелкими заклёпками.'),
('ghost-note','Призрак-меломан','Персонажи','M -132 111 C -158 47 -126 -103 -41 -130 C 82 -180 141 -58 128 23 L 154 73 Q 145 111 104 96 Q 84 142 47 108 Q 21 145 -18 116 Q -52 148 -78 109 Q -112 146 -132 111 Z','M -79 0 Q -63 -23 -47 0 M 31 0 Q 47 -23 62 0 M -28 30 Q -6 50 17 30 Q 9 62 -7 62 Q -18 62 -28 30 Z M -82 -57 Q -40 -113 26 -88 M 81 27 L 81 58 Q 53 40 57 70 Q 64 89 82 77 L 89 31 L 112 35 L 112 26 Z','Сделай мягкую волну по низу силуэта и маленькую ноту.'),
('dragon-egg','Дракончик в скорлупе','Персонажи','M -123 1 Q -118 -40 -80 -66 L -102 -123 Q -51 -116 -34 -80 Q 0 -89 34 -80 Q 51 -116 102 -123 L 80 -66 Q 118 -40 123 1 L 140 46 Q 120 135 0 143 Q -119 135 -140 46 Z','M -140 46 L -91 36 L -61 64 L -24 38 L 9 67 L 44 38 L 73 64 L 105 36 L 140 46 M -75 -16 Q -56 -40 -38 -16 M 37 -16 Q 55 -40 75 -16 M -17 10 Q 0 26 17 10 M -83 93 L -65 101 M 53 105 L 78 91','Сначала скорлупа зигзагом, затем мордочка над ней.'),
('rabbit-hood','Зайка в капюшоне','Персонажи','M -105 -11 Q -173 -148 -91 -157 Q -67 -149 -48 -73 Q 0 -91 48 -73 Q 67 -149 91 -157 Q 173 -149 105 -11 Q 147 47 106 101 Q 67 139 0 140 Q -67 138 -106 101 Q -147 48 -105 -11 Z','M -107 -119 Q -86 -142 -68 -64 M 107 -119 Q 86 -142 68 -64 M -100 50 C -74 -33 75 -33 100 50 Q 105 103 0 116 Q -105 104 -100 50 Z M -56 53 Q -39 34 -22 53 M 22 53 Q 39 34 56 53 M -13 72 Q 0 89 13 72','Мягкая форма капюшона важнее мелких деталей.'),
('snow-window','Зимнее окно','Миры','M -142 137 L -142 -30 C -142 -162 142 -162 142 -30 L 142 137 Z','M -121 112 L -121 -30 C -121 -133 121 -133 121 -30 L 121 112 Z M 0 -108 L 0 112 M -121 17 L 121 17 M -120 85 Q -68 56 0 84 Q 64 57 121 83 M -74 76 L -74 32 L -101 65 L -47 65 Z M 76 77 L 76 37 L 48 68 L 104 68 Z','Покажи тепло рамы и холодный пейзаж за стеклом.'),
('mushroom-home','Грибной дом','Миры','M -164 -8 C -123 -172 115 -166 162 -8 Q 125 23 67 18 L 86 128 L -86 128 L -66 18 Q -126 23 -164 -8 Z','M -161 -8 Q 0 35 161 -8 M -28 128 L -28 76 C -28 51 24 51 24 76 L 24 128 Z M -114 -48 C -121 -72 -69 -100 -54 -78 C -43 -58 -97 -37 -114 -48 Z M 22 -92 C 48 -109 95 -79 83 -55 C 76 -36 8 -62 22 -92 Z','Раскрась шляпку отдельно от ножки и оставь свет у входа.'),
('tiny-torii','Ворота в другой мир','Миры','M -173 -84 Q 0 -41 173 -84 L 163 -47 L 87 -40 L 84 -15 L 135 -15 L 135 12 L 82 12 L 63 126 L 36 126 L 52 12 L -52 12 L -36 126 L -63 126 L -82 12 L -135 12 L -135 -15 L -84 -15 L -87 -41 L -163 -47 Z','M -84 -15 L 84 -15 M -90 -38 L 90 -38 M -54 13 L 54 13 M -20 -38 L -20 -14 L 20 -14 L 20 -38 Z M -170 130 Q 0 111 170 130','Держи стойки симметричными, а крышу чуть изогнутой.'),
('portal-gate','Портал в облаках','Миры','M -112 123 L -112 -21 C -112 -164 112 -164 112 -21 L 112 123 Z','M -85 106 L -85 -21 C -86 -125 86 -125 85 -21 L 85 106 Z M -85 54 Q -30 -11 8 46 Q 40 6 85 44 M -85 76 Q -41 53 -11 79 Q 16 40 85 67 M 15 -38 L 23 -22 L 39 -16 L 23 -9 L 15 8 L 9 -9 L -8 -16 L 9 -22 Z','Нарисуй две арки и отдели небо от облаков.'),
('stair-moon','Лестница к луне','Миры','M -155 125 L -155 95 L -120 95 L -120 65 L -88 65 L -88 35 L -54 35 L -54 5 L -20 5 L -20 -25 L 14 -25 L 14 -55 L 48 -55 L 48 -83 L 98 -83 L 98 -53 L 68 -53 L 68 -24 L 35 -24 L 35 6 L 2 6 L 2 36 L -32 36 L -32 66 L -65 66 L -65 96 L -100 96 L -100 125 Z','M 69 -121 Q 151 -175 174 -91 Q 183 -31 119 -12 Q 165 -65 112 -113 Q 98 -126 69 -121 Z M -179 127 L 137 127','Повтори ритм ступеней и поставь луну за лестницей.'),
('sky-isle','Летающий остров','Миры','M -172 -31 Q -77 -77 3 -70 Q 91 -67 171 -31 L 124 35 L 76 48 L 37 113 L -3 132 L -60 92 L -81 54 L -128 34 Z','M -172 -31 Q 0 39 171 -31 M -110 16 L -39 59 L -8 116 M 98 10 L 37 57 L 12 113 M -33 -52 L -33 -104 L 16 -145 L 68 -104 L 68 -42 M -33 -104 L 68 -104 M -10 -71 L 20 -71 L 20 -49 L -10 -49 Z','Раздели остров на плоскую лужайку и камни снизу.'),
('paper-crane','Бумажный журавлик','Предметы','M -164 -39 L -40 -18 L -5 -125 L 27 -92 L 64 -132 L 156 -145 L 94 -34 L 173 51 L 60 21 L 12 119 L -41 51 L -164 -39 Z','M -40 -18 L 60 21 L 27 -92 M -41 51 L -40 -18 L 12 119 M 27 -92 L 94 -34 L 156 -145','Отметь сгибы: они создадут ощущение бумаги.'),
]
HAIR={
 'sweep':'M -75 83 Q -98 27 -53 3 Q -23 -27 36 -11 Q 97 1 101 63 L 92 105 L 69 83 L 58 99 L 34 61 L 30 88 L 0 57 L -26 83 L -29 56 Q -58 70 -75 83 Z',
 'braid':'M -75 62 Q -78 19 -38 -3 Q 10 -30 59 -3 Q 112 22 96 76 L 114 144 L 99 167 L 117 197 L 101 233 L 72 220 L 73 176 L 49 150 L 62 81 Q 26 67 5 41 Q -17 74 -75 87 Z',
 'bob':'M -94 134 Q -101 82 -88 32 Q -81 -12 -15 -19 Q 98 -24 100 61 L 100 143 L 68 144 L 70 78 L 32 69 L 25 86 L -8 67 L -22 88 L -52 67 L -60 140 Z',
 'spike':'M -83 83 L -111 46 L -85 48 L -96 3 L -68 25 L -43 -21 L -27 5 L 11 -28 L 21 3 L 56 -17 L 59 12 L 100 12 L 83 40 L 103 66 L 68 91 L 54 68 L 31 91 L 22 58 L -3 83 L -22 65 L -51 86 L -50 62 Z',
 'tails':'M -73 53 C -133 38 -146 101 -136 158 L -112 146 L -103 181 L -87 158 L -80 96 Q -84 115 -68 119 L -63 78 L -19 53 L -13 74 L 20 57 L 36 83 L 56 65 L 73 101 L 78 90 L 84 163 L 112 186 L 113 155 L 140 173 C 165 82 133 42 79 48 Q 65 -15 5 -19 Q -55 -20 -73 53 Z',
 'hood':'M -101 119 Q -148 85 -103 20 Q -81 -17 -11 -31 Q 76 -27 109 22 Q 153 94 102 121 L 76 146 Q 90 104 73 53 Q 49 18 -5 16 Q -61 19 -77 69 L -73 146 Z',
 'cap':'M -93 58 C -101 6 -60 -26 12 -23 C 67 -19 111 15 105 53 Q 160 60 136 74 Q 92 92 -44 80 L -95 67 Z',
 'long':'M -121 161 Q -107 100 -101 62 Q -96 11 -47 -10 Q 9 -34 64 -9 Q 116 11 109 82 L 120 174 L 92 154 L 83 201 L 60 180 L 72 111 L 59 75 L 45 95 L 21 61 Q -17 89 -72 80 L -65 138 L -74 175 L -95 159 Z',
 'ears':'M -85 75 L -110 -24 Q -56 -22 -39 7 Q 0 -7 43 9 Q 63 -29 111 -25 L 92 72 L 73 95 L 49 74 L 26 93 L 9 61 L -16 89 L -36 66 L -60 89 Z',
 'monk':'M -78 83 C -112 24 -57 -23 -6 -24 Q 71 -23 90 33 Q 102 61 74 83 L 58 45 L 35 54 Q -9 36 -52 61 L -60 88 Z'
}
HAIRLINE={
 'sweep':'M -69 52 Q -49 22 -6 15 M -31 46 Q -4 13 40 14 M 28 26 Q 53 24 76 50',
 'braid':'M -67 51 Q -49 18 -15 12 M 38 14 Q 75 29 81 63 M 78 117 L 101 140 L 82 166 L 105 190 L 87 213',
 'bob':'M -77 78 L -77 121 M -65 51 Q -43 26 -18 13 M 69 24 Q 85 48 85 89 M 84 91 L 84 127',
 'spike':'M -61 30 L -41 17 M -23 41 L 9 7 M 31 40 L 54 23 M 65 54 L 82 44',
 'tails':'M -68 54 Q -44 17 -8 10 M 45 18 Q 65 32 77 57 M -110 66 Q -131 99 -119 131 M 105 72 Q 125 105 125 140',
 'hood':'M -110 83 Q -122 51 -91 16 Q -44 -17 -13 -14 M 68 1 Q 106 23 115 56 M 104 73 Q 117 96 97 119',
 'cap':'M -88 55 Q -14 48 105 53 M -32 43 Q -14 -5 15 -14 M 30 24 L 59 24 L 59 44 L 30 44 Z',
 'long':'M -90 51 Q -75 19 -27 9 M 48 9 Q 87 30 93 67 M -99 142 L -84 94 M 85 161 L 93 104',
 'ears':'M -87 -10 L -61 16 L -79 33 Z M 87 -10 L 63 17 L 81 34 Z M -47 39 Q -24 17 10 18',
 'monk':'M -52 36 Q -36 7 -2 -1 M 15 7 Q 48 10 65 40'
}
OUTFITS={
 'uniform':('M -65 158 L -30 198 L -6 170 L 12 170 L 36 198 L 68 157 M -8 213 L -24 293 L 0 316 L 24 293 L 8 213 Z M -97 247 L -62 247 L -62 277 L -97 277 Z','M -131 260 L -102 229 M 128 260 L 100 227'),
 'cloak':('M -47 146 L -31 195 L 0 210 L 34 195 L 45 146 M -63 161 Q -129 255 -99 347 M 57 162 Q 106 227 89 347 M -3 202 L 11 210 L -1 222 L -15 210 Z','M -78 276 Q -85 306 -75 345 M 68 275 Q 75 310 64 345'),
 'ranger':('M -85 190 L 67 317 L 83 306 L -57 172 Z M -29 226 L 36 274 L 72 258 L 45 228 Z M -115 221 L -86 221 L -84 252 L -115 255 Z','M -121 280 L -95 244 M 122 282 L 94 245 M -19 277 L -1 298 M 1 280 L 23 301'),
 'leather':('M -64 159 L -57 204 L -8 195 L 32 216 L 66 164 M -70 167 L -84 212 L -51 221 L -82 265 L -29 282 L -11 231 M 58 170 L 79 224 L 51 228 L 72 277 L 51 291 L 21 231 M 8 223 L 17 348','M -102 275 L -63 298 M 108 275 L 75 293 M -67 324 L -32 333'),
 'tech':('M -85 181 L -65 225 L 65 225 L 84 181 M -54 242 L 55 242 L 67 278 L 43 318 L -42 318 L -67 278 Z M -26 266 L 28 266 L 28 295 L -26 295 Z','M -112 198 L -105 246 L -139 252 M 112 198 L 105 246 L 139 252 M -42 330 L 42 330'),
 'kimono':('M -77 165 L 66 325 M 72 164 L -35 275 L -63 250 L 44 156 M -95 300 L 94 300 L 91 324 L -92 324 Z','M -104 215 L -124 291 M 104 215 L 124 291 M -49 315 Q 0 291 50 315'),
 'coat':('M -70 163 L -42 205 L -18 195 L -10 347 M 66 163 L 40 205 L 19 194 L 15 347 M -114 296 L -75 277 L -65 299 L -105 322 Z M 112 296 L 75 277 L 65 299 L 106 322 Z','M -82 231 L -62 265 M 80 232 L 62 265 M -22 245 L -13 245 M -23 278 L -13 278 M -23 311 L -13 311'),
 'armor':('M -58 173 L -37 197 L 36 197 L 56 173 M -79 217 L -48 206 L 47 206 L 82 217 L 70 267 L 39 319 L -37 319 L -70 267 Z M -51 226 L 51 226 L 41 273 L -41 273 Z','M -142 252 L -111 229 L -92 249 L -105 281 L -142 288 M 142 252 L 111 229 L 92 249 L 105 281 L 142 288'),
 'sailor':('M -99 179 L -72 246 L 0 205 L 72 246 L 99 179 M -83 181 L -65 225 L 0 194 L 64 225 L 83 181 M -13 219 Q -58 201 -44 240 Q -29 254 -13 230 L 16 230 Q 33 254 47 240 Q 59 200 16 219 Z','M -129 288 L -93 288 M 92 288 L 128 288 M -131 305 L -97 305 M 98 305 L 131 305'),
 'work':('M -68 168 L -65 217 L -42 238 L -35 198 M 68 168 L 65 217 L 42 238 L 35 198 M -66 222 L 66 222 L 76 346 L -76 346 Z M -38 255 L 37 255 L 35 294 L -34 294 Z','M -126 270 L -92 256 M 124 270 L 91 256 M -68 232 L -49 232 M 49 232 L 68 232')
}
# Expressions change brows, eye shape and mouth, rather than only hair or color.
EXP={
 'calm':'M -55 98 Q -36 83 -18 99 Q -35 114 -53 102 Z M 17 99 Q 35 84 54 98 L 53 103 Q 36 114 17 99 Z M -18 151 Q 0 157 19 151',
 'smile':'M -56 99 Q -36 74 -17 99 M 17 99 Q 36 74 56 99 M -19 147 Q 0 156 19 147 Q 13 174 0 172 Q -13 170 -19 147 Z',
 'stern':'M -55 86 L -20 98 M 20 98 L 55 86 M -54 105 L -22 105 M 23 105 L 53 105 M -16 154 L 14 150',
 'awake':'M -58 100 Q -42 78 -24 84 Q -11 98 -24 116 Q -48 123 -58 100 Z M 19 101 Q 31 78 49 84 Q 63 98 49 116 Q 28 121 19 101 Z M -13 157 Q 0 142 13 157 Q 0 171 -13 157 Z',
 'wink':'M -58 100 Q -42 80 -24 87 Q -11 99 -24 116 Q -48 123 -58 100 Z M 18 105 Q 44 93 54 104 M -10 149 Q 8 168 26 145',
 'quiet':'M -57 106 Q -37 91 -21 103 M 20 103 Q 39 91 57 106 M -7 151 Q 0 149 8 151'
}
def transform_one(shape,x,y,s,flip=False):return place(shape,x,y,s,flip)[0]
def char(a,x,y,s,hair='sweep',outfit='ranger',expr='calm',pose='bust',flip=False,prop=None,scene=False,variant=0):
 def move(p):
  def pt(u,v):
   if not scene:return x+u*s*(-1 if flip else 1),y+v*s
   # Narrow the head relative to the body for the more mature scene silhouettes.
   nx=.73 if v<=131 else .73+.24*min(1,(v-131)/65)
   ny=v*.80 if v<=175 else 140+(v-175)*1.10
   return x+u*nx*s*(-1 if flip else 1),y+ny*s
  return [pt(u,v) for u,v in p]
 def line(d,w=3,stage=2):
  ps=flatten(d) if isinstance(d,str) else [d]
  a.many((move(p) for p in ps),max(2,w*s),stage)
 def layer(d,w=6,stage=1):a.layer(move(flatten(d)[0]),w=max(3,w*s),stage=stage)
 if pose=='bust':
  layer('M -29 141 L 29 141 L 41 164 Q 153 168 151 291 L 146 349 L -146 349 L -151 291 Q -153 169 -41 164 Z')
 elif pose=='stand':
  layer('M -62 314 L 64 313 L 69 419 L 62 487 L 91 511 L 86 530 L 31 528 L 24 505 L 11 429 L -5 379 L -22 433 L -36 511 L -53 530 L -99 528 L -93 507 L -66 488 L -70 423 Z')
  line('M -66 462 L -34 462 M 32 462 L 64 462 M -72 515 L -44 518 M 39 518 L 77 515',4)
  layer('M -28 140 L 28 140 L 47 159 Q 92 166 100 215 L 118 282 L 105 318 L 85 314 L 66 246 L 75 342 L 4 383 L -76 344 L -62 244 L -92 303 L -118 316 L -130 298 L -100 247 Q -99 165 -46 158 Z')
 elif pose=='leap':
  layer('M -59 296 L 49 294 L 76 347 L 170 376 L 201 364 L 206 392 L 182 418 L 151 404 L 47 387 L 15 339 L -33 408 L -77 453 L -130 460 L -145 443 L -106 426 L -69 374 Z')
  line('M 52 365 L 157 398 M -70 390 L -34 335 M -119 445 L -82 437 M 177 392 L 198 380',4)
  layer('M -30 137 L 28 139 L 48 163 L 82 170 L 132 133 L 167 133 L 169 158 L 102 219 L 69 224 L 81 321 L -26 364 L -72 335 L -57 225 L -90 229 L -162 191 L -164 161 L -142 156 L -73 181 L -48 156 Z')
 elif pose=='guard':
  layer('M -58 315 L 55 313 L 83 409 L 121 470 L 158 492 L 153 517 L 105 514 L 79 486 L 27 426 L 2 379 L -32 423 L -80 483 L -84 518 L -140 517 L -145 497 L -111 473 L -80 409 Z')
  line('M -100 478 L -60 473 M 67 470 L 114 465 M -78 415 L -49 404 M 52 404 L 83 421',4)
  layer('M -29 145 L 32 145 L 45 158 L 95 183 L 86 204 L 48 200 L 104 254 L 137 220 L 156 220 L 167 237 L 118 295 L 86 289 L 62 269 L 72 352 L -70 349 L -61 261 L -85 284 L -120 269 L -161 216 L -153 196 L -126 202 L -95 241 L -58 176 Z')
 elif pose=='sit':
  layer('M -83 312 L 73 317 Q 108 328 152 372 L 236 401 L 259 394 L 273 417 L 244 437 L 194 431 L 113 414 L 49 378 L 38 423 L 177 464 L 215 455 L 226 474 L 194 498 L 162 498 L -14 461 Q -59 451 -53 410 Z')
  line('M 14 426 L 110 460 M 114 397 L 201 419 M 194 474 L 216 469',4)
  layer('M -29 142 L 22 142 L 34 159 L 77 175 L 124 251 L 146 260 L 147 281 L 114 289 L 90 266 L 61 229 L 85 336 L -83 365 L -68 260 L -123 311 L -151 310 L -154 287 L -87 204 L -55 170 Z')
 elif pose=='back':
  layer('M -64 295 L 64 293 L 67 410 L 75 522 L 18 522 L 7 430 L -3 385 L -19 428 L -28 518 L -83 520 L -81 416 Z')
  layer('M -35 129 L 35 129 L 45 157 Q 103 169 105 213 L 121 297 L 97 315 L 73 275 L 83 365 L -85 374 L -73 267 L -96 311 L -122 292 L -104 211 Q -101 167 -46 157 Z')
  line('M -42 158 Q 0 209 46 158 M -63 197 L -44 258 L -45 349 M 62 194 L 42 258 L 45 354 M -30 255 L 31 255 L 27 314 L -26 314 Z M -17 278 L 17 278 M -10 294 L 10 294',4)
  layer('M -73 124 Q -89 90 -71 38 Q -55 -14 -4 -18 Q 55 -20 74 32 Q 95 84 71 129 Q 39 174 -4 161 Q -45 161 -73 124 Z')
  line('M -67 87 Q -54 20 -12 7 M -42 132 Q -13 113 -9 40 M 41 135 Q 64 108 54 69 M 8 157 Q 27 135 22 98',4)
 else:raise ValueError(pose)
 if pose!='back':
  for d,w in zip(OUTFITS[outfit],(5,3)):line(d,w)
  layer('M -71 66 L -84 93 Q -91 117 -64 126 Q -49 161 -7 179 Q 6 182 18 177 Q 53 162 66 128 Q 91 116 84 97 L 72 64 L 49 31 L -45 30 Z')
  line('M -70 103 Q -77 99 -76 112 M 70 104 Q 77 99 76 112 M -3 112 L -7 132 L 5 132',3)
  line(EXP[expr],4)
  if expr in ('calm','awake','wink'):
   for ux in ([-38] if expr=='wink' else [-38,37]):
    line(oval(ux,102,7,9,13),3);line(oval(ux-2,99,2.4,2.6,8),2.3)
  layer(HAIR[hair],6)
  line(HAIRLINE[hair],3.7)
 if scene:
  if pose in ('stand','back','guard'):
   line('M -44 355 Q -34 373 -29 406 M 29 348 Q 33 370 39 395 M -65 448 L -59 469 M 51 438 L 56 458',2.4)
  if pose=='stand':
   line('M -129 294 L -107 295 L -99 302 M -123 300 L -110 301 M -118 307 L -107 308 M 91 303 L 109 301 M 95 310 L 106 307',2.2)
  if pose=='guard':
   line('M -152 206 L -132 207 M -154 213 L -132 218 M 141 227 L 153 231 M 139 234 L 151 238 M -115 490 L -98 494 M 126 486 L 138 492',2.2)
  if pose=='sit':
   line('M -151 297 L -129 294 M -147 304 L -132 301 M 123 265 L 136 269 M 121 270 L 132 275 M 219 413 L 241 413 M 180 480 L 203 474',2.2)
  if pose=='leap':
   line('M -161 170 L -148 175 M -162 179 L -143 184 M 150 142 L 162 145 M 147 149 L 160 152 M -107 430 L -87 432 M 171 396 L 188 384',2.2)
  # Sparse engraved shading follows the sleeve and hips, not the paper grid.
  side=-1 if variant%2 else 1
  for k in range(5):
   u=side*(76+k*3);v=207+k*9
   line([(u,v),(u+side*11,v+6)],2.3)
  for k in range(4):
   u=side*(38+k*3);v=315+k*6
   line([(u,v),(u+side*16,v+6)],2.0)
  if pose not in ('back',) and outfit in ('armor','tech','ranger'):
   line(oval(45,215,8,7,18),2.6)
 if prop=='sword':
  line('M 113 233 L 136 249 L 224 80 L 221 55 L 204 65 Z M 102 229 L 149 252 L 143 263 L 96 240 Z M 112 242 L 109 254 L 84 297 L 97 305 L 122 262 L 127 252',5)
 elif prop=='lantern':
  line('M -138 293 Q -119 272 -102 296 M -148 300 L -91 300 L -87 356 L -99 374 L -142 374 L -153 356 Z M -152 321 L -89 321 M -152 352 L -89 352 M -128 348 L -118 328 L -108 348 Z',5)
 elif prop=='staff':
  line('M 131 128 L 145 128 L 151 440 L 138 440 Z M 133 132 L 106 90 L 138 42 L 169 90 L 144 132 Z M 138 62 L 155 90 L 138 112 L 121 90 Z',5)
 elif prop=='book':
  line('M -48 256 Q -11 244 12 262 Q 37 245 75 252 L 70 305 Q 36 300 12 318 Q -13 304 -51 311 Z M 12 262 L 12 317 M -38 276 Q -11 273 3 280 M 24 279 Q 47 267 65 273',5)
 elif prop=='scarf':
  line('M -59 165 Q 5 178 63 156 L 76 176 Q 160 167 223 122 Q 199 172 165 191 Q 197 193 225 180 Q 176 233 83 214 L 63 203 Q -2 224 -61 191 Z M 83 190 Q 139 195 184 174',5)
 elif prop=='radio':
  line('M 76 224 L 125 218 L 130 291 L 81 295 Z M 119 219 L 124 182 M 87 233 L 117 232 L 119 254 L 89 253 Z M 88 267 L 119 266 M 90 277 L 120 276',5)
 elif prop=='bow':
  line('M -131 317 Q -182 161 -93 69 Q -154 176 -117 302 Z M -93 69 L -131 317 M -177 187 L -71 176 L -89 164 M -71 176 L -84 189',5)
 elif prop=='spear':
  line('M 137 94 L 149 91 L 175 489 L 163 490 Z M 143 93 L 119 55 L 139 1 L 164 54 Z M 139 19 L 144 74',5)
 elif prop=='satchel':
  line('M -64 169 Q -6 202 86 283 L 73 291 Q 4 234 -75 185 Z M 73 276 L 135 277 L 130 344 L 65 344 Z M 71 295 Q 98 310 136 294 M 100 309 L 108 309 L 109 321 L 100 322 Z',5)
 elif prop=='flower':
  line('M -92 293 Q -156 222 -124 172 M -129 218 L -156 202 L -173 203 Q -167 224 -129 222 M -130 210 L -106 202 L -97 185 Q -120 184 -130 210',5)
  line(glint(-123,163,22),4)
def scenic_portrait(a,x,y,r,style,i):
 a.add(circ(x,y,r),3,0)
 if style=='ornament':
  a.add(circ(x,y,r+21),2,0)
  repeatflorets(a,[(x-r-34,y-12),(x+r+35,y+18),(x+18,y-r-43)],13)
 if style=='tech':
  a.add(f'M {x-r-30} {y+65} L {x-r-30} {y-100} L {x-r+15} {y-146} L {x+r-12} {y-146} L {x+r+28} {y-105} L {x+r+28} {y+79}',3,0)
 if style=='botanical':
  for side in (-1,1):
   ax=x+side*(r-18);a.add(f'M {ax} {y+190} Q {ax+side*64} {y+23} {ax+side*12} {y-137}',4,0)
   for k in range(5):
    u=ax+side*(15+round(17*math.sin(k)));v=y-90+k*47
    a.add(f'M {u} {v} Q {u+side*44} {v-38} {u+side*53} {v-14} Q {u+side*35} {v+11} {u} {v} Z',2)
 if style=='motion':
  for k in range(6):
   y1=y-118+k*34; x1=x-r-61+k*8
   a.add([(x1,y1),(x1+89,y1-39)],2)
  repeatflorets(a,[(x+r+29,y-79),(x+r+70,y+40)],12)
 if style=='ritual':
  a.add(polygon((x,y-r-25),(x+r+31,y),(x,y+r+40),(x-r-31,y)),3,0)
  repeatflorets(a,[(x-r-15,y-r+60),(x+r+20,y-r+62)],12)
MID=[
 ('herbalist','Ученица алхимика','braid','work','calm','bust','flower','botanical'),
 ('night-dj','Ночной диджей','bob','tech','wink','bust','radio','tech'),
 ('dojo-captain','Капитан додзё','sweep','kimono','stern','bust','sword','ritual'),
 ('sky-mail','Небесная курьерка','cap','ranger','smile','stand','satchel','motion'),
 ('winter-vagabond','Странник в шарфе','long','coat','quiet','stand','scarf','ornament'),
 ('academy-fencer','Фехтовальщик академии','spike','uniform','stern','guard','sword','motion'),
 ('shrine-apprentice','Хранительница храма','tails','kimono','calm','stand','lantern','ritual'),
 ('rune-scout','Разведчик с руной','hood','ranger','calm','stand','bow','ritual'),
 ('beast-tamer','Укротительница духов','ears','sailor','wink','bust','flower','botanical'),
 ('book-witch','Ведьма с книгой','long','cloak','quiet','sit','book','ornament'),
 ('scrap-tech','Механик с рацией','cap','work','wink','bust','radio','tech'),
 ('flower-guardian','Страж цветочного сада','monk','armor','quiet','bust','flower','botanical'),
 ('twin-tails','Бунтарка в кожанке','tails','leather','smile','bust','scarf','motion'),
 ('mirror-mage','Маг зеркал','bob','cloak','awake','bust','staff','ritual'),
 ('tide-cadet','Кадет морской школы','sweep','sailor','smile','bust','satchel','ornament'),
 ('snow-archeologist','Искательница руин','braid','ranger','awake','guard','lantern','botanical'),
 ('prince-steel','Принц в доспехах','long','armor','stern','bust','spear','ornament'),
 ('street-racer','Гонщик мегаполиса','spike','leather','wink','leap','scarf','tech'),
 ('forest-archer','Лучница опушки','ears','ranger','quiet','guard','bow','botanical'),
 ('cloud-dancer','Танцовщица облаков','tails','kimono','smile','leap','flower','motion'),
 ('observatory-boy','Ученик астронома','monk','uniform','awake','bust','book','ritual'),
 ('station-guard','Дежурный у станции','cap','coat','stern','stand','radio','tech'),
 ('lost-twin','Девочка у карты звёзд','bob','uniform','quiet','bust','book','ornament'),
 ('knight-stargaze','Силуэт рыцаря со спины','hood','armor','calm','back','spear','ritual'),
 ('vault-tinkerer','Ремесленник из убежища','spike','work','smile','sit','radio','tech'),
 ('ash-priestess','Жрица пепла','braid','cloak','stern','stand','staff','ritual'),
 ('library-fox','Лис из библиотеки','ears','coat','calm','sit','book','botanical'),
 ('young-rescuer','Спасатель с фонарём','sweep','tech','awake','guard','lantern','tech'),
 ('frost-runner','Бегунья по первому снегу','long','ranger','smile','leap','scarf','motion'),
]
def rect(x,y,w,h):return polygon((x,y),(x+w,y),(x+w,y+h),(x,y+h))
def curve(a,d,w=3,stage=0): a.add(d,w,stage)
def windows(a,x,y,w,h,nx,ny,gap=10):
 dx=(w-2*gap)/nx;dy=(h-2*gap)/ny
 for i in range(nx):
  for j in range(ny):a.add(rect(x+gap+i*dx,y+gap+j*dy,dx*.45,dy*.36),2,2)
def torii(a,x,y,s):
 d='M -128 -77 Q 0 -43 128 -77 L 120 -49 L 68 -43 L 66 -21 L 101 -21 L 101 0 L 63 0 L 49 124 L 25 124 L 39 0 L -39 0 L -25 124 L -49 124 L -63 0 L -101 0 L -101 -21 L -65 -21 L -68 -43 L -120 -49 Z'
 a.layer(transform_one(d,x,y,s),w=4,stage=0)
 a.many(place('M -65 -21 L 65 -21 M -70 -42 L 70 -42 M -17 -42 L -17 -21 L 17 -21 L 17 -42 Z M -57 101 L -30 101 M 29 101 L 54 101',x,y,s),2.7,2)
def tower(a,x,y,w,h,count=3):
 a.layer(polygon((x,y),(x+w*.15,y-24),(x+w*.76,y-30),(x+w,y),(x+w,y+h),(x,y+h)),w=3.5,stage=0)
 windows(a,x,y,w,h,count,4)
def pine(a,x,y,s,split=False):
 d='M 0 -142 L 56 -63 L 30 -64 L 77 9 L 39 7 L 95 85 L 13 83 L 12 111 L -12 111 L -12 83 L -95 85 L -40 8 L -77 8 L -29 -63 L -56 -64 Z'
 a.layer(transform_one(d,x,y,s),w=max(2.5,4*s),stage=0)
 if split:a.many(place('M 0 -93 L -35 -48 M 16 -45 L 47 -10 M -4 -18 L -53 42 M 17 26 L 63 74',x,y,s),2.5,2)
def complex_world(a,kind,seed):
 rng=random.Random(seed)
 h=373+seed%5*7
 spread=seed%2
 if kind in ('neon','rooftop','city','factory'):
  a.add(circ(737-153*spread,176,98),3,0)
  for i in range(10):
   y=89+i*22;x=567+30*(i%3)
   a.add([(x,y),(947-i*7,y)],2,2)
  for i,(x,w) in enumerate([(12,110),(128,102),(237,131),(377,112),(497,113),(619,98),(727,132),(868,143)]):
   yy=rng.randrange(177,333,12);tower(a,x,yy,w,h-yy,i%3+2)
   if i%2:a.add([(x+w*.72,yy-22),(x+w*.72,yy-61)],2,2)
  a.add(rect(14,h,995,34),4,0)
  if kind=='factory':
   for i,x in enumerate((106,496,828)):
    a.add(f'M {x} {h} L {x} 149 L {x+37} 149 L {x+37} {h} Z',5,0)
    a.add([(x-8,161),(x+50,161)],6,2)
   curve(a,'M 15 539 L 304 472 L 811 510 L 1014 552 M 24 572 L 301 507 L 810 544 L 1006 590',4)
  else:
   curve(a,'M 14 497 L 254 457 L 819 457 L 1012 492 M 14 551 L 272 484 L 780 484 L 1010 554',5)
   for i in range(10):
    xx=50+i*98;a.add([(xx,500),(round(511+(xx-511)*.49),461)],2,2)
  if kind in ('rooftop','city'):
   for x in (126,831):
    a.add(rect(x,424,65,112),5,0);a.add(f'M {x+8} 429 L {x+56} 429 M {x+7} 454 L {x+55} 454 M {x+7} 478 L {x+55} 478',3,2)
 elif kind in ('rail','metro','observatory','library','closedgate'):
  vx=520-140*spread
  # Interior perspective leaves breathing room around the faces.
  curve(a,f'M 12 73 L {vx-88} 246 L {vx+88} 246 L 1012 73 M 12 610 L {vx-88} 422 L {vx+88} 422 L 1012 610 M {vx-88} 246 L {vx-88} 422 M {vx+88} 246 L {vx+88} 422',4.5)
  for x in (29,170,306,712,848,995):
   z=round(vx+(x-vx)*.23);a.add([(x,605),(z,429)],3,0)
  for y in (468,509,565,627):
   q=(y-422)/208; x1=round(vx-92-(vx-92)*q);x2=round(vx+93+(1012-vx-93)*q)
   a.add([(x1,y),(x2,y)],2,2)
  if kind in ('rail','metro'):
   for x in [57,210,743,885]:
    a.add(rect(x,242,102,96),4,0);a.add(rect(x+10,253,82,69),3,2)
    a.add([(x+20,314),(x+77,262)],2,2)
   curve(a,f'M 55 634 L {vx-32} 419 M 969 634 L {vx+32} 419',5)
   for x in (244,650):
    a.add(rect(x,106,108,27),3,2)
  if kind=='observatory':
   a.layer(circ(vx,246,128),w=4,stage=0);a.add(circ(vx,246,110),3,2);a.add(oval(vx,250,101,36),2,2)
   repeatflorets(a,[(vx-63,218),(vx+50,286),(vx+34,189)],15)
   curve(a,'M 65 487 L 150 489 L 156 544 L 42 544 Z M 125 481 L 189 331 L 220 348 L 162 481 Z M 187 329 L 221 349 L 244 305 L 208 282 Z',5)
  if kind=='library':
   for x in (45,776):
    a.add(rect(x,178,204,270),4,0)
    for yy in (259,337,419):a.add([(x,yy),(x+204,yy)],4,2)
    for j in range(9):a.add(rect(x+14+j*19,190+(j%3)*8,13,63-(j%3)*8),2,2)
    for j in range(7):a.add(rect(x+12+j*23,348+j%2*13,18,65-j%2*13),2,2)
  if kind=='closedgate':
   a.add(rect(vx-73,235,146,197),5,0);a.add([(vx,236),(vx,429)],4,2);a.add(circ(vx+20,328,8),3,2)
   for x in (77,860):
    a.add(polygon((x,155),(x+45,165),(x+34,231),(x-2,225)),4,2)
 elif kind in ('waves','harbor','bridge','lake','canal'):
  a.add(circ(196+spread*506,160,91),3,0)
  curve(a,'M 11 348 C 130 327 216 370 329 342 C 434 315 521 362 629 341 C 758 318 880 366 1014 341',4.5)
  for k in range(11):
   y=369+k*16;x=rng.randint(22,155);z=rng.randint(578,849)
   a.add(f'M {x} {y} Q {x+82} {y-23} {x+148} {y} M {z} {y+4} Q {z+74} {y-9} {z+136} {y+4}',2,2)
  if kind in ('waves','harbor'):
   curve(a,'M 10 384 C 37 215 204 186 303 284 C 229 242 120 261 153 353 C 191 398 265 352 341 378 M 11 403 C 125 345 206 422 296 399',5)
   repeatflorets(a,[(221,239),(282,268),(321,284),(111,199)],11)
   if kind=='harbor':
    a.layer(polygon((757,342),(783,181),(799,163),(821,183),(858,342)),w=5,stage=0)
    curve(a,'M 738 180 L 826 180 L 798 150 L 769 150 Z M 762 298 L 837 284 M 767 272 L 829 257 M 777 227 L 817 218',4,2)
  if kind=='canal':
   for x,y,w in [(28,236,107),(146,215,95),(747,249,102),(851,201,156)]:
    tower(a,x,y,w,368-y,3)
   curve(a,'M 12 394 L 280 354 L 740 354 L 1012 396 M 12 514 L 209 480 L 833 480 L 1011 513',5)
  if kind in ('bridge','canal'):
   a.layer(polygon((23,484),(184,417),(739,383),(998,429),(997,459),(753,420),(192,455),(24,516)),w=5,stage=0)
   for i in range(9):
    x=62+i*106;y=round(465-i*7+max(0,i-6)*17);a.add([(x,y),(x,y-54)],3,2)
   curve(a,'M 23 430 L 193 367 L 750 336 L 998 377',4,2)
  if kind=='lake':
   for x,y,s in ((72,311,.63),(132,328,.54),(847,329,.46),(941,313,.68)):
    pine(a,x,y,s,True)
   curve(a,'M 23 552 C 235 456 346 561 521 515 C 628 474 829 564 1007 517 M 88 591 L 166 579 L 236 590 M 730 603 L 812 590 L 896 598',5)
 elif kind in ('torii','snow','forest','sakura','shrine','marsh'):
  a.add(circ(342+317*spread,201,95),3,0)
  curve(a,'M 12 354 L 110 292 L 181 326 L 320 210 L 459 318 L 574 243 L 701 332 L 863 226 L 1013 354',4)
  curve(a,'M 12 401 Q 152 348 305 397 Q 476 335 648 391 Q 804 351 1013 397',3.6)
  if kind in ('torii','shrine'):
   torii(a,565+spread*143,295,1.45)
   for x in (95,250,808,929):
    torii(a,x,351,.52)
   for i in range(5):a.add([(325-i*31,448+i*26),(675+i*32,448+i*26)],3,2)
  elif kind in ('sakura','marsh'):
   for x,sgn in ((15,1),(1007,-1)):
    curve(a,f'M {x} 573 Q {x+sgn*64} 383 {x+sgn*47} 231 Q {x+sgn*30} 133 {x+sgn*189} 67',8)
    for k in range(6):
     y=132+54*k;p=x+sgn*(55+k*11);q=x+sgn*(197+k*2)
     curve(a,f'M {p} {y+55} Q {q} {y-13} {q+sgn*49} {y+7}',3)
     if kind=='sakura':repeatflorets(a,[(q,y-1),(q+sgn*31,y+10)],10)
   if kind=='marsh':
    for k in range(7):
     x=rng.randint(21,974);y=410+k*24
     curve(a,f'M {x} {y} Q {x+43} {y-12} {x+68} {y}',3,2)
  else:
   for x,y,s in [(52,323,.85),(146,341,.61),(232,331,.75),(779,343,.73),(890,333,.88),(982,319,.9)]:pine(a,x,y,s,True)
   if kind=='snow':repeatflorets(a,[(347,125),(398,172),(590,115),(723,117),(924,125),(96,163)],13)
  curve(a,'M 12 529 Q 180 476 353 514 Q 563 432 740 494 Q 874 474 1014 529 M 15 574 Q 219 518 368 556 Q 559 488 761 541 Q 881 525 1011 574',4)
 elif kind in ('castle','ruins','clock','market','desert','sky','rampart','moon','floating'):
  sunx=744-396*spread
  a.add(circ(sunx,167,117),3,0)
  curve(a,'M 12 373 L 139 288 L 195 314 L 281 249 L 400 344 L 502 299 L 611 344 L 695 266 L 810 315 L 909 263 L 1010 367',4)
  curve(a,'M 12 457 Q 158 396 312 432 Q 540 385 713 434 Q 883 397 1011 439 M 13 549 Q 174 469 327 504 Q 551 448 738 512 Q 876 467 1010 526',4)
  if kind in ('castle','rampart','ruins'):
   for i,(x,y) in enumerate([(66,240),(160,199),(262,257),(699,241),(790,201),(910,239)]):
    w=57+(i%2)*18
    a.layer(polygon((x,394),(x,y),(x+14,y),(x+14,y+16),(x+29,y+16),(x+29,y),(x+w,y),(x+w,394)),w=4,stage=0)
    a.add(f'M {x+15} {y+74} Q {x+27} {y+48} {x+39} {y+74} L {x+39} {y+104} L {x+15} {y+104} Z',2,2)
    for j in range(3):a.add([(x+4+j*4,372-j*22),(x+w-5,372-j*22)],2,2)
   if kind=='ruins':
    for x,y in [(47,435),(737,442),(924,444),(272,499)]:
     a.add(polygon((x,y),(x+36,y-14),(x+70,y),(x+52,y+27),(x+9,y+29)),3,2)
  elif kind=='clock':
   cx=675-330*spread
   a.layer(circ(cx,257,156),w=5,stage=0)
   a.add(circ(cx,257,125),3,2)
   for i in range(12):
    t=i*math.tau/12
    a.add([(cx+106*math.cos(t),257+106*math.sin(t)),(cx+124*math.cos(t),257+124*math.sin(t))],4,2)
   a.add([(cx+82,211),(cx,257),(cx-15,327)],5,2)
   a.add(circ(cx,257,16),3,2)
  elif kind=='market':
   for x in (28,753):
    a.layer(rect(x,286,215,132),w=4,stage=0)
    a.layer(polygon((x-10,286),(x+27,234),(x+187,234),(x+225,286)),w=5,stage=0)
    for j in range(1,6):a.add([(x-10+j*35,286),(x+27+j*26,234)],2,2)
    a.add(rect(x+17,328,182,32),3,2)
    for j in range(4):a.add(circ(x+46+j*36,319,11),2,2)
  elif kind in ('sky','floating','moon'):
   for x,y,s in ((60,250,.72),(830,291,.66),(220,164,.48),(705,127,.53)):
    island='M -57 -17 Q 11 -44 90 -17 L 66 8 L 41 13 L 10 71 L -18 44 L -39 21 Z'
    a.layer(transform_one(island,x+50,y,s),w=3,stage=0)
    a.many(place('M -53 -17 Q 10 5 88 -17 M -21 29 L 4 38 L 10 71 M 31 35 L 49 8',x+50,y,s),2,2)
   if kind=='moon':repeatflorets(a,[(120,101),(290,129),(660,119),(833,96),(976,133)],14)
  elif kind=='desert':
   curve(a,'M 65 404 L 191 206 L 309 404 Z M 158 404 L 191 206 M 719 411 L 831 245 L 958 411 Z M 841 411 L 831 245',4)
   for k in range(8):
    x=rng.randrange(36,894);y=418+k*23; a.add([(x,y),(x+85,y-15)],2,2)
 else:raise ValueError(kind)
 # Stroke rhythm and lower foreground make the authored silhouettes readable as coloring linework.
 for i in range(8):
  x=27+113*i;y=566+rng.randrange(-17,58)
  a.add(f'M {x} {y} Q {x+22} {y-9} {x+45} {y-7}',2,2)
def creature(a,x,y,s,kind='cat',flip=False):
 f=lambda d,w,st=2:a.many(place(d,x,y,s,flip),max(2,w*s),st)
 l=lambda d,w:a.layer(transform_one(d,x,y,s,flip),w=max(2.5,w*s),stage=1)
 if kind=='dragon':
  l('M -156 69 Q -161 31 -106 20 L -115 -65 L -60 -26 L -35 -92 L 2 -19 L 35 -9 L 65 17 L 53 60 Q 115 56 160 8 Q 158 76 103 104 L 59 124 L 19 119 L -7 148 L -56 147 L -55 115 L -100 127 L -123 106 Z',6)
  f('M -97 47 Q -68 26 -41 44 Q -68 57 -97 47 Z M -44 81 Q -15 75 -5 85 M 27 66 L 56 80 L 30 88 M 64 94 L 92 101 M -89 84 L -70 95',4.5)
 else:
  l('M -130 104 Q -147 87 -112 60 L -120 -37 L -68 -9 Q -37 -24 -2 -12 L 41 -52 L 49 24 Q 94 39 108 73 Q 156 94 147 137 Q 124 163 86 136 Q 95 122 109 129 Q 127 141 130 126 Q 128 111 101 111 Q 79 135 34 133 L 4 133 L -29 146 L -69 147 L -84 130 Q -118 126 -130 104 Z',6)
  f('M -98 -16 L -78 1 L -95 14 Z M 28 -21 L 13 1 L 33 11 Z M -86 38 Q -75 20 -64 38 M -27 37 Q -15 18 -4 37 M -55 54 L -39 54 L -47 64 Z M -76 66 L -110 59 M -16 65 L 17 55 M 30 79 Q 48 93 47 127',4.5)
# Advanced colorable storyboards: title, world, cast, each composition authored with a distinct camera and silhouettes.
# cast: x,y,scale,hair,outfit,expression,pose,flip,prop. Creature rows use nickname keys.
SCENES=[
('neon-courier','Курьер над неоновым городом','rooftop',[(437,127,.97,'cap','tech','awake','leap',False,'satchel')],'Собери перспективу крыш и крупный прыжок.'),
('last-train','Последний поезд в Снежную','rail',[(354,119,.84,'braid','coat','quiet','stand',False,'lantern'),(687,178,.68,'hood','cloak','quiet','back',False,None)],'Сведи рельсы к свету и отдели два силуэта.'),
('thousand-gates','Тропа тысячи ворот','torii',[(428,127,.91,'tails','kimono','smile','stand',False,'lantern'),(724,482,.43,'cat')],'Проведи взгляд в глубину цепочкой ворот.'),
('floating-library','Библиотека над облаками','floating',[(515,196,.89,'long','cloak','calm','sit',True,'book')],'Разведи камни в небе и фигуру, читающую на уступе.'),
('lighthouse-keeper','Смотритель маяка и большая волна','harbor',[(352,117,1.43,'sweep','ranger','stern','bust',True,'lantern')],'Оставь пену светлой, выдели плащ на фоне воды.'),
('ice-duel','Двое на ледяном мосту','bridge',[(323,142,.83,'spike','armor','stern','guard',False,'sword'),(711,155,.79,'braid','kimono','stern','guard',True,'spear')],'Сведи позы в один диагональный ритм моста.'),
('observatory-sky','Астроном в заброшенной обсерватории','observatory',[(679,116,1.51,'monk','uniform','awake','bust',False,'book')],'Покажи звёзды в куполе и силуэт у прибора.'),
('sand-guardians','Стражи песчаных руин','desert',[(381,105,.93,'long','armor','stern','stand',False,'spear'),(648,170,.82,'monk','ranger','quiet','guard',True,'bow')],'Различи дальние пирамиды и фигуры в песке.'),
('tea-in-market','Чайная у вечернего рынка','market',[(337,195,.84,'bob','work','wink','sit',False,None),(764,476,.39,'cat')],'Оставь полосы тента и спокойный силуэт в центре.'),
('first-snow','Под первым снегом','snow',[(385,119,.93,'long','coat','quiet','stand',False,'scarf'),(728,476,.44,'cat')],'Покажи ветер движением шарфа и пятнами снега.'),
('sakura-echo','Под сакурой перед прощанием','sakura',[(332,153,.87,'sweep','uniform','quiet','stand',False,None),(663,138,.90,'tails','sailor','calm','back',True,None)],'Оставь между героями паузу, а ветви используй как рамку.'),
('clock-keeper','Хранитель разбитых часов','clock',[(353,101,1.54,'hood','cloak','stern','bust',False,'staff')],'Пусть циферблат задаёт круг, а посох пересекает его.'),
('night-canal','Радиосигнал над каналом','canal',[(572,129,.89,'cap','tech','awake','guard',True,'radio')],'Повтори линии набережной в воде, сохраняя светлые пробелы.'),
('appeal-dragon','Дракон у затонувшего храма','lake',[(371,159,.83,'braid','kimono','calm','stand',False,'lantern'),(702,421,.77,'dragon')],'Покажи разные масштабы: лодочный берег, человек и дракон.'),
('stone-shadow','Лучница среди руин замка','ruins',[(564,116,.93,'ears','ranger','stern','guard',True,'bow')],'Собери кромки камней и направь взгляд по луку.'),
('moon-witch','Ведьма и дракон у молодой луны','moon',[(400,148,.89,'long','cloak','smile','stand',False,'staff'),(739,394,.72,'dragon')],'Пусть луна останется светлой, а два силуэта различимыми.'),
('flooded-metro','Сигнал в затопленном метро','metro',[(499,126,.95,'cap','work','stern','guard',False,'radio')],'Создай глубину станционными стойками и линиями пола.'),
('ash-ramparts','Поединок над крепостной стеной','rampart',[(360,122,.80,'spike','leather','stern','leap',False,'sword'),(735,200,.79,'braid','armor','stern','guard',True,'spear')],'Удержи силуэты на разных высотах и собери общий наклон.'),
('firefly-forest','Тропа светлячков','forest',[(533,146,.90,'ears','ranger','quiet','back',False,'lantern'),(312,518,.37,'cat',True)],'Оставь между деревьями тропу и мягкое пятно у фонаря.'),
('underground-press','Подземная мастерская','factory',[(429,151,.91,'cap','work','wink','sit',False,'radio'),(761,169,.77,'bob','tech','calm','stand',True,None)],'Различи металл по фактуре, а героев по позе.'),
('lost-archive','Запретный архив','library',[(506,126,1.31,'hood','coat','quiet','bust',False,'book'),(746,454,.38,'cat')],'Сведи полки в глубину, оставь перед героем свободный просвет.'),
('sky-isle-landing','Посадка на парящий остров','sky',[(534,104,.98,'tails','ranger','smile','leap',True,'scarf')],'Собери диагональ прыжка и разнеси острова по высоте.'),
('fox-and-priestess','Жрица и лис на болотах','marsh',[(455,118,.96,'braid','kimono','quiet','stand',False,'staff'),(691,462,.57,'cat',True)],'Подчеркни кривые ветвей, сохрани чистыми лицо и уши зверя.'),
('snowbound-sword','Меч у дверей: зимний дозор','snow',[(535,125,.86,'sweep','cloak','quiet','back',True,'sword')],'Сделай фигуру тёмной, крышу светлой, окно оставь тёплым.'),
('blue-castle','Утро у синего замка','castle',[(374,116,.91,'long','armor','calm','stand',False,'spear'),(728,446,.50,'dragon')],'Оставь утренний диск светлым на фоне башен.'),
('star-casting','Два мага у звёздных врат','closedgate',[(331,149,.90,'bob','tech','awake','guard',False,'staff'),(685,171,.82,'long','cloak','calm','stand',True,'book')],'Веди построение от дверного проёма к двум посохам и книге.'),
('terrace-sound','Песня на крыше мегаполиса','neon',[(502,92,1.53,'tails','leather','wink','bust',True,'radio')],'Сгруппируй вывески в фоне, оставь рисунок одежды читаемым.'),
('spirit-tide','Морской дух и ученица','waves',[(544,140,.95,'braid','sailor','awake','guard',False,'lantern'),(825,390,.54,'dragon')],'Наметь большую волну раньше деталей лица и одежды.'),
('dawn-shrine','Дозор на рассвете','shrine',[(370,123,.90,'monk','armor','stern','stand',False,'spear'),(685,172,.80,'sweep','kimono','calm','sit',True,'book')],'Разложи врата, свет и героев на три плана.'),
('midnight-city','Полуночный патруль','city',[(417,115,.90,'spike','tech','stern','leap',False,'radio'),(699,205,.74,'hood','ranger','quiet','guard',True,'bow')],'Соедини композицию контрастом высокого прыжка и низкой стойки.'),
]
def house(a,x,y,s):
 d='M -135 0 L 0 -91 L 151 0 L 122 0 L 122 98 L -110 98 L -110 0 Z'
 a.layer(transform_one(d,x,y,s),w=max(3,5*s),stage=0)
 a.many(place('M -135 0 L 151 0 M -21 98 L -21 17 L 29 17 L 29 98 Z M -91 24 L -47 24 L -47 58 L -91 58 Z M -69 24 L -69 58 M 57 23 L 97 23 L 97 58 L 57 58 Z M 77 23 L 77 58 M 83 -54 L 83 -86 L 110 -86 L 110 -30',x,y,s),max(2,3*s),2)
def scene_detail(a,key,kind,i):
 # Shape language and accents chosen for the specific story and lighting direction.
 if kind in ('neon','rooftop','city','factory'):
  for x,y,w in [(48,218,56),(262,203,68),(724,210,61),(918,226,65)]:
   a.add(polygon((x,y),(x+w,y-10),(x+w,y+28),(x,y+39)),3,2)
   a.add([(x+7,y+16),(x+w-5,y+7)],2,2)
   a.add([(x+w,y+5),(x+w+18,y+21),(x+w+18,y+42)],2,2)
  if key=='underground-press':
   a.layer(polygon((36,447),(182,428),(191,545),(34,577)),w=5,stage=0)
   a.add(oval(104,486,37,29),3,2);a.add(oval(104,486,25,19),2,2)
   a.add([(105,487),(124,473)],3,2)
   for j in range(4):a.add([(447+j*38,424),(468+j*40,450)],3,2)
  if key=='terrace-sound':
   a.add('M 52 401 L 84 365 L 102 371 L 75 419 L 55 420 Z M 66 393 L 91 378 M 889 435 L 912 449 L 933 416 L 950 424 L 924 460 Q 909 475 892 453 Z',4,2)
  if key=='midnight-city':
   a.add('M 34 606 L 227 559 L 275 471 M 910 618 L 804 575 L 763 458 M 74 538 L 187 506 M 835 506 L 995 552',3,2)
 if kind in ('rail','metro','observatory','library','closedgate'):
  for k in range(6):
   q=45+k*34
   x=19+k*13; L=184-k*18; r=1006-k*12
   a.add([(x,q),(x+L,q+63-k*4)],2,2);a.add([(r,q),(r-L,q+63-k*4)],2,2)
  if kind=='rail':
   a.add('M 46 425 L 114 408 L 179 446 L 157 460 L 43 459 Z M 42 466 L 154 466 L 153 481 L 42 485 Z M 944 408 L 882 419 L 838 452 L 860 463 L 976 453 Z',4,2)
   for k in range(6):
    x=71+k*156;a.add([(x,563),(x+43,552)],2,2)
  elif kind=='metro':
   for x,y in [(98,483),(755,450),(653,546),(846,536)]:
    a.add(f'M {x} {y} C {x+41} {y-16} {x+124} {y-14} {x+126} {y+5} C {x+103} {y+18} {x+20} {y+13} {x} {y} Z',2,2)
   a.add('M 794 164 L 925 164 L 925 198 L 794 198 Z M 814 180 L 845 180 M 862 177 L 899 177',3,2)
  elif kind=='observatory':
   for x,y,l in [(71,405,102),(825,424,108),(777,552,65)]:
    a.add(polygon((x,y),(x+l,y-17),(x+l+20,y+4),(x+l+16,y+55),(x,y+61)),3,2)
    a.add([(x+9,y+49),(x+l+5,y+36)],2,2)
  elif kind=='library':
   a.add('M 757 482 L 810 470 L 897 475 L 895 494 L 788 504 Z M 788 504 L 784 524 L 891 510 L 894 492',4,2)
   a.add('M 94 502 L 155 477 L 208 489 L 209 514 L 142 530 L 93 516 Z M 143 513 L 210 493 M 144 519 L 210 500',3,2)
  else:
   repeatflorets(a,[(149,252),(226,196),(848,266),(939,219),(721,125)],12)
   for x,y in [(153,486),(828,486),(671,553)]:
    a.add(oval(x,y,34,11),3,2);a.add(oval(x,y,20,6),2,2)
 if kind in ('waves','lake','bridge','canal','harbor'):
  for x,y in [(58,521),(235,504),(806,512),(929,558)]:
   for j in range(4):a.add([(x+j*9,y+j*6),(x+29+j*9,y-7+j*6)],2,2)
  if kind=='waves':
   a.add('M 45 326 C 51 266 118 226 179 227 M 46 356 C 68 315 115 289 146 293 M 170 339 Q 193 375 258 363',2.4,2)
  if kind=='lake':
   a.add('M 688 501 Q 767 448 929 466 Q 908 485 792 517 Z M 718 494 Q 818 479 906 476 M 861 466 L 839 419 L 831 423 L 849 468',4,2)
  if kind=='bridge':
   for x,y in [(110,416),(221,386),(801,353),(913,375)]:
    a.add(rect(x,y-19,13,121),3,2)
    a.add(polygon((x-5,y-21),(x+6,y-34),(x+18,y-21)),3,2)
   a.add('M 18 261 Q 124 220 283 259 M 765 244 Q 846 223 1009 272',2,2)
  if kind=='harbor':
   for j in range(7):
    x=823+j*18;y=411+j*17
    a.add([(x,y),(x+34,y-12)],2,2)
 if kind in ('snow','castle','ruins','desert','rampart','torii','shrine','marsh','sakura','forest','sky','floating','moon','clock','market'):
  # Ink hatching anchored to terrain contours; density drops toward the horizon.
  for k,(x,y) in enumerate([(115,459),(237,477),(830,461),(921,501),(83,570),(902,570)]):
   length=16+(k%3)*15
   for j in range(3+(k%2)):
    a.add([(x+j*8,y+j*6),(x+length+j*8,y-11+j*6)],2,2)
  if kind=='desert':
   a.add('M 27 578 Q 122 535 251 555 Q 337 563 385 532 M 666 521 Q 805 494 976 564 M 70 396 L 158 396 M 755 406 L 844 406',3,2)
  if kind in ('sky','floating','moon'):
   for x,y in [(31,357),(128,424),(703,390),(853,409)]:
    a.add(f'M {x} {y} Q {x+47} {y-19} {x+79} {y-6} Q {x+117} {y-17} {x+156} {y-5}',2,2)
   if kind=='floating':
    a.add('M 697 300 L 697 203 L 739 180 L 785 203 L 785 299 Z M 714 234 L 739 216 L 765 235 L 765 267 L 714 267 Z M 670 300 L 813 300 L 801 324 L 687 326 Z',4,0)
  if kind in ('sakura','forest','marsh','shrine'):
   for x,y in [(41,542),(222,496),(810,502),(963,573)]:
    a.add(f'M {x} {y} Q {x+12} {y-42} {x+38} {y-45} Q {x+29} {y-18} {x} {y} M {x} {y} Q {x+1} {y-34} {x-16} {y-33} Q {x-23} {y-14} {x} {y}',3,2)
  if kind=='market':
   for x in (111,344,694,912):
    a.add(rect(x,127,21,31),2.5,2)
    a.add([(x+11,127),(x+11,94)],2.5,2)
   a.add('M 22 107 Q 480 183 1000 91',3,2)
  if kind=='clock':
   for x,y in [(115,408),(777,400),(920,440)]:
    a.add(oval(x,y,27,13),3,2)
    a.add(oval(x,y,16,7),2,2)
def foreground(a,kind,i):
 if kind not in ('rail','metro','library','observatory','factory','closedgate'):
  rng=random.Random(582+i)
  for k in range(8):
   x=19+k*131+rng.randrange(-7,8);y=rng.randrange(590,642)
   if kind in ('waves','lake','bridge','canal','harbor'):
    a.add(f'M {x} {y} Q {x+22} {y-7} {x+57} {y-3}',2.5,2)
   else:
    a.add(f'M {x} {y} Q {x+2} {y-15} {x+26} {y-21} M {x+7} {y} Q {x+16} {y-10} {x+29} {y-8}',2.2,2)
def write(level,entries):
 (OUT/(level+'.json')).write_text(json.dumps(entries,ensure_ascii=False,separators=(',',':'))+'\n')
def base_entry(key,title,category,lessons,a,level):
 strokes=a.render()
 assert len(strokes)>=2 and len(strokes)<=(300 if level=='scene' else 130),(key,len(strokes))
 assert sum(len(p)//2 for w,s,p in strokes)<9900,(key,sum(len(p)//2 for w,s,p in strokes))
 return dict(id=key,name=title,cat=category,lesson=lessons,paths=strokes)
def main():
 OUT.mkdir(parents=True,exist_ok=True)
 basic=[];mid=[];pro=[]
 for i,(key,name,cat,outer,details,focus) in enumerate(BASIC):
  a=Art();shift=510+(i%3-1)*21;s=1.44+(i%4)*.045
  a.many(place(outer,shift,318,s),7,1)
  a.many(place(details,shift,318,s),5,2)
  if i%4==0:repeatflorets(a,[(215,168),(820,494)],20)
  if i%4==1:a.add(oval(520,568,192,15),3,0)
  if i%4==2:repeatflorets(a,[(201,488),(808,173),(837,236)],13)
  if i%4==3:a.add([(256,546),(774,546)],3,0)
  basic.append(base_entry(key,name,cat,[focus,'Добавь внутренние линии. Не обводи штрихи дважды.','Выбери два основных цвета и один для акцентов.'],a,'easy'))
 for i,(key,name,hair,outfit,expr,pose,prop,style) in enumerate(MID):
  a=Art();s=1.33 if pose=='bust' else .94
  x=(586 if pose=='sit' and i%2 else 513)+(i%3-1)*36;y=117 if pose=='bust' else 102+(i%3)*8
  scenic_portrait(a,514,313,232,style,i)
  char(a,x,y,s,hair,outfit,expr,pose,i%2==1,prop)
  if style=='botanical':repeatflorets(a,[(305,528),(721,542)],14)
  mid.append(base_entry(key,name,'Персонажи',['Наметь поворот головы и большой силуэт.','Проверь глаза, плечи, складки одежды и аксессуар.','Выбери цветовой акцент на лице или на главной детали.'],a,'mid'))
 for i,(key,name,kind,cast,focus) in enumerate(SCENES):
  a=Art();complex_world(a,kind,i*7+41)
  if key=='snowbound-sword':house(a,745,325,1.12)
  if key=='last-train':curve(a,'M 12 553 L 172 583 L 173 619 L 11 595 Z M 848 583 L 1013 553 L 1012 594 L 847 619 Z',5,0)
 
  scene_detail(a,key,kind,i)
  for n,c in enumerate(cast):
   if len(c)<=5:creature(a,*c)
   else:char(a,*c,scene=True,variant=i+n)
  foreground(a,kind,i)
  pro.append(base_entry(key,name,'Миры',[focus,'Обведи главных героев и крупные предметы. Контраст важнее количества линий.','Уточни свет и дальний план. В ближнем плане линии можно сделать темнее.'],a,'scene'))
 assert [len(x) for x in (basic,mid,pro)]==[28,29,30],list(map(len,(basic,mid,pro)))
 assert len({d['id'] for d in basic+mid+pro})==87
 write('easy',basic);write('mid',mid)
 for i in range(3):write(f'scene-{i+1}',pro[i*10:(i+1)*10])
 print([(len(v),max(len(d['paths']) for d in v),max(sum(len(p)//2 for w,s,p in d['paths']) for d in v))for v in [basic,mid,pro]])
if __name__=='__main__':main()
