#!/usr/bin/env python3
"""Private read-only adapter: Manager registry + exact Bootstrap hosts -> new Light preview."""
from __future__ import annotations
import argparse, hashlib, json, os, re, shutil, subprocess, sys, tempfile
from datetime import datetime, timezone
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
MAX_BYTES=2*1024**3
MAX_FILE=128*1024**2
MAX_FILES=30000
FORMAT='konstellation.light-private-federation-sources/1.0'

def require(ok,message):
    if not ok: raise RuntimeError(message)

def bind(manager,bootstrap):
    global fed,boot
    for p in (manager,bootstrap):
        require(Path(p).is_dir(),'Missing local tool root: '+str(p))
        sys.path.insert(0,str(Path(p).resolve()))
    from kristal_manager import github_federation as fed
    from kristal_github_bootstrap import federation as boot

def write_json(p,obj):
    with p.open('x',encoding='utf8',newline='\n') as f:json.dump(obj,f,indent=2,ensure_ascii=False);f.write('\n')

def git_env():
    env=dict(os.environ,GIT_OPTIONAL_LOCKS='0',GIT_TERMINAL_PROMPT='0')
    for k in list(env):
        if k in ('GIT_DIR','GIT_WORK_TREE','GIT_COMMON_DIR','GIT_INDEX_FILE','GIT_OBJECT_DIRECTORY','GIT_ALTERNATE_OBJECT_DIRECTORIES','GIT_NAMESPACE') or k.startswith('GIT_CONFIG_'):
            env.pop(k,None)
    return env

def records(p,head,members):
    items={}
    for item in boot.git(p,'ls-tree','-r','-z',head,'--','kristals').split(b'\0'):
        if not item:continue
        info,raw=item.split(b'\t',1); mode,typ,oid=info.decode('ascii').split()
        rel=raw.decode('utf8'); bits=rel.split('/')
        require(mode in ('100644','100755') and typ=='blob' and re.fullmatch('[a-f0-9]{40}',oid),'Non-regular Git object: '+rel)
        require(bits[0]=='kristals' and (rel=='kristals/index.json' or len(bits)>=3 and bits[1] in members),'Unexpected Git path: '+rel)
        require(all(x not in ('','.','..') and not any(c in x for c in '\\:<>|"\x00?*') and not x.endswith((' ','.')) for x in bits),'Unsafe Git path: '+rel)
        key=rel.casefold();require(key not in items,'Case collision: '+rel);items[key]=(rel,oid)
    require('kristals/index.json' in items and len(items)<=MAX_FILES,'Missing index or file budget exceeded')
    return list(items.values())

def extract(p,head,members,target,budget):
    entries=records(p,head,members)
    budget['files']+=len(entries);require(budget['files']<=MAX_FILES,'Federation file budget exceeded')
    # Read the immutable Git objects, not checkout bytes or git archive filters.
    proc=subprocess.Popen(['git','-C',str(p),'cat-file','--batch'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,env=git_env())
    try:
        for rel,oid in entries:
            proc.stdin.write((oid+'\n').encode('ascii'));proc.stdin.flush()
            hdr=proc.stdout.readline().decode('ascii').strip().split()
            require(len(hdr)==3 and hdr[0]==oid and hdr[1]=='blob','Missing exact Git blob: '+rel)
            size=int(hdr[2]);budget['bytes']+=size
            require(0<=size<=MAX_FILE and budget['bytes']<=MAX_BYTES,'Federation byte budget exceeded')
            dest=target.joinpath(*rel.split('/'));dest.parent.mkdir(parents=True,exist_ok=True)
            sha=hashlib.sha1(('blob '+str(size)+'\0').encode('ascii'))
            with dest.open('xb') as f:
                remaining=size
                while remaining:
                    b=proc.stdout.read(min(1024*1024,remaining));require(b,'Truncated Git blob')
                    f.write(b);sha.update(b);remaining-=len(b)
            require(proc.stdout.read(1)==b'\n' and sha.hexdigest()==oid,'Git blob checksum mismatch: '+rel)
        proc.stdin.close();require(proc.wait(timeout=30)==0,'Git object reader failed')
    finally:
        if proc.poll() is None:proc.kill();proc.wait()
        proc.stdout.close()
        if not proc.stdin.closed:proc.stdin.close()

def prepare(plan_path,approval,out,remote=False):
    plan_path=boot.safe(plan_path);boot.outside_git(plan_path)
    plan=boot.read_json(plan_path)
    require(plan.get('format')==boot.PLAN_FORMAT and plan.get('plan_digest')==approval and boot.digest({k:v for k,v in plan.items() if k!='plan_digest'})==approval,'Bootstrap plan approval mismatch')
    registry_path=fed._safe(plan['registry']);registry=fed.load_registry(registry_path)
    require(registry.get('remote_checked') is True and registry['registry_digest']==plan['registry_digest'],'Unverified or changed registry')
    require(plan['owner']==fed.OWNER and plan['source_revision']==fed.REVISION and set(plan['repositories'])==set(fed.REPOS)==set(registry['repositories']),'Federation scope mismatch')
    clones=fed._safe(plan['clones']);fed._outside_git(clones)
    out=fed._safe(out);fed._outside_git(out)
    for source in (ROOT,clones,registry_path.parent):
        require(not out.is_relative_to(source) and not source.is_relative_to(out),'Output overlaps an input: '+str(source))
    require(not out.exists(),'A new output directory is required.')
    out.parent.mkdir(parents=True,exist_ok=True)
    stage=Path(tempfile.mkdtemp(prefix='.federated-light-',dir=out.parent))
    try:
        sources=stage/'sources';sources.mkdir()
        if remote:boot.verify_account()
        budget={'bytes':0,'files':0};hosts=[];seen=set()
        for i,name in enumerate(plan['repositories'],1):
            print(f'{i}/{len(plan["repositories"])} : {name}',file=sys.stderr,flush=True)
            rec=plan['repositories'][name];base=registry['repositories'][name]
            p,head=boot.checkout(clones,name) # clean main, exact HTTPS origin, no writes
            require(rec['baseline_commit']==base['baseline_commit'] and set(rec['members'])==set(base['members']),'Host membership changed: '+name)
            require(boot.check_host_worktree(p,head,rec['baseline_commit'],rec['files'])!='PENDING','Host not adopted: '+name)
            if remote:require(boot.remote_head(name)==head,'Local clone differs from verified private remote: '+name)
            rows,trees=fed._committed(p,head)
            require(set(rows)==set(base['members']) and not seen.intersection(rows),'Wrong or duplicate member: '+name)
            require(all(rows[s]['state_ref']==base['members'][s]['state_ref'] for s in rows),'Member identities changed: '+name)
            seen.update(rows)
            target=sources/name;target.mkdir();extract(p,head,set(rows),target,budget)
            index=json.loads((target/'kristals/index.json').read_bytes())
            hosts.append({'repository':fed.OWNER+'/'+name,'name':name,'commit':head,'index_digest':index['index_digest'],
                          'members':[{ 'slug':s,'state_ref':rows[s]['state_ref'],'surface_digest':rows[s]['surface_digest'],'tree':trees[s]} for s in sorted(rows)]})
        require(len(seen)==sum(fed.REPOS.values()),'Incomplete federation')
        for h in hosts:
            p,head=boot.checkout(clones,h['name']);require(head==h['commit'],'Clone advanced during capture: '+h['name'])
        require(boot.read_json(plan_path)==plan and fed.load_registry(registry_path)==registry,'Plan or registry changed during capture')
        report={'format':FORMAT,'visibility':'private-local','publication_authorized':False,'qualification':'NOT_EVALUATED',
                'created_at':datetime.now(timezone.utc).isoformat(),'registry_digest':registry['registry_digest'],'bootstrap_plan_digest':approval,
                'remote_verified':remote,'repositories':hosts,'kristals':len(seen),'git_bytes':budget['bytes'],'git_files':budget['files']}
        write_json(stage/'FEDERATION-SOURCES.json',report)
        subprocess.run(['node',str(ROOT/'scripts/build-federated-light.mjs'),str(stage)],check=True)
        # No raw Git surface copy is retained or served. Exact commit provenance remains.
        shutil.rmtree(sources)
        require(not out.exists(),'Output appeared during preparation.')
        stage.rename(out)
        return {'status':'PRIVATE_FEDERATED_LIGHT_READY','repositories':len(hosts),'kristals':len(seen),'site':str(out/'private-site'),
                'report':str(out/'FEDERATION-SOURCES.json'),'remote_verified':remote,'qualification':'NOT_EVALUATED','publication_authorized':False}
    finally:
        if stage.exists():shutil.rmtree(stage)

def main():
    base=Path(os.environ.get('LOCALAPPDATA',str(Path.home())))/'Kristal'
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--manager-root',default=r'C:\mycode\Kristal\Kristal-Manager')
    p.add_argument('--bootstrap-root',default=r'C:\mycode\Kristal\Kristal-GitHub-Bootstrap')
    p.add_argument('--bootstrap-plan',type=Path,default=base/'github-federation/bootstrap-host-plan.json')
    p.add_argument('--confirm-digest',required=True);p.add_argument('--out',required=True,type=Path)
    p.add_argument('--verify-remote',action='store_true',help='Read-only private ACL/head checks via gh; never fetch or push.')
    a=p.parse_args()
    try:
        bind(a.manager_root,a.bootstrap_root);print(json.dumps(prepare(a.bootstrap_plan,a.confirm_digest,a.out,a.verify_remote),indent=2));return 0
    except Exception as exc:
        print('STOP: '+str(exc),file=sys.stderr);return 2
if __name__=='__main__':raise SystemExit(main())
