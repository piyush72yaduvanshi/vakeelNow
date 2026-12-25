import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';

const green = Color(0xff174b43);
const pale = Color(0xffe2eee5);
const paper = Color(0xfff4f6f2);
const gold = Color(0xffedce9a);
const configuredBase = String.fromEnvironment('API_BASE');
String get apiBase => configuredBase.isNotEmpty
    ? configuredBase
    : Platform.isAndroid ? 'http://10.0.2.2:3000' : 'http://127.0.0.1:3000';

class DemoApi {
  final HttpClient _client = HttpClient()..connectionTimeout = const Duration(seconds: 12);
  String? token;
  Future<Map<String, dynamic>> call(String path, {String method = 'GET', Map<String, dynamic>? body}) async {
    final request = await _client.openUrl(method, Uri.parse('$apiBase/api$path'));
    request.headers.set('Accept', 'application/json');
    if (token != null) request.headers.set('Authorization', 'Bearer $token');
    if (body != null) {
      request.headers.contentType = ContentType.json;
      request.write(jsonEncode(body));
    }
    final response = await request.close().timeout(const Duration(seconds: 15));
    final raw = await response.transform(utf8.decoder).join();
    final data = jsonDecode(raw) as Map<String, dynamic>;
    if (response.statusCode >= 400) throw Exception(data['error'] ?? 'Request failed');
    return data;
  }
}

void main() => runApp(const VakeelApp());
class VakeelApp extends StatefulWidget {
  const VakeelApp({super.key});
  @override State<VakeelApp> createState() => _VakeelAppState();
}
class _VakeelAppState extends State<VakeelApp> {
  final api = DemoApi();
  Map<String, dynamic>? user;
  @override Widget build(BuildContext context) => MaterialApp(
    debugShowCheckedModeBanner: false, title: 'VakeelNow',
    theme: ThemeData(useMaterial3: true, colorScheme: ColorScheme.fromSeed(seedColor: green), scaffoldBackgroundColor: paper,
      inputDecorationTheme: InputDecorationTheme(filled: true, fillColor: Colors.white, border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)), contentPadding: const EdgeInsets.all(14))),
    home: user == null ? LoginView(api: api, onLogin: (v) => setState(() => user = v))
      : Workspace(key: ValueKey(user!['id']), api: api, user: user!, logout: () async {
        try { await api.call('/auth/logout', method: 'POST', body: {}); } catch (_) {}
        api.token = null; if(mounted) setState(() => user = null);
      }),
  );
}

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
      widget.onLogin(Map<String,dynamic>.from(data['user'] as Map));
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
    const SizedBox(height:12),Text('Backend: $apiBase',style:const TextStyle(fontSize:12,color:Colors.black54)),const Text('Admin console is on the web. No live legal engagement or payments.')
  ]))));
}
class BrandMark extends StatelessWidget {const BrandMark({super.key});@override Widget build(BuildContext context)=>Container(width:42,height:42,alignment:Alignment.center,decoration:BoxDecoration(color:green,borderRadius:BorderRadius.circular(12)),child:const Text('V',style:TextStyle(color:gold,fontSize:28,fontWeight:FontWeight.bold)));}
String cleanError(Object e)=>e.toString().replaceFirst('Exception: ','');
Widget card(Widget child)=>Card(elevation:0,shape:RoundedRectangleBorder(borderRadius:BorderRadius.circular(16),side:const BorderSide(color:Color(0xffdbe3dd))),child:Padding(padding:const EdgeInsets.all(17),child:child));
Widget tag(String value)=>Container(padding:const EdgeInsets.symmetric(horizontal:10,vertical:5),decoration:BoxDecoration(color:pale,borderRadius:BorderRadius.circular(20)),child:Text(value,style:const TextStyle(color:green,fontWeight:FontWeight.bold,fontSize:12)));
class Workspace extends StatefulWidget {
  final DemoApi api; final Map<String,dynamic> user; final VoidCallback logout;
  const Workspace({super.key,required this.api,required this.user,required this.logout});
  @override State<Workspace> createState()=>_WorkspaceState();
}
class _WorkspaceState extends State<Workspace> {
  int tab=0;bool loading=true;String error='';List requests=[],tickets=[];Map<String,dynamic>? admin;
  bool get client=>widget.user['role']=='client';bool get isAdmin=>widget.user['role']=='admin';
  @override void initState(){super.initState();refresh();}
  Future<void> refresh() async {
    if(mounted)setState((){loading=true;error='';});
    try{
      final ts=await widget.api.call('/tickets');
      if(isAdmin){admin=await widget.api.call('/admin/overview');}
      else{final data=await widget.api.call('/requests');requests=data['requests'] as List;}
      tickets=ts['tickets'] as List;
    }catch(e){error=cleanError(e);}
    finally{if(mounted)setState(()=>loading=false);}
  }
  Future<void> create()async{
    final result=await Navigator.push<bool>(context,MaterialPageRoute(builder:(_)=>CreateRequest(api:widget.api)));
    if(result==true)refresh();
  }
  Future<void> open(Map r)async{await Navigator.push(context,MaterialPageRoute(builder:(_)=>MatterView(api:widget.api,user:widget.user,id:r['id'] as String)));refresh();}
  Future<void> concern()async{
    final text=await prompt(context,'New demo concern','Describe a fictional concern');
    if(text==null||text.trim().length<5)return;
    try{await widget.api.call('/tickets',method:'POST',body:{'category':'Other','body':text});refresh();}catch(e){show(cleanError(e));}
  }
  void show(String s){if(mounted)ScaffoldMessenger.of(context).showSnackBar(SnackBar(content:Text(s)));}
  @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:const Row(children:[BrandMark(),SizedBox(width:10),Text('VakeelNow',style:TextStyle(fontWeight:FontWeight.bold))]),actions:[IconButton(onPressed:refresh,icon:const Icon(Icons.refresh))]),
    bottomNavigationBar:NavigationBar(selectedIndex:tab,onDestinationSelected:(i)=>setState(()=>tab=i),destinations:const [
      NavigationDestination(icon:Icon(Icons.home_outlined),label:'Home'),NavigationDestination(icon:Icon(Icons.folder_outlined),label:'Matters'),NavigationDestination(icon:Icon(Icons.support_agent),label:'Support'),NavigationDestination(icon:Icon(Icons.person_outline),label:'Profile')]),
    floatingActionButton:client&&tab<2?FloatingActionButton.extended(onPressed:create,icon:const Icon(Icons.add),label:const Text('Request')):null,
    body:RefreshIndicator(onRefresh:refresh,child:ListView(padding:const EdgeInsets.fromLTRB(16,16,16,85),children:[
      if(loading)const LinearProgressIndicator(),
      if(error.isNotEmpty)card(Text(error,style:const TextStyle(color:Colors.red))),
      if(tab==0)...[
        Text('Welcome, ${widget.user['name']}',style:const TextStyle(fontSize:29,fontWeight:FontWeight.w600,color:green)),
        Text('${widget.user['office_name']??'Operations'} · Demo workspace'),
        const SizedBox(height:16),
        if(isAdmin&&admin!=null)card(Text('Requests: ${admin!['metrics']['requests']} • Pending verification: ${admin!['metrics']['pending_verification']}\nUse the web admin console for review actions.')),
        if(!isAdmin)Container(padding:const EdgeInsets.all(20),decoration:BoxDecoration(color:green,borderRadius:BorderRadius.circular(20)),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
          Text(client?'Need court-day support?':'Review office requests',style:const TextStyle(color:Colors.white,fontWeight:FontWeight.w600,fontSize:25)),
          const SizedBox(height:10),Text(client?'Send a demo request to your connected office.':'Check conflict and suitability before proposing assistance.',style:const TextStyle(color:Color(0xffdce9e2))),
          const SizedBox(height:14),FilledButton(style:FilledButton.styleFrom(backgroundColor:gold,foregroundColor:green),onPressed:client?create:()=>setState(()=>tab=1),child:Text(client?'Create request':'Office queue'))])),
        const SizedBox(height:16),Text('Recent matters (${requests.length})',style:const TextStyle(fontSize:20,fontWeight:FontWeight.w700)),
        ...requests.take(5).map(requestTile),
        if(requests.isEmpty)card(const Text('No matters yet.')),
      ],
      if(tab==1)...[const Text('All matters',style:TextStyle(fontSize:26,fontWeight:FontWeight.bold)),if(isAdmin)card(const Text('Admin uses the web console to view metadata.')), ...requests.map(requestTile),if(requests.isEmpty&&!isAdmin)card(const Text('No matters yet.'))],
      if(tab==2)...[const Text('Support',style:TextStyle(fontSize:26,fontWeight:FontWeight.bold)),const Text('Use fictional information only.'),if(!isAdmin)FilledButton(onPressed:concern,child:const Text('Raise concern')), ...tickets.map((t)=>card(Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Row(mainAxisAlignment:MainAxisAlignment.spaceBetween,children:[Expanded(child:Text('${t['category']}',style:const TextStyle(fontWeight:FontWeight.bold))),tag('${t['status']}')]),Text('${t['body']}'),if((t['response']??'').toString().isNotEmpty)Text('Resolution: ${t['response']}')])) )],
      if(tab==3)...[const Text('Profile',style:TextStyle(fontSize:26,fontWeight:FontWeight.bold)),card(Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text('${widget.user['name']}',style:const TextStyle(fontSize:20,fontWeight:FontWeight.w700)),Text('${widget.user['email']}'),Text('Role: ${widget.user['role']}'),Text('Office: ${widget.user['office_name']??'Operations'}'),const SizedBox(height:12),OutlinedButton(onPressed:widget.logout,child:const Text('Sign out'))])),card(const Text('Demo privacy: fictional data only. Local API and database. No live legal advice, advertising, payments or guaranteed outcomes.'))]
    ])));
  Widget requestTile(dynamic r)=>card(ListTile(contentPadding:EdgeInsets.zero,onTap:()=>open(r as Map),title:Text('${r['service']}',style:const TextStyle(fontWeight:FontWeight.w700)),subtitle:Text('${r['court']}\n${r['hearing_date']} · ${r['id']}'),trailing:tag('${r['status']}')));
}
class CreateRequest extends StatefulWidget{
  final DemoApi api;const CreateRequest({super.key,required this.api});
  @override State<CreateRequest> createState()=>_CreateRequestState();
}
class _CreateRequestState extends State<CreateRequest>{
  String service='Court-day assistance';bool consent=false,busy=false;String error='';
  final court=TextEditingController(text:'Jhansi District Court');
  final date=TextEditingController(text:DateTime.now().toIso8601String().substring(0,10));
  final note=TextEditingController();
  Future<void> submit()async{
    if(!consent||busy)return;setState(()=>busy=true);
    try{await widget.api.call('/requests',method:'POST',body:{'service':service,'court':court.text,'hearing_date':date.text,'summary':note.text,'consent':consent});if(mounted)Navigator.pop(context,true);}
    catch(e){if(mounted)setState(()=>error=cleanError(e));}finally{if(mounted)setState(()=>busy=false);}
  }
  @override void dispose(){court.dispose();date.dispose();note.dispose();super.dispose();}
  @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:const Text('New request')),body:ListView(padding:const EdgeInsets.all(16),children:[
    const Text('Share essential case context',style:TextStyle(fontSize:25,color:green,fontWeight:FontWeight.w700)),const SizedBox(height:15),
    DropdownButtonFormField<String>(value:service,decoration:const InputDecoration(labelText:'Service'),items:['Court-day assistance','Consultation','Document review'].map((v)=>DropdownMenuItem(value:v,child:Text(v))).toList(),onChanged:(v)=>setState(()=>service=v!)),
    const SizedBox(height:12),TextField(controller:court,decoration:const InputDecoration(labelText:'Court or location')),
    const SizedBox(height:12),TextField(controller:date,readOnly:true,decoration:const InputDecoration(labelText:'Requested date',suffixIcon:Icon(Icons.calendar_today)),onTap:()async{final v=await showDatePicker(context:context,initialDate:DateTime.now(),firstDate:DateTime(2020),lastDate:DateTime(2040));if(v!=null)date.text=v.toIso8601String().substring(0,10);}),
    const SizedBox(height:12),TextField(controller:note,decoration:const InputDecoration(labelText:'Fictional case context'),maxLines:4,maxLength:1200),
    CheckboxListTile(contentPadding:EdgeInsets.zero,value:consent,onChanged:(v)=>setState(()=>consent=v??false),title:const Text('I authorise sharing synthetic details with my connected office.')),
    FilledButton(onPressed:consent&&!busy?submit:null,child:Text(busy?'Sending…':'Send request')),if(error.isNotEmpty)Text(error,style:const TextStyle(color:Colors.red))
  ]));
}

Future<String?> prompt(BuildContext context,String title,String label,{String initial=''}) async{
  final controller=TextEditingController(text:initial);
  final result=await showDialog<String>(context:context,builder:(ctx)=>AlertDialog(title:Text(title),content:TextField(controller:controller,maxLines:4,decoration:InputDecoration(labelText:label)),actions:[TextButton(onPressed:()=>Navigator.pop(ctx),child:const Text('Cancel')),FilledButton(onPressed:()=>Navigator.pop(ctx,controller.text),child:const Text('Continue'))]));
  controller.dispose();return result;
}
class MatterView extends StatefulWidget{
  final DemoApi api;final Map<String,dynamic> user;final String id;const MatterView({super.key,required this.api,required this.user,required this.id});
  @override State<MatterView> createState()=>_MatterViewState();
}
class _MatterViewState extends State<MatterView>{
  Map<String,dynamic>? matter;String error='';bool busy=false;
  bool get client=>widget.user['role']=='client';
  bool get advocate=>widget.user['role']=='advocate';
  @override void initState(){super.initState();refresh();}
  Future<void> refresh()async{
    try{final result=await widget.api.call('/requests/${widget.id}');if(mounted)setState(()=>matter=Map<String,dynamic>.from(result['request'] as Map));}
    catch(e){if(mounted)setState(()=>error=cleanError(e));}
  }
  Future<void> mutate(String path,Map<String,dynamic> data)async{
    if(busy)return;setState((){busy=true;error='';});
    try{final result=await widget.api.call('/requests/${widget.id}/$path',method:'POST',body:data);if(mounted)setState(()=>matter=Map<String,dynamic>.from(result['request'] as Map));}
    catch(e){if(mounted)setState(()=>error=cleanError(e));}finally{if(mounted)setState(()=>busy=false);}
  }
  Future<void> proposal()async{
    final scope=await prompt(context,'Review suitability','Proposed scope (continue confirms demo conflict and suitability review)',initial:'Review hearing context and discuss lawful procedural options.');
    if(scope!=null)mutate('transition',{'status':'proposed','scope':scope,'reviewed':true});
  }
  Future<void> confirmation(String status)async{
    final yes=await showDialog<bool>(context:context,builder:(ctx)=>AlertDialog(title:Text(status=='confirmed'?'Confirm proposed scope?':'Apply demo status?'),content:const Text('This is a fictional workflow only. No real legal engagement or outcome is promised.'),actions:[TextButton(onPressed:()=>Navigator.pop(ctx,false),child:const Text('Cancel')),FilledButton(onPressed:()=>Navigator.pop(ctx,true),child:const Text('Continue'))]));
    if(yes==true)mutate('transition',{'status':status,if(status=='confirmed')'accepted':true});
  }
  Future<void> message()async{final text=await prompt(context,'Demo message','Fictional message');if(text!=null)mutate('messages',{'body':text});}
  Future<void> doc()async{final text=await prompt(context,'Synthetic text document','Fictional content only',initial:'Fictional hearing note for the demo.');if(text!=null)mutate('documents',{'name':'synthetic-note.txt','content':text,'synthetic':true});}
  Future<void> viewDoc(dynamic d)async{try{final result=await widget.api.call('/requests/${widget.id}/documents/${d['id']}');if(mounted)showDialog(context:context,builder:(ctx)=>AlertDialog(title:Text('${d['name']}'),content:SingleChildScrollView(child:Text('${result['document']['content']}')),actions:[TextButton(onPressed:()=>Navigator.pop(ctx),child:const Text('Close'))]));}catch(e){if(mounted)setState(()=>error=cleanError(e));}}
  @override Widget build(BuildContext context){
    final r=matter;final st=r?['status'];final closed=['completed','cancelled','declined'].contains(st);
    return Scaffold(appBar:AppBar(title:const Text('Matter workspace'),actions:[IconButton(onPressed:refresh,icon:const Icon(Icons.refresh))]),body:ListView(padding:const EdgeInsets.all(16),children:[
      if(error.isNotEmpty)Text(error,style:const TextStyle(color:Colors.red)),
      if(r==null&&error.isEmpty)const Center(child:CircularProgressIndicator()),
      if(r!=null)...[
        Row(crossAxisAlignment:CrossAxisAlignment.start,children:[Expanded(child:Text('${r['service']}',style:const TextStyle(fontSize:27,fontWeight:FontWeight.bold,color:green))),tag('$st')]),
        Text('${r['id']} · ${r['court']} · ${r['hearing_date']}'),
        card(Column(crossAxisAlignment:CrossAxisAlignment.start,children:[const Text('Request context',style:TextStyle(fontWeight:FontWeight.bold,fontSize:17)),Text('${r['summary']}'),if((r['scope']??'').toString().isNotEmpty)...[const Divider(),const Text('Proposed scope',style:TextStyle(fontWeight:FontWeight.bold)),Text('${r['scope']}')]])),
        if(advocate&&st=='submitted')...[FilledButton(onPressed:busy?null:proposal,child:const Text('Review and propose scope')),OutlinedButton(onPressed:busy?null:()=>confirmation('declined'),child:const Text('Decline request'))],
        if(client&&st=='proposed')FilledButton(onPressed:busy?null:()=>confirmation('confirmed'),child:const Text('Confirm scope')),
        if(client&&['submitted','proposed'].contains(st))OutlinedButton(onPressed:busy?null:()=>confirmation('cancelled'),child:const Text('Cancel request')),
        if(advocate&&st=='confirmed')FilledButton(onPressed:busy?null:()=>confirmation('completed'),child:const Text('Record completion')),
        const SizedBox(height:10),const Text('Activity',style:TextStyle(fontWeight:FontWeight.bold,fontSize:19)),
        ...((r['events'] as List).map((e)=>ListTile(contentPadding:EdgeInsets.zero,leading:const Icon(Icons.check_circle_outline,color:green),title:Text('${e['detail']}'),subtitle:Text('${e['actor_name']}')))),
        const Text('Messages',style:TextStyle(fontWeight:FontWeight.bold,fontSize:19)),
        ...((r['messages'] as List).map((m)=>card(Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text('${m['actor_name']}',style:const TextStyle(fontWeight:FontWeight.bold)),Text('${m['body']}')])))),
        if(!closed)OutlinedButton(onPressed:busy?null:message,child:const Text('Send demo message')),
        const Text('Demo documents',style:TextStyle(fontWeight:FontWeight.bold,fontSize:19)),
        ...((r['documents'] as List).map((d)=>ListTile(leading:const Icon(Icons.description_outlined),title:Text('${d['name']}'),subtitle:Text('${d['size']} bytes'),onTap:()=>viewDoc(d)))),
        if(client&&!closed)OutlinedButton(onPressed:busy?null:doc,child:const Text('Add synthetic text document')),
        const SizedBox(height:15),const Text('Private demo only. No actual payments or legal advice.',style:TextStyle(color:Colors.black54))
      ]
    ]));
  }
}
