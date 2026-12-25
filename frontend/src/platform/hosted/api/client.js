async function api(path,options={}){
 const role=sessionStorage.getItem('vn-demo-role');
 return sendApi(path,{...options,headers:role?{'X-Demo-Role':role}:{},onUnauthorized:()=>{me=null;sessionStorage.removeItem('vn-demo-role');render()}});
}
