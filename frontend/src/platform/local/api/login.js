async function login(email,password){me=(await api('/auth/login',{method:'POST',body:{email,password}})).user;await navigate(me.role==='admin'?'admin':'home');flash('Signed in to demo.')}
