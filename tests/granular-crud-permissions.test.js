/* Granular öğrenci/sınıf CRUD permission smoke tests. */
const fs=require('fs');
const bridge=fs.readFileSync('js/core/role-permission-bridge.js','utf8');
const guards=fs.readFileSync('js/core/role-permission-crud-guards.js','utf8');
/* Yetki kataloğunun tek kaynağı app-loader.js içindeki PermissionService'tir (BASE_PERMISSION_CATALOG); role-permission-catalog.js yalnız yansıtır. */
const catalog=fs.readFileSync('js/app-loader.js','utf8');
for(const key of ['people.students.create','people.students.edit','people.students.delete','people.classes.create','people.classes.edit','people.classes.delete']){
  if(!catalog.includes(`['${key}'`))throw new Error(`Missing permission: ${key}`);
}
for(const token of ['people.students.create','people.students.edit','people.students.delete','people.classes.create','people.classes.edit','people.classes.delete']){
  if(!guards.includes(token))throw new Error(`CRUD guard missing: ${token}`);
}
if(!bridge.includes('role-permission-crud-guards.js'))throw new Error('CRUD guard bridge missing');
console.log('granular-crud-permissions: OK');