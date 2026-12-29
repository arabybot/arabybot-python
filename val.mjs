import { validateZeebe } from '@bpmn-io/element-templates-validator'; import fs from 'node:fs';
const T=JSON.parse(fs.readFileSync('c/element-templates/arabybot-whatsapp-connector.json','utf8')); const r=validateZeebe(T); console.log('schema valid:',r.valid,JSON.stringify(r.errors||[]).slice(0,1500));
