part of '../../main.dart';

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
        const SizedBox(height:16),
        if(widget.user['role']!='advocate'||widget.user['verified']==true)card(ListTile(leading:const Icon(Icons.chat_bubble_outline),title:const Text('Workspace assistant'),subtitle:const Text('Approved fictional workflow guidance'),onTap:()=>Navigator.push(context,MaterialPageRoute(builder:(_)=>AssistantScreen(api:widget.api))))),
        if(widget.user['role']=='advocate'&&widget.user['verified']==true)card(ListTile(leading:const Icon(Icons.view_kanban_outlined),title:const Text('Matter workboard'),subtitle:const Text('Track tasks and priorities'),onTap:()=>Navigator.push(context,MaterialPageRoute(builder:(_)=>WorkboardScreen(api:widget.api))))),
        const SizedBox(height:16),Text('Recent matters (${requests.length})',style:const TextStyle(fontSize:20,fontWeight:FontWeight.w700)),
        ...requests.take(5).map(requestTile),
        if(requests.isEmpty)card(const Text('No matters yet.')),
      ],
      if(tab==1)...[const Text('All matters',style:TextStyle(fontSize:26,fontWeight:FontWeight.bold)),if(isAdmin)card(const Text('Admin uses the web console to view metadata.')), ...requests.map(requestTile),if(requests.isEmpty&&!isAdmin)card(const Text('No matters yet.'))],
      if(tab==2)...[const Text('Support',style:TextStyle(fontSize:26,fontWeight:FontWeight.bold)),const Text('Use fictional information only.'),if(!isAdmin)FilledButton(onPressed:concern,child:const Text('Raise concern')), ...tickets.map((t)=>card(Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Row(mainAxisAlignment:MainAxisAlignment.spaceBetween,children:[Expanded(child:Text('${t['category']}',style:const TextStyle(fontWeight:FontWeight.bold))),tag('${t['status']}')]),Text('${t['body']}'),if((t['response']??'').toString().isNotEmpty)Text('Resolution: ${t['response']}')])) )],
      if(tab==3)...[const Text('Profile',style:TextStyle(fontSize:26,fontWeight:FontWeight.bold)),card(Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text('${widget.user['name']}',style:const TextStyle(fontSize:20,fontWeight:FontWeight.w700)),Text('${widget.user['email']}'),Text('Role: ${widget.user['role']}'),Text('Office: ${widget.user['office_name']??'Operations'}'),const SizedBox(height:12),OutlinedButton(onPressed:widget.logout,child:const Text('Sign out'))])),card(const Text('Demo privacy: fictional data only. Fictional workspace only. Offline preview changes are temporary. No live legal advice, advertising, payments or guaranteed outcomes.'))]
    ])));
  Widget requestTile(dynamic r)=>card(ListTile(contentPadding:EdgeInsets.zero,onTap:()=>open(r as Map),title:Text('${r['service']}',style:const TextStyle(fontWeight:FontWeight.w700)),subtitle:Text('${r['court']}\n${r['hearing_date']} · ${r['id']}'),trailing:tag('${r['status']}')));
}
