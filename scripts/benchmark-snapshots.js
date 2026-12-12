const {AppController}=require(process.cwd()+'/src/app/controller');
(async()=>{
 const c=new AppController();
 for(let i=0;i<100;i++)await c.saveSettings({ICOM_PASSWORD:'bad'+i}).catch(()=>{});
 for(let i=0;i<6;i++){
 const start=performance.now();
 for(let j=0;j<100;j++)c.getState();
 console.log((performance.now()-start).toFixed(2));
 }
})();
