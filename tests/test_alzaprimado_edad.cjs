const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../apps_script/VISTA_ALZAPRIMADO_v5_8_3_HISTORIAL_SVG.gs'), 'utf8');
const formatDate = (date, zone, pattern) => {
  const parts = new Intl.DateTimeFormat('en-GB', {timeZone: zone, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23'}).formatToParts(date);
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return pattern.replace(/yyyy|MM|dd|HH|mm/g, x => ({yyyy:p.year, MM:p.month, dd:p.day, HH:p.hour, mm:p.minute})[x]);
};
const load = (extra = {}) => {
  const context = vm.createContext({ Utilities:{formatDate}, console:{log(){}}, ...extra });
  vm.runInContext(source, context);
  return context;
};
const hoy = '2026-12-23';
const guia = (id, fecha) => ({ID_REGISTRO:id, FECHA_EMISION:fecha, ID_DTE:'D'+id});
const link = (pano, id) => ({ID_PANO:pano, ID_REGISTRO_GUIA:id, ID_DTE:'D'+id});
const disponible = 'DISPONIBLE PARA DESALZAPRIMAR';
const c = load();

test('27, 28 y 29 días calendario; último registro asociado prevalece', () => {
  const result = c.vaCalcularEdadesPanos_([link('p27','a'),link('p28','b'),link('p29','c'),link('multi','c'),link('multi','a')], [guia('a','26/11/2026'),guia('b','2026-11-25'),guia('c','24/11/2026')], hoy);
  assert.equal(result.p27.dias,27);
  assert.equal(result.p28.dias,28);
  assert.equal(result.p29.dias,29);
  assert.equal(result.multi.dias,27);
  for (const state of ['FAENA ACTUAL','100% ALZAPRIMAS','50% ALZAPRIMAS']) {
    assert.equal(c.vaEstadoVisualEdad_(state,result.p27,false),state);
    assert.equal(c.vaEstadoVisualEdad_(state,result.p28,false),disponible);
    assert.equal(c.vaEstadoVisualEdad_(state,result.p29,false),disponible);
  }
});
test('fecha inválida, futura, vínculo ausente, DTE discordante y clave ambigua no acreditan edad', () => {
  const result = c.vaCalcularEdadesPanos_([
    link('bad','invalid'), link('future','future'),link('missing','missing'),
    link('partial','valid'),link('partial','missing'), {...link('dte','valid'),ID_DTE:'otro'},
    link('ambiguous','dup'),link('empty','empty'),link('ok','valid'),link('ok','valid')
  ], [guia('invalid','31/11/2026'),guia('future','24/12/2026'),guia('valid','01/11/2026'),
    guia('dup','01/11/2026'),guia('dup','02/11/2026'),guia('empty','')], hoy);
  for (const p of ['bad','future','missing','partial','dte','ambiguous','empty']) {
    assert.equal(result[p].dias,null,p);
    assert.equal(c.vaEstadoVisualEdad_('FAENA ACTUAL',result[p],false),'FAENA ACTUAL');
  }
  assert.equal(result.ok.dias,52);
});
test('fecha civil America/Santiago, medianoche y cambio de horario', () => {
  assert.equal(c.vaDiaCivil_(new Date('2026-12-23T02:59:59Z')),c.vaDiaCivil_('2026-12-22'));
  assert.equal(c.vaDiaCivil_(new Date('2026-12-23T03:00:00Z')),c.vaDiaCivil_('2026-12-23'));
  assert.equal(c.vaDiaCivil_('2026-09-07')-c.vaDiaCivil_('2026-09-05'),2);
  assert.equal(c.vaDiaCivil_('29/02/2025'),null);
  assert.notEqual(c.vaDiaCivil_('29/02/2024'),null);
});
test('secuencia anterior intacta, sin hormigonar no cambia, confirmación manual prevalece', () => {
  const pano = {id:'p', nivel:1,familia:'f'};
  const horm = new Set(['p']);
  const result = levels => c.vaCalcularEstadoTecnico_(pano,horm,new Set(levels.map(n=>'f|'+n)));
  assert.equal(result([]),'FAENA ACTUAL');
  assert.equal(result([2]),'100% ALZAPRIMAS');
  assert.equal(result([2,3]),'50% ALZAPRIMAS');
  assert.equal(result([2,3,4]),disponible);
  assert.equal(c.vaEstadoVisualEdad_(disponible,null,false),disponible);
  assert.equal(c.vaEstadoVisualEdad_('SIN HORMIGONAR',{dias:100},false),'SIN HORMIGONAR');
  assert.equal(c.vaEstadoVisualEdad_('FAENA ACTUAL',{dias:28},true),'DESALZAPRIMADA');
});
test('generación SVG completa: edad, revisión, retiro confirmado y escritura solo de URI', () => {
  const fecha = '2026-11-25';
  const fixed = new Date('2026-12-23T15:00:00Z');
  class FixedDate extends Date { constructor(...args){ super(...(args.length?args:[fixed.getTime()])); } }
  const grid = (p,n) => ({ID_PANO:p,NIVEL:n,EJE_NUM_DESDE:'n1',EJE_NUM_HASTA:'n2',EJE_ALF_DESDE:'a1',EJE_ALF_HASTA:'a2'});
  const axis = (key,label,prefix) => [1,2].map(i=>({[key]:prefix+i,[label]:i,DISTANCIA_ACUMULADA:(i-1)*3000}));
  const rows = {
    VISTA_ALZAPRIMADO:[{ID_VISTA:'test', NIVEL_DESDE:0,CANT_NIVELES:3}],
    GRILLA_LOSAS:[grid('p',0),grid('manual',1),grid('sin',2)],
    GUIA_PANO:[link('p','g'),link('manual','m')],
    GUIAS:[guia('g',fecha),guia('m','01/12/2026')],
    CONTROL_ALZAPRIMADO:[{ID_PANO:'manual',DESALZAPRIMADO_CONFIRMADO:true}],
    Ejes_Numericos:axis('ID_EJE_NUMERICO','EJE_NUM','n'),
    Ejes_alfabeto:axis('ID_EJE_ALFABETICO','EJE_ALF','a')
  };
  const ctx = load({Date:FixedDate,SpreadsheetApp:{getActiveSpreadsheet:()=>({})}});
  ctx.vaBuscarHoja_ = (_, names) => names[0] in rows ? names[0] : null;
  ctx.vaSheetToObjects_ = name => rows[name];
  let svg; const writes=[];
  ctx.vaGuardarSvgDrive_ = (_,key,content) => {svg=content; return 'test.svg';};
  ctx.vaWriteValueByKey_ = (...args) => writes.push(args);
  ctx.actualizarVistaAlzaprimas();
  assert.match(svg, /28 d/);
  assert.match(svg, /CANDIDATO A REVISIÓN/);
  assert.match(svg, /No constituye autorización de retiro/);
  assert.match(svg, /fill="#6ECF9C"/);
  assert.match(svg, /fill="#238B57"/);
  assert.deepEqual(writes,[['VISTA_ALZAPRIMADO','ID_VISTA','test','SVG_URI','test.svg']]);
});
