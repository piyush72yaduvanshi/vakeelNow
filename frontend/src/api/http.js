async function sendApi(path,{method='GET',body,headers={},onUnauthorized}={}){
 const response=await fetch('/api'+path,{method,credentials:'same-origin',headers:{...(body?{'Content-Type':'application/json'}:{}),...headers},body:body?JSON.stringify(body):undefined});
 const data=await response.json();
 if(!response.ok){if(response.status===401&&me)onUnauthorized();throw Error(data.error||'Request failed.')}
 return data;
}
