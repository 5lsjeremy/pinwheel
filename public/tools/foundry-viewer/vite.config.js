import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
const assetRoot = path.resolve(process.cwd(), '../../assets');
export default defineConfig({
  plugins: [{name:'pinwheel-asset-library',configureServer(server) {
    server.middlewares.use('/assets', (req,res,next) => {
      const relative = decodeURIComponent((req.url || '').split('?')[0]);
      const absolute = path.resolve(assetRoot, '.' + relative);
      if (!absolute.startsWith(assetRoot + path.sep) || !absolute.toLowerCase().endsWith('.glb')) { res.statusCode=403;res.end('Forbidden');return; }
      fs.stat(absolute,(error,stat) => {
        if (error || !stat.isFile()) {res.statusCode=404;res.end('Not found');return;}
        res.setHeader('Content-Type','model/gltf-binary');
        fs.createReadStream(absolute).pipe(res);
      });
    });
  }}]
});