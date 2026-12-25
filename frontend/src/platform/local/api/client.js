async function api(path,options={}){
 return sendApi(path,{...options,onUnauthorized:()=>{me=null;render()}});
}
