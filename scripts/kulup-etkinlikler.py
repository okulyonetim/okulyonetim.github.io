#!/usr/bin/env python3
"""Kulüplerin yıllık planlarından (assets/kulup/{id}/yillik-plan*.docx) etkinlik önerilerini çıkarır → data/kulup/etkinlikler.json
{ kulupId: [[ay, etkinlik adı, alt hedef kodu], …] }  Etkinlik dilekçesi ve oluru sayfası bu listeden seçtirir. Gerekli: python-docx."""
import docx,glob,json,re,os
AY=['EYLÜL','EKİM','KASIM','ARALIK','OCAK','ŞUBAT','MART','NİSAN','MAYIS','HAZİRAN']
ATLA=re.compile(r'toplantı|raporu|modülü|modüle|seçim|çalışma planı|tüzü[kğ]|ara tatil|yarıyıl tatil|e-okul|görev (dağılım|ekip)|üye kayd|çalışmaların(ın)? (planlan|değerlendir)|yönetim kurulu|önerilerin|yerleştirilmesi|bir plana bağlan|faaliyetlerinin belirlenmesi|çalışmalarının belirlenmesi',re.I)
buyuk=lambda s:s.replace('i','İ').replace('ı','I').upper()
def temiz(s):
    s=re.sub(r'\s+',' ',s).strip(' •-–·\t')
    s=re.sub(r'\s*\((?=[^()]*(Haftası|Günü|Ayı|Bayramı))[^()]*(\([^()]*\))?[^()]*\)\s*$','',s)
    return re.sub(r' (yapılacak|yapılır|düzenlenecek|gerçekleştirilecek)$','',s.rstrip('. ').strip())
def kodlar(s):return list(dict.fromkeys(re.findall(r'\b(?:KD|DÇT|SP|B|S)\.\d',s)))
c={}
for d in sorted(glob.glob('assets/kulup/*/')):
    k=os.path.basename(d.rstrip('/'));l=[]
    if not os.path.exists(d+'yillik-plan.docx'):continue
    t=[[[x.text for x in r.cells] for r in t.rows] for t in docx.Document(d+'yillik-plan.docx').tables]
    ayri=next((x for x in t if x[0][:3]==['Ay','Etkinlik','Tema / Alt Hedef']),None)
    haftalik=next((x for x in t if x[0][:2]==['Ay','Hafta']),None)
    if ayri:
        for r in ayri[1:]:l.append([buyuk(r[0]),temiz(r[1]),(kodlar(r[2]) or [''])[0]])
    elif haftalik:
        for r in haftalik[1:]:
            ad=temiz(re.split(r'[:;]|, (?=\w+ (?:öğrenc|kulüp))',r[4])[0])
            if len(ad)<=95:l.append([buyuk(r[0]),ad,(kodlar(r[2]) or [''])[0]])
    else:
        p=next(x for x in t if x[0][0]=='TAKVİM');b=[buyuk(x) for x in p[0]]
        for r in p[1:]:
            aylar=[a for a in AY if a in buyuk(r[0])];ay=aylar[0] if aylar else '';kod=kodlar(r[2])
            for s in r[3].split('\n'):
                if buyuk(s.strip(' :•')) in AY:ay=buyuk(s.strip(' :•'));continue
                for ad in re.split(r'(?<=[a-zçğıöşü])\. (?=[A-ZÇĞİÖŞÜ“"])',s):
                    ad=temiz(ad)
                    if 8<=len(ad)<=95:l.append(['–'.join(aylar) if len(aylar)>1 and ay==aylar[0] else ay,ad,kod[0] if len(kod)==1 else ''])
    c[k]=[x for i,x in enumerate(l) if x[0] and not ATLA.search(x[1]) and x[1] not in [y[1] for y in l[:i]]]
json.dump(c,open('data/kulup/etkinlikler.json','w'),ensure_ascii=False,separators=(',',':'))
for k,v in c.items():print(k,len(v),v[4:7])
