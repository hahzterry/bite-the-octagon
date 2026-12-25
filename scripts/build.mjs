import { cp, mkdir, rm, copyFile } from 'node:fs/promises';
await rm('dist',{recursive:true,force:true});
await mkdir('dist',{recursive:true});
await cp('public','dist',{recursive:true});
await mkdir('dist/licenses');
await cp('licenses','dist/licenses',{recursive:true});
await copyFile('THIRD_PARTY_NOTICES.md','dist/licenses/THIRD_PARTY_NOTICES.md');
console.log('Cut Lumee built to dist/ (no Bun, model downloads, or workspace links).');
