part of '../../main.dart';

class StagingWorkspace extends StatefulWidget {
  const StagingWorkspace({super.key});
  @override State<StagingWorkspace> createState() => _StagingWorkspaceState();
}
class _StagingWorkspaceState extends State<StagingWorkspace> {
  final office = TextEditingController(), token = TextEditingController(), question = TextEditingController();
  StagingApi? api;
  Map<String,dynamic>? identity;
  List<dynamic> items = [];
  String tab = 'activity', error = '', answer = '';
  bool busy = false;
  final paths = const {'activity':'/v1/activity','requests':'/v1/requests','workboard':'/v1/tasks','documents':'/v1/documents','support':'/v1/support/tickets'};
  final keys = const {'activity':'activity','requests':'requests','workboard':'tasks','documents':'documents','support':'tickets'};
  @override void dispose(){api?.close();office.dispose();token.dispose();question.dispose();super.dispose();}
  Future<void> connect() async {
    setState((){busy=true;error='';});
    StagingApi? candidate;
    try {
      candidate=StagingApi(stagingBase,office.text.trim(),token.text);
      token.clear();
      final value=await candidate.call('/v1/me');
      if(value['mode']!='synthetic-staging')throw StateError('Only synthetic staging is supported.');
      if(!mounted){candidate.close();return;}
      setState((){api=candidate;identity=value;tab='activity';});
      await load();
    }catch(e){candidate?.close();if(mounted)setState(()=>error='Unable to connect to authorized synthetic staging.');}
    finally{if(mounted)setState(()=>busy=false);}
  }
  Future<void> load() async {
    final client=api, current=tab;
    if(client==null)return;
    setState((){busy=true;error='';items=[];answer='';});
    try {
      if(current=='assistant')return;
      final result=await client.call(paths[current]!);
      if(mounted&&api==client&&tab==current)setState(()=>items=(result[keys[current]] as List<dynamic>?)??[]);
    }catch(e){if(mounted&&api==client)setState(()=>error='Unable to load section. Reconnect if the session expired.');}
    finally{if(mounted&&api==client)setState(()=>busy=false);}
  }
  Future<void> ask() async {
    final client=api;if(client==null||question.text.trim().length<3)return;
    setState((){busy=true;error='';answer='';});
    try{
      final result=await client.call('/v1/assistant/query',method:'POST',body:{'scope':'workspace','question':question.text.trim(),'syntheticOnly':true});
      if(mounted&&api==client)setState(()=>answer='${result['answer']}');
    }catch(e){if(mounted&&api==client)setState(()=>error='Assistant unavailable.');}
    finally{if(mounted&&api==client)setState(()=>busy=false);}
  }
  Future<void> detail(Map<String,dynamic> item) async {
    final client=api, current=tab;if(client==null)return;
    setState((){busy=true;error='';});
    try{
      Map<String,dynamic> result;
      if(current=='documents'){result=await client.call('/v1/documents/${item['id']}');}
      else if(identity?['role']=='operator'){result=await client.call('/v1/admin/requests/${item['id']}/audit');}
      else {result=await client.call('/v1/requests/${item['id']}');}
      if(!mounted||api!=client)return;
      final text=current=='documents'?'${result['document']['passage']}':identity?['role']=='operator'?
        (result['events'] as List<dynamic>).map((e)=>'${e['kind']} · ${e['created_at']}').join('\n'):
        '${result['request']['status']}\n${result['request']['summary']}';
      await showDialog<void>(context:context,builder:(context)=>AlertDialog(title:const Text('Fictional details'),content:SingleChildScrollView(child:Text(text)),actions:[TextButton(onPressed:()=>Navigator.pop(context),child:const Text('Close'))]));
    }catch(e){if(mounted&&api==client)setState(()=>error='Details unavailable.');}
    finally{if(mounted&&api==client)setState(()=>busy=false);}
  }
  void disconnect(){api?.close();setState((){api=null;identity=null;items=[];answer='';error='';busy=false;token.clear();question.clear();});}
  @override Widget build(BuildContext context){
    final caps=(identity?['capabilities'] as Map<String,dynamic>?)??{};
    final sections=['activity','requests','workboard','documents','assistant','support'].where((s)=>caps[s]==true).toList();
    return Scaffold(appBar:AppBar(title:const Text('Private staging'),actions:[if(identity!=null)IconButton(tooltip:'Disconnect',onPressed:disconnect,icon:const Icon(Icons.logout))]),
      body:ListView(padding:const EdgeInsets.all(20),children:[
        const Card(child:Padding(padding:EdgeInsets.all(14),child:Text('Fictional data only. Use an approved short-lived staging session.'))),
        if(identity==null)...[
          TextField(controller:office,decoration:const InputDecoration(labelText:'Office UUID'),autocorrect:false),
          const SizedBox(height:12),
          TextField(controller:token,decoration:const InputDecoration(labelText:'Staging access token'),obscureText:true,autocorrect:false,enableSuggestions:false),
          const SizedBox(height:12),FilledButton(onPressed:busy?null:connect,child:const Text('Connect'))
        ]else...[
          Text('${identity!['role']} · ${identity!['officeId']}'),
          Wrap(spacing:8,children:sections.map((s)=>ChoiceChip(label:Text(s),selected:tab==s,onSelected:busy?null:(_){setState(()=>tab=s);load();})).toList()),
          OutlinedButton(onPressed:busy?null:load,child:const Text('Refresh')),
          if(tab=='assistant')...[
            TextField(controller:question,decoration:const InputDecoration(labelText:'Fictional workspace question'),maxLength:500),
            FilledButton(onPressed:busy?null:ask,child:const Text('Ask')),Text(answer)
          ],
          if(!busy&&items.isEmpty&&tab!='assistant')const Text('No items.'),
          ...items.whereType<Map<String,dynamic>>().map((item)=>Card(child:ListTile(
            title:Text('${item['title']??item['service']??item['category']??item['event']??''}'),
            subtitle:Text('${item['body']??item['status']??item['created_at']??''}'),
            onTap:!busy&&['documents','requests'].contains(tab)?()=>detail(item):null)))
        ],
        if(busy)const LinearProgressIndicator(),
        if(error.isNotEmpty)Text(error,style:TextStyle(color:Theme.of(context).colorScheme.error))
      ]));
  }
}
