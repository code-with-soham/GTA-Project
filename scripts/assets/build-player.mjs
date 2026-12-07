import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { encodePlayerGLB } from './glb-writer.mjs';

const file = path => fileURLToPath(new URL(path,import.meta.url));
const registration = JSON.parse(fs.readFileSync(file('./head-registration.json'),'utf8'));
const bones = [];
function bone(name,parent,x,y,z = 0) { bones.push({name,parent,position:[x,y,z]}); }
bone('Pelvis',null,0,.93); bone('Spine','Pelvis',0,1.04); bone('Chest','Spine',0,1.29);
bone('Neck','Chest',0,1.50); bone('Head','Neck',0,1.545);
for (const side of [-1,1]) {
  const s = side === 1 ? 'L':'R';
  bone('Arm'+s,'Chest',side*.202,1.463);
  bone('Forearm'+s,'Arm'+s,side*.244,1.205);
  bone('Hand'+s,'Forearm'+s,side*.249,.984);
  bone('Thigh'+s,'Pelvis',side*.096,.925);
  bone('Shin'+s,'Thigh'+s,side*.103,.505,-.005);
  bone('Foot'+s,'Shin'+s,side*.104,.101);
}
const materials = [];
function mat(name,rgb,roughness=0.75,metallic=0) {
  // glTF factors use linear values. Convert the supplied sRGB colour first.
  const linear = rgb.map(v => Math.pow((v/255+.055)/1.055,2.4));
  return materials.push({name,pbrMetallicRoughness:{baseColorFactor:[...linear,1],metallicFactor:metallic,roughnessFactor:roughness},doubleSided:true})-1;
}
const face = mat('Portrait albedo',[255,255,255],.86);
materials[face].pbrMetallicRoughness.baseColorTexture = {index:0};
const skin = mat('Skin',[176,123,94],.83),shirt = mat('White cotton',[239,241,242],.93);
const cuff = mat('Pressed cotton',[217,222,228],.88),pants = mat('Black twill',[35,38,46],.94);
const leather = mat('Polished black shoes',[32,30,32],.38),belt = mat('Brown leather belt',[75,48,37],.62);
const steel = mat('Steel',[163,163,164],.28,.72),dark = mat('Buttons and watch',[31,32,37],.5);
const meshes = [{name:'Body',parts:[]},{name:'Backpack',parts:[]}];
let mesh = meshes[0];
function partFor(material) {
  let p = mesh.parts.find(p=>p.material===material);
  if (!p) { p = {material,position:[],normal:[],uv:[],joints:[],weights:[],index:[]}; mesh.parts.push(p); }
  return p;
}
function vertex(p,point,uv,joint) {
  const [first,second,weight] = Array.isArray(joint) ? joint : [joint,joint,0];
  const a=bones.findIndex(b=>b.name===first), b=bones.findIndex(b=>b.name===second);
  if (a<0 || b<0) throw Error('Unknown joint '+joint);
  const index=p.position.length/3;
  p.position.push(...point); p.uv.push(...uv); p.normal.push(0,0,0);
  p.joints.push(a,weight > 0 ? b : 0,0,0); p.weights.push(1-weight,weight,0,0);
  return index;
}
/** Each row specifies [y, horizontal radius, depth radius, center x, center z, joint]. */
function rings(material, rows, joint, segments=20, deform) {
  const p=partFor(material), offset=p.position.length/3;
  for(let r=0;r<rows.length;r++) {
    const [y,rx,rz,cx=0,cz=0,j=joint] = rows[r];
    for(let i=0;i<=segments;i++) {
      const u=i/segments, angle=(u-.5)*Math.PI*2;
      const pt=[cx+rx*Math.sin(angle),y,cz-rz*Math.cos(angle)];
      let v=1-r/(rows.length-1);
      if(deform) v=deform(pt,angle,r)??v;
      vertex(p,pt,[u,v],j);
    }
  }
  for(let r=0;r<rows.length-1;r++) for(let i=0;i<segments;i++) {
    const a=offset+r*(segments+1)+i,b=a+segments+1;
    p.index.push(a,b,a+1, a+1,b,b+1);
  }
}
function egg(material,joint,x,y,z,rx,ry,rz,segments=14) {
  const rows=[];
  for(let k=0;k<=8;k++){
    const t=-Math.PI/2+k*Math.PI/8, c=Math.max(.001,Math.cos(t));
    rows.push([y+ry*Math.sin(t),rx*c,rz*c,x,z]);
  }
  rings(material,rows,joint,segments);
}
function panel(material,joint,points) {
  const p=partFor(material),start=p.position.length/3;
  points.forEach((pt,i)=>vertex(p,pt,[i%2,Math.floor(i/2)],joint));
  for(let i=1;i<points.length-1;i++)p.index.push(start,start+i,start+i+1);
}
const headRows=registration.rings.toReversed().map(([yp,,,rx,rz,cz]) =>
  [1.548+(501-yp)*.001205,rx,rz,0,cz]);
rings(face,headRows,'Head',64,(point,angle,r)=>{
  const yp=registration.rings[registration.rings.length-1-r][0];
  const gaussian=(y,sy,a,sa)=>Math.exp(-((yp-y)**2)/(2*sy**2)-((angle-a)**2)/(2*sa**2));
  const nose=.029*gaussian(426,9,0,.17)+.014*gaussian(406,17,0,.085);
  const lips=.004*gaussian(450,4,0,.26);
  const eyeSocket=.004*(gaussian(396,4,.44,.16)+gaussian(396,4,-.44,.16));
  point[2]-=nose+lips-eyeSocket;
  return (yp-291)/210;
});
for(const sign of [-1,1])egg(skin,'Head',sign*.087,1.664,.002,.014,.025,.016);
rings(skin,[[1.461,.058,.058],[1.49,.066,.063],[1.568,.052,.06],[1.596,.047,.055]],'Neck');
rings(shirt,[[.938,.157,.105,0,0,'Pelvis'],[.967,.168,.119,0,.004,'Pelvis'],[1.009,.161,.116,0,.005,['Pelvis','Spine',.6]],[1.06,.169,.125,0,.005,'Spine'],[1.115,.161,.116,0,0,'Spine'],[1.18,.178,.119,0,-.004,['Spine','Chest',.45]],[1.28,.189,.136,0,-.004,'Chest'],[1.365,.205,.134,0,0,'Chest'],[1.437,.215,.111,0,.006,'Chest'],[1.467,.18,.092,0,.007,'Chest'],[1.486,.07,.063,0,0,'Chest']], 'Chest',28);
rings(cuff,[[1.45,.091,.083],[1.502,.082,.070],[1.527,.065,.064]],'Chest');
for(const sign of [-1,1]){
  panel(shirt,'Chest',[[.004*sign,1.473,-.08],[.079*sign,1.511,-.054],[.105*sign,1.451,-.083],[.073*sign,1.409,-.12]]);
}
for(const [y,z] of [[1.396,-.124],[1.317,-.143],[1.236,-.135],[1.158,-.124],[1.077,-.121]]) {
  egg(dark,y<1.19?'Spine':'Chest',0,y,z,.005,.005,.002,10);
}
panel(cuff,'Chest',[[.069,1.361,-.128],[.136,1.359,-.102],[.132,1.296,-.108],[.09,1.289,-.13],[.064,1.305,-.136]]);
rings(pants,[[.838,.129,.10],[.879,.16,.119],[.929,.167,.12],[.964,.16,.115]],'Pelvis',24);
rings(belt,[[.944,.164,.118],[.951,.17,.122],[.985,.167,.118],[.991,.160,.113]],'Pelvis',28);
panel(steel,'Pelvis',[[-.024,.98,-.121],[.024,.98,-.121],[.024,.953,-.124],[-.024,.953,-.124]]);
panel(belt,'Pelvis',[[-.018,.974,-.123],[.018,.974,-.123],[.018,.959,-.125],[-.018,.959,-.125]]);
for(const sign of [-1,1]){
  const s=sign===1?'L':'R', A='Arm'+s, E='Forearm'+s, H='Hand'+s,T='Thigh'+s,K='Shin'+s,F='Foot'+s;
  rings(shirt,[[1.108,.046,.051,sign*.246,-.012,E],[1.132,.049,.055,sign*.245,-.008,E],[1.182,.055,.061,sign*.241,0,E],[1.218,.05,.057,sign*.24,0,[A,E,.5]],[1.26,.063,.064,sign*.241,0,A],[1.344,.066,.076,sign*.235,0,A],[1.414,.075,.078,sign*.215,0,A],[1.457,.065,.071,sign*.2,0,A],[1.477,.035,.048,sign*.193,0,A]],A,16);
  rings(cuff,[[1.111,.048,.05,sign*.247,-.012],[1.12,.053,.056,sign*.247,-.012],[1.141,.051,.055,sign*.246,-.009],[1.15,.052,.055,sign*.246,-.009]],E,18);
  rings(skin,[[.978,.026,.030,sign*.249,-.024],[1.004,.03,.034,sign*.249,-.024],[1.073,.040,.045,sign*.247,-.017],[1.138,.044,.047,sign*.247,-.009]],E,16);
  egg(skin,H,sign*.25,.939,-.028,.031,.06,.026);
  egg(skin,H,sign*.227,.95,-.042,.013,.029,.014);
  if(sign===1){
    rings(dark,[[.991,.033,.034,sign*.249,-.024],[1.01,.033,.035,sign*.249,-.024]],E);
    egg(dark,E,sign*.275,1.001,-.026,.01,.018,.017);
  }
  rings(pants,[[.099,.055,.064,sign*.103,.006,K],[.111,.061,.068,sign*.106,.009,K],[.15,.056,.065,sign*.103,.008,K],[.19,.061,.067,sign*.102,.003,K],[.24,.055,.064,sign*.10,.003,K],[.367,.062,.068,sign*.103,.006,K],[.46,.056,.069,sign*.104,-.002,K],[.509,.059,.073,sign*.103,-.011,[T,K,.52]],[.548,.063,.071,sign*.103,-.005,T],[.64,.071,.082,sign*.105,.004,T],[.81,.083,.105,sign*.096,.006,T],[.9,.08,.107,sign*.092,.002,T]],T,18);
  rings(leather,[[.015,.063,.133,sign*.104,-.048],[.027,.068,.145,sign*.104,-.05],[.044,.065,.145,sign*.104,-.049],[.067,.061,.123,sign*.104,-.038],[.09,.052,.082,sign*.104,-.004],[.121,.048,.06,sign*.104,.004]],F,20);
}
mesh=meshes[1];
egg(dark,'Chest',0,1.235,.153,.145,.201,.075,18);
for(const sign of [-1,1]){
  panel(dark,'Chest',[[sign*.105,1.455,-.101],[sign*.142,1.455,-.089],[sign*.181,1.204,-.046],[sign*.155,1.191,-.063]]);
  panel(dark,'Chest',[[sign*.105,1.455,-.101],[sign*.142,1.455,-.089],[sign*.134,1.455,.112],[sign*.094,1.449,.13]]);
}
for(const {parts} of meshes) for(const p of parts){
  for(let i=0;i<p.index.length;i+=3){
    const [a,b,c]=p.index.slice(i,i+3).map(v=>v*3),v=p.position;
    const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2];
    const X=v[c]-v[a],Y=v[c+1]-v[a+1],Z=v[c+2]-v[a+2];
    for(const j of [a,b,c]){p.normal[j]+=y*Z-z*Y;p.normal[j+1]+=z*X-x*Z;p.normal[j+2]+=x*Y-y*X;}
  }
  for(let i=0;i<p.normal.length;i+=3){
    const len=Math.hypot(...p.normal.slice(i,i+3))||1;
    for(let j=0;j<3;j++)p.normal[i+j]/=len;
  }
}
const atlas=fs.readFileSync(file('../../reference/character/head-atlas.baked.jpg'));
const glb=encodePlayerGLB({bones,meshes,materials,atlas});
fs.writeFileSync(file('../../public/assets/characters/player.glb'),glb);
console.log('Generated player.glb ('+glb.length+' bytes, '+bones.length+' joints).');

