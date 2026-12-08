"""Strict private Light ML6 resolution, extending the existing diK project batch."""
import argparse
from collections import Counter
from contextlib import nullcontext
import json
from pathlib import Path
import re

# Generation verified by C1 on the actual R4/R5/R6/R7 chain. The journal may
# receive new decisions within this generation; it is never written here.
GENERATION = {
    'index_sha256': '3ea0461a6b02f98e1f05b449503120d5c674f9d946f361c08a6bde9b3f42a7ff',
    'r4_index_sha256': 'd1334fa30486429299d5375b63c0039ce5363a0e784353af9856d9b1bc994c81',
    'r5_index_sha256': 'd1ec1c50383dbfbdbb72c726e753b196478e49fbaeaebf50d558d55504833fdc',
    'source_sha1': 'c5bfd59f16c6cdf906ead1190d99729108e961be',
}

def require(condition, message):
    if not condition:
        raise ValueError(message)


def enrich(report, accepted, resolve, select, attested):
    """Use R7 only for accepted exact local correspondences with no direct term.
    Keep prior native/V5/V6 direct cells, structured values, and legacy fallbacks.
    No automatic preference among multiple R7 terms. No identity promotion.
    """
    require(report['publication_authorized'] is False, 'Private batch required')
    cache = {}
    stats = Counter()
    for row in report['results']:
        require(row['publication_authorized'] is False and all(row[k] == report[k] for k in ('namespace_id','graph_sha256','catalog_sha256')), 'Mixed batch scope')
        sid, loc = row['semantic_id'], row['requested_locale']
        if row.get('status') == 'STRUCTURED_VALUE':
            stats['structured_unchanged'] += 1
            continue
        if row.get('term') and row.get('effective_locale') == loc and row.get('status') in ('resolved','OBSERVED_LABEL') and not row.get('display_only'):
            stats['direct_unchanged'] += 1
            continue
        q = accepted.get(sid)
        if not q:
            stats['no_accepted_mapping'] += 1
            continue
        require(q == row['external_id'] and row.get('mapping_id') and re.fullmatch(r'[QP][1-9][0-9]*',q), 'Accepted mapping mismatch')
        key = (q,loc)
        if key not in cache:
            obs = resolve(q,loc)
            cache[key] = (obs, select(obs))
        obs, selected = cache[key]
        if selected.get('source') != attested:
            stats['no_unique_r7_term'] += 1
            continue
        require(selected['locale'] == loc and selected['italic'] is False, 'Invalid R7 locale')
        row['r7_prior_display'] = {k:row.get(k) for k in ('status','term','effective_locale','source_kind','display_only')}
        row.update(status='OBSERVED_LABEL', source_kind='DIK_R7_INTERNAL_ATTESTED', term=selected['term'], effective_locale=loc, fallback=False, italic=False, mode='EXACT', display_only=False, r7_observation=obs)
        stats['r7_added'] += 1
    report['r7_extension'] = {'generation':GENERATION,'publication_authorized':False,'counts':dict(stats),'mapping_policy':'accepted_exact_only','scope':'private_internal_terms_not_preferred_labels'}
    # Preserve baseline counts separately and recompute the final selection counts.
    report['baseline_counts'] = report['counts']
    counts = {l:Counter() for l in report['locales']}
    for r in report['results']:
        key = ('DISPLAY_ONLY_'+r['mode']) if r.get('display_only') else r['mode'] if r.get('term') is not None else r['status']
        counts[r['requested_locale']][key] += 1
    report['counts'] = {l:dict(c) for l,c in counts.items()}
    return report


def main():
    from dik.private_lexical import resolve_reference, select_observation, ATTESTED, LOCALES
    from dik.admission_r7 import open_book, gen
    from dik import consolidation_r6 as r6
    from dik.operations import load_authoring_project
    from dik.wikidata_v6 import Collection, ProjectResolver
    from dik.operational_v5 import OperationalDictionary
    ap=argparse.ArgumentParser(description=__doc__)
    for x in ('kristal','v6-collection','r7-db','output'):
        ap.add_argument('--'+x,required=True,type=Path)
    ap.add_argument('--v5-db',type=Path)
    a=ap.parse_args()
    book=a.r7_db.resolve(strict=True)
    require(book.parent.name=='r7-'+GENERATION['index_sha256'][:24], 'Unexpected R7 generation folder')
    root=book.parents[2]
    def locate(n,key):
        hits=[p.parent for p in (root/f'federation-r{n}').glob(f'r{n}-*/report.json') if json.loads(p.read_text(encoding='utf-8-sig')).get('index_sha256')==GENERATION[key]]
        require(len(hits)==1, 'Expected one pinned R'+str(n)+' receipt')
        return hits[0]
    require(gen(r6.verify(locate(6,'index_sha256'),locate(4,'r4_index_sha256'),locate(5,'r5_index_sha256')))==GENERATION,'R6 receipt mismatch')
    with Collection(a.v6_collection) as coll, open_book(book,GENERATION) as db, (OperationalDictionary(a.v5_db) if a.v5_db else nullcontext()) as v5:
        require(coll.source['sha1']==GENERATION['source_sha1'],'R7/V6 snapshot mismatch')
        db.execute('BEGIN')
        journal=db.execute('SELECT COUNT(*),COALESCE(MAX(id),0) FROM decision').fetchone()
        resolver=ProjectResolver(load_authoring_project(a.kristal),coll,LOCALES,operational=v5)
        report=enrich(resolver.batch(),resolver.by_local,lambda q,l:resolve_reference(db,coll,q,l),select_observation,ATTESTED)
        report['r7_extension']['decision_events']=journal[0]
        report['r7_extension']['latest_event_id']=journal[1]
    with a.output.open('x',encoding='utf-8') as f:
        json.dump(report,f,ensure_ascii=False,indent=2)

if __name__=='__main__':
    main()
