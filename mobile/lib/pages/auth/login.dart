part of '../../main.dart';

class LoginView extends StatefulWidget {
  final DemoApi api; final ValueChanged<Map<String,dynamic>> onLogin;
  const LoginView({super.key, required this.api, required this.onLogin});
  @override State<LoginView> createState()=>_LoginViewState();
}
class _LoginViewState extends State<LoginView> {
  final email=TextEditingController(text:'client@vakeelnow.demo');
  final password=TextEditingController(text:'DemoOnly@123');
  bool busy=false; String error='';
  Future<void> signIn([String? account]) async {
    if(busy)return;
    setState(() {busy=true;error='';});
    try{
      final data=await widget.api.call('/auth/login',method:'POST',body:{'email':account??email.text.trim(),'password':account==null?password.text:'DemoOnly@123'});
      widget.api.token=data['token'] as String;
      if(mounted)widget.onLogin(Map<String,dynamic>.from(data['user'] as Map));
    }catch(e){if(mounted)setState(()=>error=cleanError(e));}
    finally{if(mounted)setState(()=>busy=false);}
  }
  @override void dispose(){email.dispose();password.dispose();super.dispose();}
  @override Widget build(BuildContext context)=>Scaffold(body:SafeArea(child:SingleChildScrollView(padding:const EdgeInsets.all(20),child:Column(crossAxisAlignment:CrossAxisAlignment.stretch,children:[
    const Row(children:[BrandMark(),SizedBox(width:12),Text('VakeelNow',style:TextStyle(fontSize:28,fontWeight:FontWeight.bold,color:green))]),
    const SizedBox(height:24),Container(padding:const EdgeInsets.all(24),decoration:BoxDecoration(color:green,borderRadius:BorderRadius.circular(22)),child:const Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
      Text('Legal help, when you need to stay connected.',style:TextStyle(fontSize:33,fontWeight:FontWeight.w500,color:Colors.white,height:1.15)),SizedBox(height:15),Text('Private client and legal office workspace. Synthetic demo only.',style:TextStyle(color:Color(0xffdce9e2))) ])),
    const SizedBox(height:24),const Text('Sign in',style:TextStyle(fontSize:24,fontWeight:FontWeight.w700)),const SizedBox(height:10),
    TextField(controller:email,decoration:const InputDecoration(labelText:'Demo email'),keyboardType:TextInputType.emailAddress),
    const SizedBox(height:12),TextField(controller:password,obscureText:true,decoration:const InputDecoration(labelText:'Password')),
    const SizedBox(height:12),FilledButton(onPressed:busy?null:()=>signIn(),child:Text(busy?'Signing in…':'Sign in')),
    OutlinedButton(onPressed:busy?null:()=>signIn('client@vakeelnow.demo'),child:const Text('Try customer app')),
    OutlinedButton(onPressed:busy?null:()=>signIn('advocate@vakeelnow.demo'),child:const Text('Try advocate app')),
    if(error.isNotEmpty)Text(error,style:const TextStyle(color:Colors.red)),
    const SizedBox(height:12),Text(offlineMode?'Offline preview · changes reset when the app restarts':'Connected synthetic demo',style:const TextStyle(fontSize:12,color:Colors.black54)),const Text('Admin console is on the web. No live legal engagement or payments.')
  ]))));
}
