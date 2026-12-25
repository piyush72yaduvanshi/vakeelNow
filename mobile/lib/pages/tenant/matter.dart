part of '../../main.dart';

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
