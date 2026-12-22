import http.client,json,sys,threading
from pathlib import Path
from serve import create,allowed
from final_batch import claim,need
run=Path(sys.argv[1]);inv=json.loads((run/'FINAL-INVENTORY.json').read_bytes())
with create(run,0) as server:
    thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();port=server.server_address[1]
    def get(path,method='GET',headers=None):
        c=http.client.HTTPConnection('127.0.0.1',port,timeout=10)
        try:c.request(method,path,headers=headers or {});r=c.getresponse();return r.status,r.read()
        finally:c.close()
    try:
        for k,d in inv['files'].items():
            claim(run/'private-site'/k,d)
            if allowed(k):need(get('/'+k,'HEAD')[0]==200,'HTTP resource unavailable: '+k)
            else:need(get('/'+k)[0]==404,'Non-allowlisted file served')
        for p in ('/','/data/catalog.json','/app.js'):need(get(p)[0]==200,'Missing browser entry')
        need(get('/',headers={'Host':'example.invalid'})[0]==403,'Host guard')
        need(get('/',headers={'Origin':'https://example.invalid'})[0]==403,'Origin guard')
        need(get('/',headers={'Sec-Fetch-Site':'cross-site'})[0]==403,'Cross-site guard')
        need(get('/','POST')[0]==405,'Method guard')
        for p in ('/PRIVATE-REPORTS/anything.json','/../FINAL-INVENTORY.json','/REPORTS-A-PARTAGER/SUMMARY.json','/sw.js','/data/c1-documents-'+'a'*64+'-es.json'):
            need(get(p)[0]==404,'Private path exposed: '+p)
    finally:server.shutdown();thread.join()
print('PASS sealed resources, GET/HEAD, Host/Origin/cross-site, no private reports or writes.')
