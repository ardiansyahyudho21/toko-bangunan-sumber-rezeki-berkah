import {hashPassword,verifyPassword,validatePassword} from './passwords.mjs';
export {validatePassword};
// Password disimpan sebagai hash PBKDF2 pada tabel auth_credentials di D1.
export async function createCredential(password){validatePassword(password);return hashPassword(password);}
export async function checkCredential(password,stored){return verifyPassword(password,stored);}
export async function changeCredential(stored,password){validatePassword(password);return hashPassword(password);}
