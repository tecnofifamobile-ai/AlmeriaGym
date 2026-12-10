import sharp from "sharp";
import {mkdir,writeFile} from 'node:fs/promises';

// Recursos originales proporcionados por Responsable: opaco para instalación y transparente para la interfaz.
const fuente = "public/pwa-logo-square.png";
const marca = "public/brand/acrostella-mark.png";
await mkdir('public/brand',{recursive:true});
const opaco=tamano=>sharp(fuente).flatten({background:'#ffffff'})
  .resize(tamano,tamano,{fit:'contain',background:'#ffffff'}).removeAlpha().png({compressionLevel:9});
for (const [archivo, tamano] of [
  ["pwa-icon-v3-192.png", 192],
  ["pwa-icon-v3-512.png", 512],
  ["pwa-apple-v3.png", 180],
  ["icon-192x192.png",192],
  ["icon-512x512.png",512],
]) {
  await opaco(tamano).toFile(`public/${archivo}`);
}

// El segundo original conserva su transparencia; no se recorta ni se le añade un fondo.
await sharp(marca).resize(192,192).png({compressionLevel:9}).toFile('public/brand/acrostella-mark-192.png');
await sharp(marca).resize(512,512,{fit:'contain',background:'#00000000'}).png({compressionLevel:9}).toFile('public/logo.png');
const tamanosFavicon=[16,32,48,64];
const imagenes=await Promise.all(tamanosFavicon.map(tamano=>sharp(marca).resize(tamano,tamano).png().toBuffer()));
for(const tamano of [32,64]) await writeFile(`public/brand/favicon-v3-${tamano}.png`,imagenes[tamanosFavicon.indexOf(tamano)]);
// ICO multirresolución con las mismas imágenes PNG transparentes, sin dependencias adicionales.
const cabecera=Buffer.alloc(6+16*imagenes.length);
cabecera.writeUInt16LE(1,2);cabecera.writeUInt16LE(imagenes.length,4);
let offset=cabecera.length;
imagenes.forEach((bytes,i)=>{
  const entrada=6+16*i;cabecera[entrada]=tamanosFavicon[i];cabecera[entrada+1]=tamanosFavicon[i];
  cabecera.writeUInt16LE(1,entrada+4);cabecera.writeUInt16LE(32,entrada+6);
  cabecera.writeUInt32LE(bytes.length,entrada+8);cabecera.writeUInt32LE(offset,entrada+12);offset+=bytes.length;
});
const ico=Buffer.concat([cabecera,...imagenes]);
await writeFile('src/app/favicon.ico',ico);await writeFile('public/favicon.ico',ico);

await opaco(1024).toFile('mobile/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');
for(const [densidad,escala] of [['mdpi',1],['hdpi',1.5],['xhdpi',2],['xxhdpi',3],['xxxhdpi',4]]) {
  const carpeta=`mobile/android/app/src/main/res/mipmap-${densidad}`;
  await mkdir(carpeta,{recursive:true});
  await opaco(48*escala).toFile(`${carpeta}/ic_launcher.png`);
  await opaco(48*escala).toFile(`${carpeta}/ic_launcher_round.png`);
  // Android: capa de 108 dp con el icono en los 72 dp centrales, sin cortar el diseño.
  const centro=await opaco(72*escala).toBuffer();
  await sharp({create:{width:108*escala,height:108*escala,channels:4,background:'#00000000'}})
    .composite([{input:centro,left:18*escala,top:18*escala}]).png({compressionLevel:9}).toFile(`${carpeta}/ic_launcher_foreground.png`);
}
console.log('Iconos de instalación v3, favicon transparente y recursos de Android/iOS actualizados.');
