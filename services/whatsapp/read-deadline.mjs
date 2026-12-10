import { readGroupPhones } from './analyze.mjs';

// A manual verification always reads WhatsApp again, even with a recent cache.
// Inspection mode can only display the saved snapshot and never opens a socket.
export async function verificationSnapshot({inspectionOnly,target,cached,sock,readRoster}) {
  const [metadata,roster]=await Promise.all([
    inspectionOnly ? {id:target,subject:cached?.report.whatsapp,participants:[]} : readDeadline(sock.groupMetadata(target)),
    readDeadline(readRoster(true)),
  ]);
  const reading=inspectionOnly ? cached?.reading : await readDeadline(readGroupPhones(sock,metadata));
  if(!reading) throw new Error('No hay lectura guardada para revisar');
  return {metadata,roster,reading,readingAt:inspectionOnly ? Date.parse(cached?.report.whatsappAt || cached?.report.fecha || '') : Date.now()};
}

export async function readDeadline(promise,ms=12000) {
  let timer;
  try {return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('La lectura tardó demasiado. No se aplicó ningún cambio; vuelve a verificar.')),ms);})]);}
  finally {clearTimeout(timer);}
}
