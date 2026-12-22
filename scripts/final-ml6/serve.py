"""Serve a sealed private R9-derived candidate on loopback. No raw reports."""
import argparse,hashlib,json,re
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from final_batch import checked_path,claim,need
MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'}
def allowed(rel):
    return bool(re.fullmatch(r'(?:index\.html|[\w-]+\.(?:js|mjs|css)|assets/[\w./-]+\.(?:svg|png|jpg|webp|woff2)|data/catalog\.json|data/[a-z0-9-]+-[a-f0-9]{64}(?:-[a-z]{2})?\.json)',rel)) and '..' not in rel.split('/') and not re.search(r'(?:^|/)(?:report|source-report|translation|private-report)',rel,re.I) and not rel.endswith('sw.js') and not rel.startswith(('data/c1-documents-','data/r7-document-','data/translation-'))
def create(run,port):
    run=checked_path(run);site=run/'private-site';doc=json.loads((run/'FINAL-INVENTORY.json').read_bytes())
    need(doc.get('format')=='light.final-private-inventory/1' and doc.get('publication_authorized') is False,'Private inventory required')
    files={k:v for k,v in doc['files'].items() if allowed(k)}
    need('index.html' in files and 'app.js' in files and 'data/catalog.json' in files,'Required files missing')
    for k,d in files.items():claim(site/k,d)
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*_):pass
        def respond(self,status,b=b'',ctype='text/plain'):
            self.send_response(status);self.send_header('Content-Type',ctype);self.send_header('Content-Length',str(len(b)));self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');self.send_header('X-Frame-Options','DENY');self.send_header('Cross-Origin-Resource-Policy','same-origin');self.send_header('Referrer-Policy','no-referrer');self.send_header('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'none'");self.end_headers()
            if self.command!='HEAD':self.wfile.write(b)
        def request(self):
            host='127.0.0.1:'+str(self.server.server_address[1]);origin=self.headers.get('Origin')
            if self.headers.get('Host')!=host or origin not in (None,'http://'+host) or self.headers.get('Sec-Fetch-Site')=='cross-site':return self.respond(403)
            if self.command not in ('GET','HEAD'):return self.respond(405)
            try:
                u=urlsplit(self.path)
                if u.scheme or u.netloc:return self.respond(404)
                rel='index.html' if u.path=='/' else u.path.removeprefix('/')
                if rel not in files:return self.respond(404)
                p=checked_path(site/rel);b=p.read_bytes()
                if len(b)!=files[rel]['bytes'] or 'sha256:'+hashlib.sha256(b).hexdigest()!=files[rel]['sha256']:return self.respond(404)
                return self.respond(200,b,MIME[p.suffix])
            except (OSError,ValueError,RuntimeError,KeyError):return self.respond(404)
        do_GET=do_HEAD=do_POST=do_PUT=do_DELETE=do_PATCH=do_OPTIONS=request
    return ThreadingHTTPServer(('127.0.0.1',port),Handler)
if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('run',type=Path);ap.add_argument('port',type=int,nargs='?',default=0);a=ap.parse_args()
    with create(a.run,a.port) as server:
        base='http://127.0.0.1:'+str(server.server_address[1])+'/'
        print('FINAL_READY '+base,flush=True)
        print('Accounting: '+base+'?ui=es&k=accounting&lens=discover',flush=True)
        print('Governance: '+base+'?ui=es&k=governance&lens=discover',flush=True)
        try:server.serve_forever()
        except KeyboardInterrupt:pass
