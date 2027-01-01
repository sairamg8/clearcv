import json,glob,os,re,subprocess,unicodedata,sys,collections,io
from concurrent.futures import ProcessPoolExecutor
# How much of each file independent readers get, each field in its own job or section: see docs/ats/reader-scores.md.
# Needs poppler's pdftotext and pip's pdfminer.six, pypdf, pdfplumber, python-docx. Usage: python3 score.py <folder>
D=sys.argv[1].rstrip('/')+'/';T=json.load(open(D+'truth.json'))
def n(s): return re.sub(r'\s+',' ',unicodedata.normalize('NFKC',s).replace('\u00ad','')).strip().lower()
def texts(f):
    if f.endswith('.docx'):
        import docx
        from docx.table import Table
        d=docx.Document(f);o=[]
        for b in d.iter_inner_content():
            if isinstance(b,Table):
                for r in b.rows: o.append('\n'.join(c.text for c in r.cells))
            else: o.append(b.text)
        return {'python-docx':'\n'.join(o)}
    o={}
    for k,a in (('poppler',[]),('poppler-layout',['-layout']),('poppler-raw',['-raw'])): o[k]=subprocess.run(['pdftotext',*a,f,'-'],capture_output=True,text=True).stdout
    from pdfminer.high_level import extract_text
    import pypdf,pdfplumber
    o['pdfminer']=extract_text(f)
    o['pypdf']='\n'.join(p.extract_text() for p in pypdf.PdfReader(f).pages)
    with pdfplumber.open(f) as p:o['pdfplumber']='\n'.join(x.extract_text() or '' for x in p.pages)
    return o
HEAD={'experience':r'(work|professional) experience','skills':r'(technical )?skills','education':'education','certifications':r'certifications?'}
def score(t,d):
    lines=[n(l) for l in t.splitlines()];x=n(t);miss=[];tot=0
    def ck(ok,l):
        nonlocal tot
        tot+=1
        if not ok: miss.append(l)
    for k in ('name','title','email','phone','location','linkedin'): ck(n(d['p'][k]) in x or (k=='phone' and re.sub(r'\D','',d['p'][k]) in re.sub(r'[ ().-]','',x)),'contact '+k)
    # whole text without line joins; headings: a line of its own
    pos={}
    off=0;starts=[]
    for l in lines:
        if l: starts.append((off,l));off+=len(l)+1
    X=' '.join(l for l in lines if l)
    for k,r in HEAD.items():
        c=[o for o,l in starts if re.fullmatch(r,l)];ck(bool(c),'heading '+k)
        if c: pos[k]=c[0]
    def seg(k):
        if k not in pos: return None
        nx=[v for v in pos.values() if v>pos[k]];return X[pos[k]:min(nx) if nx else len(X)]
    s=seg('experience')
    J=d['jobs']
    # each job's own span: from its first of (company,title) in order to the next job's
    at=0;anch=[]
    if s:
        for co,ro,*_ in J:
            i=[a for a in (s.find(n(ro),at),s.find(n(co),at)) if a>=0]
            if not i: anch.append(None);continue
            anch.append(min(i));at=max(a+len(q) for a,q in zip((s.find(n(ro),at),s.find(n(co),at)),(n(ro),n(co))) if a>=0)
    for j,(co,ro,lo,st,en,bl) in enumerate(J):
        sp=''
        if s and anch[j] is not None:
            nx=[a for a in anch[j+1:] if a is not None];sp=s[max(0,anch[j]-30):nx[0] if nx else len(s)]
            # a date can lead its job's line; text within 30 characters before
        lab=f'job{j+1} '
        ck(n(co) in sp,lab+'company');ck(n(ro) in sp,lab+'title');ck(n(lo) in sp,lab+'location')
        ck(n(st) in sp and n(en or 'present') in sp,lab+'dates')
        for b,q in enumerate(bl): ck(n(q) in sp or n(q).replace('- ','-') in sp,lab+f'bullet{b+1}')
    s=seg('education')or''
    for i,e in enumerate(d['edu']):
        for v,k in zip(e,('school','degree','field','place','start','end')): ck(n(v) in s,f'edu{i+1} {k}')
    s=seg('skills')or''
    for c,k in d['skills']:
        ck(n(c) in s,'skill category')
        for q in k.split(', '): ck(n(q) in s,'skill '+q)
    s=seg('certifications')or''
    for c in d['cert']:
        for v,k in zip(c,('name','issuer','date')): ck(n(v) in s,'cert '+k)
    return 100*(tot-len(miss))/tot,miss
def one(f):
    b=os.path.basename(f);look,k=b.rsplit('.',1)[0].split('__');return look,k,b.rsplit('.')[-1],{e:score(t,T[k]) for e,t in texts(f).items()}
if __name__=='__main__':
    fs=sorted(glob.glob(D+'*.pdf')+glob.glob(D+'*.docx'));R=collections.defaultdict(list)
    with ProcessPoolExecutor(3) as ex:
        for look,k,t,r in ex.map(one,fs,chunksize=4):
            for e,(s,m) in r.items():R[look].append((s,k,t,e,m))
    json.dump(R,open(D+'result.json','w'))
    for look,v in sorted(R.items(),key=lambda a:sum(x[0] for x in a[1])/len(a[1])):
        w=min(v);c=collections.Counter(re.sub(r'\d','',m) for x in v for m in x[4])
        P=[x[0] for x in v if x[2]=='pdf'];Dd=[x[0] for x in v if x[2]=='docx']
        print(f"{look:18} pdf {sum(P)/len(P):5.1f} word {sum(Dd)/len(Dd):5.1f} worst {w[0]:5.1f} {w[1]}/{w[2]}/{w[3]}  {c.most_common(6)}")

    for (a,b,c) in [tuple(q.split(',')) for q in sys.argv[2:]]:
        for v in R[a]:
            if v[1]==b and v[3]==c: print(a,b,c,v[0],v[4]); print(texts(D+f'{a}__{b}.'+v[2])[c][:2600])
