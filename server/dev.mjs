import path from 'node:path';
process.env.PORT||='8790';
process.env.APP_ORIGIN='http://127.0.0.1:'+process.env.PORT;
process.env.SRB_DATA_DIR||=path.resolve(import.meta.dirname,'../data');
process.env.DEV_HTTP='1';
await import('./start.mjs');
