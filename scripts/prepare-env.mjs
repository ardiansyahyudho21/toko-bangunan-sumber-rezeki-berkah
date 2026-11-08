import fs from 'node:fs';
import {randomBytes} from 'node:crypto';
const token=randomBytes(32).toString('base64url');
fs.writeFileSync('.env','SETUP_TOKEN='+token+'\n',{flag:'wx',mode:0o600});
console.log('Konfigurasi aktivasi tersimpan pada .env.');
console.log('Buka tautan berikut secara pribadi dan buat password Anda sendiri:');
console.log('https://tokobangunansrb.my.id/aktivasi.html#token='+token);
