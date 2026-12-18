#!/usr/bin/env python3
"""Verify the retained KU9 evidence, bind exact ML6 projections, optionally launch the original KU9."""
from __future__ import annotations
import argparse,hashlib,json,os,re,subprocess,sys,zipfile
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
REPORT_SHA='b6cd4764955c775329cf4573cc1d0ed142a0d831680318cd8df35e1b91b711c6'
HEX=re.compile(r'^(?:sha256:)?([a-fA-F0-9]{64})$')
def require(ok,msg):
    if not ok:raise RuntimeError(msg)
def digest(x):
    m=HEX.fullmatch(x) if isinstance(x,str) else None
    return m.group(1).lower() if m else None
def sha(p):
    h=hashlib.sha256()
    with p.open('rb') as f:
        while b:=f.read(1024*1024):h.update(b)
    return h.hexdigest()
def safe(p):
    p=Path(p).absolute()
    for a in (p,*p.parents):
        require(not a.is_symlink() and not (a.exists() and getattr(a.lstat(),'st_file_attributes',0)&0x400),'Linked path refused: '+str(a))
    return p.resolve()
def report_document(p,expected):
    expected=digest(expected);require(expected,'Invalid report digest')
    with zipfile.ZipFile(safe(p)) as z:
        matches=[]
        for i in z.infolist():
            if i.filename.lower().endswith('.json') and i.file_size<=64*1024**2:
                b=z.read(i)
                if hashlib.sha256(b).hexdigest()==expected:matches.append(json.loads(b))
    require(len(matches)==1 and isinstance(matches[0],dict),'Exact KU9 final JSON receipt not found')
    return matches[0]
def validate_final_report(doc):
    require(doc.get('format')=='koa.ku9-report/1' and doc.get('status')=='PRIVATE_KNOWLEDGE_FINAL_QUALIFICATION_READY' and doc.get('all_actions_qualified') is True,'Final KU9 qualification receipt required')
    require(doc.get('priority_languages')==['fr','en','es','it','fi','de'] and doc.get('scope_counts',{}).get('light')=={'document_only':50,'document_scope':127,'notions':77},'Qualified ML6 scope differs')
    require(doc.get('publication_authorized') is False and doc.get('canonical_mutation') is False,'Private-only receipt required')
    for k in ('before','after'):
        a=doc.get(k,{})
        require(a.get('status')=='NO_CHANGE' and a.get('counts')=={'changed':0,'missing':0,'unsafe_or_unreadable':0,'verified':2060} and a.get('unexpected_or_sidecars')==0,'KU9 reference audit mismatch: '+k)
    require(doc.get('sealed_databases')==6 and doc.get('launcher_verification')=='EXACT_BYTES_KU8F_RUNTIME_ORDER','Unexpected sealed qualification')
    require(isinstance(doc.get('launcher'),str) and digest(doc.get('launcher_sha256')) and isinstance(doc.get('industrial'),dict) and isinstance(doc['industrial'].get('path'),str) and digest(doc['industrial'].get('sha256')),'Exact industrial and launcher pins missing')
    return doc

def nodes(obj):
    yield obj
    if isinstance(obj,dict):
        for v in obj.values():yield from nodes(v)
    elif isinstance(obj,list):
        for v in obj:yield from nodes(v)
def abs_path(value):
    if not isinstance(value,str) or len(value)>1000:return None
    try:
        p=Path(value)
        return safe(p) if p.is_absolute() else None
    except (OSError,ValueError,RuntimeError):return None
def pins_from(obj):
    """Only path+digest pairs explicitly declared by the already verified evidence."""
    for d in nodes(obj):
        if not isinstance(d,dict):continue
        # Generic file descriptor, and exact named pairs e.g. launcher/launcher_sha256.
        for k,v in d.items():
            p=abs_path(v)
            if p:
                candidates=[d.get(k+'_sha256'),d.get(k+'_sha'),d.get(k+'_digest')]
                if k.lower() in ('path','file','file_path','absolute_path'):
                    candidates.extend(d.get(x) for x in ('sha256','sha','digest','file_sha256','hash'))
                for item in candidates:
                    if h:=digest(item):yield p,h
            if h:=digest(v):
                p=abs_path(k)
                if p:yield p,h
def resolve_evidence(report):
    pins={};documents=[report];seen=set();launchers=set();configs={}
    industrial=report.get('industrial')
    if industrial is not None:
        require(isinstance(industrial,dict),'Invalid industrial descriptor')
        ip=abs_path(industrial.get('path'));ih=digest(industrial.get('sha256'))
        require(ip and ip.name.lower()=='industrial.json' and ih,'Invalid exact industrial pin')
        require(ip.is_file(),'Industrial manifest not found: '+str(ip))
        require(sha(ip)==ih,'Industrial manifest differs from KU9 receipt')
    for depth in range(12):
        new=[]
        for doc in documents:
            for d in nodes(doc):
                if isinstance(d,dict):
                    for k,v in d.items():
                        if k.lower()=='launcher':
                            p=abs_path(v if isinstance(v,str) else v.get('path') if isinstance(v,dict) else None)
                            if p and p.name.lower()=='koa-prive.ps1':launchers.add(p)
            for p,h in pins_from(doc):
                if p in pins:require(pins[p]==h,'Conflicting pin: '+str(p))
                pins[p]=h
        require(len(pins)<=10000,'Pin inventory too large')
        for p,h in list(pins.items()):
            if p in seen:continue
            seen.add(p)
            # Traverse only relevant, hash-pinned metadata, not private data packs or DBs.
            if p.suffix.lower()!='.json' or not re.search(r'industrial|config|manifest|audit|report|inventory|pin|receipt|catalog|ku[1-9]|ledger|closure|plan|runtime|generation|bootstrap|authority|index|chain|descriptor|scope|proof|evidence|contract',p.name,re.I) or re.match(r'(pack|lang|c1-references)-',p.name):continue
            if not p.is_file():continue
            require(p.stat().st_size<=64*1024**2,'Pinned metadata too large: '+p.name)
            require(sha(p)==h,'Pinned metadata drift: '+str(p))
            try:d=json.loads(p.read_bytes())
            except (ValueError,UnicodeError):continue
            if isinstance(d,dict):
                r=d.get('readers',{});light=r.get('light',{}) if isinstance(r,dict) else {}
                src=light.get('source',{}) if isinstance(light,dict) else {}
                if isinstance(src,dict) and 'client' in d:
                    cat=abs_path(src.get('path'));pin=digest(src.get('sha256'))
                    if cat and pin and cat.name=='catalog.json':
                        configs[p]=(cat,pin)
            new.append(d)
        if not new:break
        documents=new
    candidates=[p for p in launchers if p in pins and p.is_file()]
    require(len(candidates)==1,'Cannot identify one hash-pinned KOA-PRIVE.ps1 in KU9 evidence. Supply the original final report/launcher.')
    launcher=candidates[0];require(sha(launcher)==pins[launcher],'Qualified launcher changed')
    catalogues={}
    for cfg,(cat,h) in configs.items():
        require(cat.is_file() and sha(cat)==h,'KU9 bound catalog changed')
        doc=json.loads(cat.read_bytes())
        if doc.get('lexical_source')=='dik-private-local-candidates-v1' and len(doc.get('entries',[]))==127:
            catalogues[(cat,h)]=cfg
    require(len(catalogues)==1,'Cannot identify one exact 127-member KU5F Light catalog from hash-pinned KU9 metadata. Verified candidate metadata: '+', '.join(str(p) for p in sorted(seen,key=str) if p.suffix.lower()=='.json' and p.is_file())[:3000]+'. Do not guess a directory.')
    (catalog,h),cfg=next(iter(catalogues.items()))
    return {'launcher':str(launcher),'launcher_sha256':pins[launcher],'catalog':str(catalog),'catalog_sha256':'sha256:'+h,
            'ku5f_config':str(cfg),'ku5f_config_sha256':pins[cfg]}
def audit(evidence):
    launcher=Path(evidence['launcher'])
    require(sha(launcher)==evidence['launcher_sha256'],'Launcher drift before audit')
    result=subprocess.run(['pwsh','-NoProfile','-File',str(launcher),'-Action','audit'],cwd=launcher.parent,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,encoding='utf8',errors='replace')
    print(result.stdout,flush=True)
    require(result.returncode==0 and re.search(r'\bNO_CHANGE\b',result.stdout),'KU9 audit did not confirm NO_CHANGE. Stop; preserve original pins.')
def execute(args):
    report=validate_final_report(report_document(args.report,args.report_sha256))
    e=resolve_evidence(report)
    if args.resolve_only:return {'status':'PINS_RESOLVED',**e}
    audit(e)
    require(sha(Path(e['catalog']))==digest(e['catalog_sha256']) and sha(Path(e['ku5f_config']))==e['ku5f_config_sha256'],'KU9 pins changed after audit')
    subprocess.run(['node',str(ROOT/'scripts/bind-federated-ml6.mjs'),str(args.native_run),e['catalog'],e['catalog_sha256'],str(args.out)],check=True)
    receipt={'status':'KU9_SCOPE_EQUIVALENCE_VERIFIED','qualification':'ORIGINAL_KU9_ONLY','publication_authorized':False,'report_sha256':digest(args.report_sha256),'audit':'NO_CHANGE',**e,
             'federated_ml6':str(args.out)}
    p=safe(args.out)/'KU9-COMPATIBILITY.json'
    with p.open('x',encoding='utf8') as f:json.dump(receipt,f,indent=2)
    print(json.dumps(receipt,indent=2),flush=True)
    if args.launch_ku9:
        require(sha(Path(e['launcher']))==e['launcher_sha256'] and sha(Path(e['catalog']))==digest(e['catalog_sha256']) and sha(Path(e['ku5f_config']))==e['ku5f_config_sha256'],'Pin drift before launch')
        # The original gateway cannot be retargeted without requalification.
        # Launch the pinned generation, not an altered config or directory.
        subprocess.run(['pwsh','-NoProfile','-File',e['launcher'],'-Action','light'],cwd=Path(e['launcher']).parent,check=True)
    return receipt
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--report',type=Path,required=True)
    p.add_argument('--report-sha256',default=REPORT_SHA)
    p.add_argument('--native-run',type=Path)
    p.add_argument('--out',type=Path)
    p.add_argument('--resolve-only',action='store_true')
    p.add_argument('--launch-ku9',action='store_true')
    a=p.parse_args()
    if not a.resolve_only and (not a.native_run or not a.out):p.error('--native-run and --out required')
    try:
        result=execute(a)
        if a.resolve_only:print(json.dumps(result,indent=2))
        return 0
    except Exception as exc:print('STOP: '+str(exc),file=sys.stderr);return 2
if __name__=='__main__':raise SystemExit(main())
