// Run from the repository root with node app/tests/metal-excel.cjs
const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const ExcelJS = require('exceljs')
const app = path.resolve(__dirname, '..')
const bundle = require('esbuild').buildSync({
  absWorkingDir: app,
  stdin: {resolveDir: app, contents: "export * from './src/lib/metal';export * from './src/lib/metal-excel';export * from './src/lib/metal-workbook';export * from './src/lib/metal-additions';export {applyCmsPatch} from './src/lib/site-cms'"},
  bundle:true, write:false, platform:'node', format:'cjs', packages:'external', tsconfig:'tsconfig.app.json',
  loader:{'.css':'empty'}, define:{'import.meta.env':'{}','window.innerHeight':'900'},
})
const api = {exports:{}}
new Function('module','exports','require',bundle.outputFiles[0].text)(api,api.exports,require)
const {makeWorkbook,readWorkbook,priceRows,planExcel,catalog,metalGroups,saveMetal,applyCmsPatch,newId,groupKey} = api.exports
const rows = (data={}) => priceRows(data,catalog(data,true),metalGroups(data,true))
const rod = 'site.production.metal.round.'
const toBytes = async book => new Uint8Array(await book.xlsx.writeBuffer()).buffer
async function open(data=rows()) {
  const b = new ExcelJS.Workbook()
  await b.xlsx.load(await makeWorkbook(data))
  return b
}
test('all sizes survive an Excel round trip with their format, filters and list choices', async () => {
  const b = await open()
  const sh = b.getWorksheet('Металлопрокат')
  assert.equal(sh.rowCount,38)
  assert.equal(sh.views[0].ySplit,3)
  assert.equal(sh.autoFilter,'A3:P38')
  assert.equal(sh.getColumn(14).hidden,true)
  assert.equal(sh.getCell('D4').value,94500)
  assert.equal(sh.getCell('D4').numFmt,'#,##0.00')
  assert.equal(sh.getCell('E4').dataValidation.formulae[0],'"В наличии,Ожидается,Под заказ"')
  assert.equal(sh.getCell('E38').dataValidation.type,'list')
  const parsed = await readWorkbook(await toBytes(b))
  assert.equal(parsed.length,35)
  const plan = planExcel(rows(),parsed)
  assert.deepEqual(plan.errors,[])
  assert.deepEqual(plan.patch,{})
})
test('sorted or partial rows update only the right sizes and fields and are idempotent', async () => {
  const b = await open(rows().slice(0,3))
  const sh = b.worksheets[0]
  const first = sh.getRow(4).values
  sh.getRow(4).values = sh.getRow(6).values
  sh.getRow(6).values = first
  sh.getCell('D4').value='91 500,04'
  sh.getCell('E6').value=' в НАЛИЧИИ '
  const parsed = await readWorkbook(await toBytes(b))
  const plan = planExcel(rows(),parsed)
  assert.deepEqual(plan.errors,[])
  assert.deepEqual([plan.products,plan.changes.length,plan.prices,plan.stocks],[1,2,1,1])
  assert.deepEqual(plan.patch,{[rod+'5_5x150.price']:'91500.04',[rod+'4x150.stock']:'ready'})
  assert.deepEqual(planExcel(rows(plan.patch),parsed).patch,{})
})
test('custom item, hidden group and variant, duplicate articles and leading zeroes', async () => {
  const g=newId('g'),slug=newId('m'),code=newId('s')
  const data = {...saveMetal(undefined,{slug,group:g,title:'=Новый товар',article:'00123',description:'',unit:'м',dimension:'Размер, мм',
    options:[{code,size:'15×20',price:1.55,stock:'order',hidden:true}]},true),
    [groupKey(g)+'title']:'Новая группа', [groupKey(g)+'hidden']:'1',[rod+'article']:'00123'}
  const b = await open(rows(data).filter(r=>r.slug===slug))
  assert.equal(b.worksheets[0].getCell('A4').formula,undefined)
  assert.equal(b.worksheets[0].getCell('G4').value,'00123')
  b.worksheets[0].getCell('D4').value=0.01
  b.worksheets[0].getCell('E4').value='Ожидается'
  const plan = planExcel(rows(data),await readWorkbook(await toBytes(b)))
  const prefix='site.production.metal.'+slug+'.'+code+'.'
  assert.deepEqual(plan.patch,{[prefix+'price']:'0.01',[prefix+'stock']:'wait'})
  assert.equal(catalog(applyCmsPatch(data,plan.patch)).length,12)
})
test('invalid input, missing variants, wrong labels, empty sheet and duplicates reject the entire patch', async () => {
  const parsed=await readWorkbook(await makeWorkbook(rows().slice(0,2)))
  const valid={...parsed[0],price:100}
  for(const entry of [{id:valid.id},{id:'missing'},{unit:'кг'},{size:'x'},{title:'Другое'},{stock:'нет'},{price:''},
    {price:0},{price:-1},{price:100000000},{price:'23,009'},{price:'1 2'},{originalStock:''},{originalPrice:''}]) {
    const plan=planExcel(rows(),[valid,{...parsed[1],...entry}])
    assert.match(plan.errors[0],/Строка 5/)
    assert.deepEqual(plan.patch,{})
  }
  assert.ok(planExcel(rows(),[]).errors.length)
})
test('unsupported formats and formulas with cached results do not silently become prices',async()=>{
  await assert.rejects(readWorkbook(new ArrayBuffer(16)))
  const b=await open()
  const sh=b.worksheets[0]
  sh.getCell('D4').value={formula:'1+1',result:2}
  const parsed=await readWorkbook(await toBytes(b))
  assert.match(planExcel(rows(),parsed).errors[0],/D4/)
  sh.getCell('E3').value='x'
  await assert.rejects(readWorkbook(await toBytes(b)),/Шаблон/)
})
test('newer changes to untouched fields are kept and conflicting edits are blocked',async()=>{
  const parsed=await readWorkbook(await makeWorkbook(rows().slice(0,1)))
  const item={...parsed[0],price:1200}
  const now=rows({[rod+'4x150.stock']:'ready'})
  assert.deepEqual(planExcel(now,[item]).patch,{[rod+'4x150.price']:'1200'})
  assert.deepEqual(planExcel(now,parsed).patch,{})
  for(const conflict of [planExcel(now,[{...item,stock:'Под заказ'}]),planExcel(rows({[rod+'4x150.price']:'999'}),[item])]){
    assert.match(conflict.errors[0],/После выгрузки/)
    assert.deepEqual(conflict.patch,{})
  }
})

const {planImport, excelLists, readImport} = api.exports
const categories = 'Категории', products = 'Товары', sizes = 'Размеры'
const addition = (tab,fields,line=4)=>({tab,fields,line})
const reference = excelLists(catalog({},true),metalGroups({},true))
const groupEntry = addition(categories,['Уголки'])
const productEntry = addition(products,['Уголок','Уголки','м','25×25',89.37,'В наличии','00124','Ст3','8509','Покрытие','Для каркаса','Полка, мм'])
const extraEntry = addition(sizes,['Уголок','50×50','121,45','Ожидается','Ст3'])
const otherEntry = addition(sizes,[reference.products[0],'12×150',91234,'Под заказ'],5)
const fullSet = [groupEntry,productEntry,extraEntry,otherEntry]
const create = (list,data={})=>planImport(data,{rows:[],additions:list})

test('addition sheets round-trip in one patch, sorted new rows, update and repeated upload',async()=>{
  const b = new ExcelJS.Workbook()
  await b.xlsx.load(await makeWorkbook(rows(),reference))
  assert.deepEqual(b.worksheets.map(s=>s.name),['Металлопрокат',categories,products,sizes])
  assert.equal(b.worksheets[1].getCell('C4').value,reference.categories[0])
  assert.equal(b.worksheets[1].getCell('D4').value,reference.products[0])
  assert.equal(b.worksheets[2].getCell('B4').dataValidation.formulae[0],'R59Categories')
  assert.equal(b.worksheets[3].getCell('A4').dataValidation.formulae[0],'R59Products')
  b.worksheets[0].getCell('D4').value=96001.52
  for(const entry of fullSet) entry.fields.forEach((v,i)=>{ b.getWorksheet(entry.tab).getRow(entry.line).getCell(i+1).value=v })
  const file=await readImport(await toBytes(b))
  assert.equal(file.additions.length,4)
  const plan=planImport({},file)
  assert.deepEqual(plan.errors,[])
  assert.deepEqual([plan.createdGroups.length,plan.createdItems.length,plan.addedSizes.length,plan.prices],[1,1,3,1])
  const data=JSON.parse(JSON.stringify(applyCmsPatch({},plan.patch)))
  const result=catalog(data)
  assert.equal(result.length,13)
  assert.equal(result[0].options[0].price,96001.52)
  assert.equal(result[0].options.at(-1).size,'12×150')
  assert.equal(result[0].options.length,5)
  const created=result.at(-1)
  assert.equal(created.group,metalGroups(data).at(-1).id)
  assert.equal(created.description,'Для каркаса')
  assert.equal(created.unit,'м')
  assert.equal(created.article,'00124')
  assert.equal(created.options[0].standard,'8509')
  assert.equal(created.options[0].finish,'Покрытие')
  assert.deepEqual(created.options.map(o=>[o.size,o.price,o.stock]),[['25×25',89.37,'ready'],['50×50',121.45,'wait']])
  assert.deepEqual(planImport(data,file).errors,[])
  assert.deepEqual(planImport(data,file).patch,{})
  const second=await readImport(await makeWorkbook(rows(data),excelLists(result,metalGroups(data))))
  assert.equal(second.rows.length,38)
  assert.equal(second.additions.length,0)
  assert.deepEqual(planImport(data,second).patch,{})
})
test('blank template creates just a category, or new products entirely from the sizes sheet',async()=>{
  const b = new ExcelJS.Workbook()
  await b.xlsx.load(await makeWorkbook([],reference))
  b.getWorksheet(categories).getCell('A4').value='Уголки'
  const first=await readImport(await toBytes(b))
  const plan=planImport({},first)
  assert.equal(plan.hasChanges,true)
  assert.equal(metalGroups(plan.patch).length,5)
  const withProduct=create([extraEntry,addition(products,['Уголок','Уголки','м2'])],plan.patch)
  assert.deepEqual(withProduct.errors,[])
  const item=catalog(applyCmsPatch(plan.patch,withProduct.patch)).at(-1)
  assert.equal(item.unit,'м²')
  assert.equal(item.options[0].price,121.45)
})
test('invalid additions block all edits and refer to sheet and row',async()=>{
  const [existing]=await readWorkbook(await makeWorkbook(rows().slice(0,1)))
  for(const bad of [
    addition(categories,['Все']), addition(categories,[' УГОЛКИ ']),
    addition(products,['Без вариантов','Уголки','м']),addition(products,['Х','Ошибка','кг','22',1,'Под заказ']),
    addition(products,['Х','Уголки','пуд','22',1,'Под заказ']),addition(sizes,['Нет товара','22',11,'В наличии']),
    addition(sizes,['Уголок','25 х 25',120,'Под заказ']),addition(sizes,['Уголок','20',0,'Под заказ']),
    addition(sizes,['Уголок','37',220,'неизвестно']),addition(sizes,['Уголок','',220,'Под заказ']),
  ]) {
    const plan=planImport({},{rows:[{...existing,price:200}],additions:[groupEntry,productEntry,{...bad,line:19}]})
    assert.ok(plan.errors.some(e=>e.includes(bad.tab)&&e.includes('19')),JSON.stringify(plan.errors))
    assert.deepEqual(plan.patch,{})
    assert.equal(plan.hasChanges,false)
  }
})
test('a size keeps existing hidden state, identifying same-title products, old unnamed option is preserved',()=>{
  const a = 'site.production.metal.patro.'
  const data = {[a+'hidden']:'1',[a+'photo']:{object:'keep'},[a+'title']:'Товар',[rod+'title']:'Товар'}
  const existing = excelLists(catalog(data,true),metalGroups(data,true)).products.find(v=>v.endsWith('[patro]'))
  assert.ok(create([addition(sizes,['Товар','25',20,'В наличии'])],data).errors.length)
  assert.ok(create([addition(sizes,[existing,'25',20,'В наличии'])],data).errors.length)
  const add=addition(sizes,[existing,'25',20,'В наличии','','','','','Основной'])
  const plan=create([add],data)
  assert.deepEqual(plan.errors,[])
  const next=applyCmsPatch(data,plan.patch)
  assert.equal(next[a+'photo'].object,'keep')
  assert.equal(next[a+'hidden'],'1')
  const item=catalog(next,true).find(i=>i.slug==='patro')
  assert.equal(item.options[0].size,'Основной')
  assert.equal(item.options[0].price,5090)
  assert.equal(item.options[1].price,20)
  assert.deepEqual(create([add],next).patch,{})
})
test('a renamed additions tab fails the entire import',async()=>{
  const b=await open()
  b.getWorksheet(sizes).getCell('A4').value='Уголок'
  b.getWorksheet(sizes).name='Размеры 1'
  await assert.rejects(readImport(await toBytes(b)),/лист «Размеры»/)
})
test('v1 price-only sheets remain valid and formulas in new rows identify the cell',async()=>{
  const b=await open()
  const sh=b.getWorksheet(products)
  sh.getCell('E7').value={formula:'1+1',result:2}
  const bad=planImport({},await readImport(await toBytes(b)))
  assert.match(bad.errors[0],/Товары.*7.*E7/)
  b.worksheets[0].getCell('F2').value='Сортируйте через фильтры таблицы.'
  b.worksheets[0].getCell('E4').value='В наличии'
  for(const s of b.worksheets.slice(1))b.removeWorksheet(s.id)
  const previous=planImport({},await readImport(await toBytes(b)))
  assert.deepEqual(previous.errors,[])
  assert.deepEqual(previous.patch,{[rod+'4x150.stock']:'ready'})
})
