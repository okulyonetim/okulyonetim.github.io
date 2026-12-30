const fs=require('fs');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,setDoc,getDoc,updateDoc,deleteDoc,collection,query,where,getDocs}=require('firebase/firestore');
async function main(){
  const env=await initializeTestEnvironment({projectId:'demo-okul-rules',firestore:{rules:fs.readFileSync('firestore.rules','utf8')}});
  try{
    await env.clearFirestore();
    const a=env.authenticatedContext('ogrA').firestore(),b=env.authenticatedContext('ogrB').firestore(),tahta=env.unauthenticatedContext().firestore();
    const d=x=>doc(x,'oy_tahta','K7M4PX');
    await assertSucceeds(getDoc(d(tahta)));                                             // tahta kaydı beklerken yok
    await assertFails(setDoc(d(tahta),{sahipUid:'ogrA'}));
    await assertFails(setDoc(d(b),{sahipUid:'ogrA'}));
    await assertFails(setDoc(doc(a,'oy_tahta','kisa'),{sahipUid:'ogrA'}));
    await assertSucceeds(setDoc(d(a),{sahipUid:'ogrA',ogeler:[],acik:''}));
    await assertSucceeds(getDoc(d(tahta)));
    await assertFails(getDocs(collection(tahta,'oy_tahta')));
    await assertFails(getDocs(collection(b,'oy_tahta')));
    await assertSucceeds(getDocs(query(collection(a,'oy_tahta'),where('sahipUid','==','ogrA'))));
    await assertSucceeds(updateDoc(d(tahta),{tahta:{a:'x',s:2,t:8,p:false,k:''}}));
    await assertSucceeds(updateDoc(d(tahta),{tahta:{b:true}}));
    await assertFails(updateDoc(d(tahta),{tahta:{a:'x'.repeat(80)}}));
    await assertFails(updateDoc(d(tahta),{tahta:{baska:1}}));
    await assertFails(updateDoc(d(tahta),{ogeler:[{url:'https://kotu.example'}]}));
    await assertFails(updateDoc(d(b),{acik:'x'}));
    await assertSucceeds(updateDoc(d(a),{acik:'x'}));
    await assertFails(updateDoc(d(a),{sahipUid:'ogrB'}));
    await assertFails(deleteDoc(d(tahta)));await assertFails(deleteDoc(d(b)));await assertSucceeds(deleteDoc(d(a)));
    console.log('Tahta kural testleri geçti.');
  }finally{await env.cleanup()}
}
main().catch(e=>{console.error(e);process.exit(1)});
