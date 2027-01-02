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
      final matter=current=='requests'&&identity?['role']!='operator'?result['request'] as Map<String,dynamic>:null;
      var text=current=='documents'?'${result['document']['passage']}':identity?['role']=='operator'?
        (result['events'] as List<dynamic>).map((e)=>'${e['kind']} · ${e['created_at']}').join('\n'):
        '${matter?['status']}\n${matter?['summary']}\n${matter?['scope']??''}';
      final actions=<String,String>{};
      if(matter!=null){
        final role=identity?['role'], state=matter['status'];
        if(role=='advocate'&&state=='submitted'){actions['proposed']='Propose scope';actions['declined']='Decline';}
        if(role=='client'&&state=='proposed')actions['confirmed']='Accept fictional scope';
        if(role=='client'&&['submitted','proposed'].contains(state))actions['cancelled']='Cancel matter';
        if(role=='advocate'&&state=='confirmed'&&matter['advocate_id']==identity?['userId'])actions['completed']='Complete';
        if(matter['advocate_id']!=null){
          actions['matterDocuments']='Fictional matter documents';
          actions['uploads']='Quarantined fictional files';
          try{final messages=await client.call('/v1/requests/${matter['id']}/messages');
            text+='\n\nMessages:\n'+(messages['messages'] as List<dynamic>).map((m)=>'${m['body']}').join('\n');
            if(['proposed','confirmed'].contains(state))actions['message']='Send fictional message';
          }catch(_){text+='\nMessaging unavailable.';}
        }
      }
      if(!mounted||api!=client)return;
      final chosen=await showDialog<String>(context:context,builder:(ctx)=>AlertDialog(
        title:const Text('Fictional details'),content:SingleChildScrollView(child:Text(text)),
        actions:[TextButton(onPressed:()=>Navigator.pop(ctx),child:const Text('Close')),
          for(final e in actions.entries)TextButton(onPressed:()=>Navigator.pop(ctx,e.key),child:Text(e.value))]));
      if(!mounted||api!=client||chosen==null||matter==null)return;
      if(chosen=='uploads'){
        await quarantinedUploads(client,matter);
      }else if(chosen=='matterDocuments'){
        await matterDocuments(client,matter);
      }else if(chosen=='message'){
        final data=await fields('Send fictional message',{'body':'Fictional text'});
        if(data!=null&&mounted&&api==client)await mutate('/v1/requests/${matter['id']}/messages',{...data,'id':newId(),'syntheticOnly':true});
      }else{
        final payload=<String,dynamic>{'status':chosen,'version':matter['version']};
        if(chosen=='proposed'){
          final data=await fields('Confirm suitability and conflict review',{'scope':'Fictional proposed scope'});
          if(data==null||!mounted||api!=client)return;
          payload.addAll({'scope':data['scope'],'reviewed':true});
        }else if(chosen=='confirmed'){payload['accepted']=true;}
        await mutate('/v1/requests/${matter['id']}/transitions',payload);
      }
    }catch(e){if(mounted&&api==client)setState(()=>error='Details unavailable.');}
    finally{if(mounted&&api==client)setState(()=>busy=false);}
  }
  Future<void> quarantinedUploads(StagingApi client,Map<String,dynamic> matter) async {
    final path='/v1/requests/${matter['id']}/uploads';
    final values=await client.call(path);
    final uploads=(values['uploads'] as List<dynamic>).whereType<Map<String,dynamic>>().toList();
    if(!mounted||api!=client)return;
    final selected=await showDialog<String>(context:context,builder:(ctx)=>SimpleDialog(title:const Text('Quarantined fictional files'),children:[
      const Padding(padding:EdgeInsets.all(12),child:Text('Upload fictional samples in the private web console. No file download or preview is enabled.')),
      for(final u in uploads)SimpleDialogOption(onPressed:u['state']=='quarantined'&&u['author_id']==identity?['userId']?()=>Navigator.pop(ctx,'${u['id']}'):null,child:Text('${u['filename']} · ${u['state']}')),
      SimpleDialogOption(onPressed:()=>Navigator.pop(ctx),child:const Text('Close'))
    ]));
    if(selected==null||!mounted||api!=client)return;
    final confirm=await showDialog<bool>(context:context,builder:(ctx)=>AlertDialog(title:const Text('Withdraw fictional file?'),content:const Text('Remove active quarantined bytes. Metadata and older backups can remain.'),actions:[TextButton(onPressed:()=>Navigator.pop(ctx,false),child:const Text('Cancel')),FilledButton(onPressed:()=>Navigator.pop(ctx,true),child:const Text('Confirm withdrawal'))]));
    if(confirm==true&&mounted&&api==client)await mutate('$path/$selected/withdraw',{'confirm':true,'syntheticOnly':true});
  }
  Future<void> matterDocuments(StagingApi client,Map<String,dynamic> matter) async {
    final path='/v1/requests/${matter['id']}/documents';
    final values=await client.call(path);
    final documents=(values['documents'] as List<dynamic>).whereType<Map<String,dynamic>>().toList();
    if(!mounted||api!=client)return;
    final chosen=await showDialog<String>(context:context,builder:(ctx)=>SimpleDialog(
      title:const Text('Fictional matter documents'),children:[
        if(['proposed','confirmed'].contains(matter['status']))SimpleDialogOption(onPressed:()=>Navigator.pop(ctx,'new'),child:const Text('Add fictional text document')),
        for(final d in documents)SimpleDialogOption(onPressed:d['withdrawn_at']==null?()=>Navigator.pop(ctx,'${d['id']}'):null,child:Text('${d['title']}${d['withdrawn_at']!=null?' (Withdrawn)':''}')),
        SimpleDialogOption(onPressed:()=>Navigator.pop(ctx),child:const Text('Close'))
      ]));
    if(chosen==null||!mounted||api!=client)return;
    if(chosen=='new'){
      final data=await fields('Add fictional plain text document',{'title':'Document title','content':'Fictional text only'});
      if(data!=null&&mounted&&api==client)await mutate(path,{...data,'id':newId(),'syntheticOnly':true});
      return;
    }
    final doc=(await client.call('$path/$chosen'))['document'] as Map<String,dynamic>;
    if(!mounted||api!=client)return;
    final withdraw=await showDialog<bool>(context:context,builder:(ctx)=>AlertDialog(
      title:Text('${doc['title']}'),content:SingleChildScrollView(child:Text('${doc['content']}')),
      actions:[TextButton(onPressed:()=>Navigator.pop(ctx,false),child:const Text('Close')),
        if(doc['author_id']==identity?['userId'])TextButton(onPressed:()=>Navigator.pop(ctx,true),child:const Text('Withdraw and remove text'))]));
    if(withdraw==true&&mounted&&api==client){
      final confirmed=await showDialog<bool>(context:context,builder:(ctx)=>AlertDialog(title:const Text('Withdraw fictional document?'),content:const Text('The text will be removed from the active database. Audit metadata and older backups may remain.'),actions:[TextButton(onPressed:()=>Navigator.pop(ctx,false),child:const Text('Cancel')),FilledButton(onPressed:()=>Navigator.pop(ctx,true),child:const Text('Confirm withdrawal'))]));
      if(confirmed==true&&mounted&&api==client)await mutate('$path/$chosen/withdraw',{'confirm':true,'syntheticOnly':true});
    }
  }
  Future<void> markActivity(Map<String,dynamic> item) async {
    if(item['read_at']!=null)return;
    await mutate('/v1/activity/read',{'kind':item['kind'],'referenceId':item['reference_id'],'version':item['version']});
  }
  String newId(){
    final random=Random.secure(), bytes=List<int>.generate(16,(_)=>random.nextInt(256));
    bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
    final hex=bytes.map((b)=>b.toRadixString(16).padLeft(2,'0')).join();
    return '${hex.substring(0,8)}-${hex.substring(8,12)}-${hex.substring(12,16)}-${hex.substring(16,20)}-${hex.substring(20)}';
  }
  Future<Map<String,String>?> fields(String title,Map<String,String> labels) async {
    final controllers={for(final k in labels.keys)k:TextEditingController()};
    try{
      return await showDialog<Map<String,String>>(context:context,builder:(ctx)=>AlertDialog(
        title:Text(title),content:SingleChildScrollView(child:Column(mainAxisSize:MainAxisSize.min,children:[
          for(final k in labels.keys)Padding(padding:const EdgeInsets.only(bottom:8),child:TextField(controller:controllers[k],decoration:InputDecoration(labelText:labels[k]),maxLength:600))
        ])),actions:[TextButton(onPressed:()=>Navigator.pop(ctx),child:const Text('Cancel')),
         FilledButton(onPressed:()=>Navigator.pop(ctx,{for(final k in labels.keys)k:controllers[k]!.text.trim()}),child:const Text('Confirm fictional action'))]));
    }finally{for(final c in controllers.values){c.dispose();}}
  }
  Future<void> mutate(String path,Map<String,dynamic> payload,{String? key,bool suspend=false}) async {
    final client=api;if(client==null)return;
    setState((){busy=true;error='';});
    try{await client.call(path,method:'POST',body:payload,idempotencyKey:key);
      if(!mounted||api!=client)return;
      if(suspend){disconnect();setState(()=>error='Fictional office access suspended.');}else{await load();}
    }catch(e){if(mounted&&api==client)setState(()=>error='Action rejected. Refresh before retrying.');}
    finally{if(mounted&&api==client)setState(()=>busy=false);}
  }
  Future<void> createMatter() async {
    final data=await fields('Consent to sharing this fictional matter',{'service':'Service: court_day, consultation or document_review','court':'Fictional court','hearingDate':'Date YYYY-MM-DD','summary':'Fictional summary'});
    if(data==null||!mounted)return;
    await mutate('/v1/requests',{...data,'consent':true,'syntheticOnly':true},key:newId());
  }
  Future<void> createTicket() async {
    final data=await fields('Create fictional support ticket',{'category':'account, privacy, technical, accessibility or feedback','body':'Fictional concern'});
    if(data==null||!mounted)return;
    await mutate('/v1/support/tickets',{...data,'id':newId(),'syntheticOnly':true});
  }
  Future<void> createTask() async {
    final data=await fields('Create fictional task',{'matterId':'Assigned matter UUID','title':'Task title','priority':'low, normal, high or urgent'});
    if(data==null||!mounted)return;
    await mutate('/v1/tasks',{...data,'id':newId(),'dueDate':null,'syntheticOnly':true});
  }
  Future<void> suspendAccess() async {
    final yes=await showDialog<bool>(context:context,builder:(ctx)=>AlertDialog(title:const Text('Suspend fictional office access?'),
      content:const Text('This ends the office membership session. It does not delete records or revoke the identity provider account. Close open matters and tasks first. Restoration requires an authorized operator.'),
      actions:[TextButton(onPressed:()=>Navigator.pop(ctx,false),child:const Text('Cancel')),FilledButton(onPressed:()=>Navigator.pop(ctx,true),child:const Text('Suspend access'))]));
    if(yes==true&&mounted)await mutate('/v1/account/suspend',{'confirm':true,'syntheticOnly':true},suspend:true);
  }
  Future<void> resolveTicket(Map<String,dynamic> item) async {
    final data=await fields('Resolve fictional ticket',{'response':'Fictional resolution'});
    if(data==null||!mounted)return;
    await mutate('/v1/support/tickets/${item['id']}/resolve',{...data,'syntheticOnly':true});
  }
  Future<void> moveTask(Map<String,dynamic> item) async {
    final moves={'todo':['in_progress'],'in_progress':['todo','review'],'review':['in_progress','done'],'done':['review']};
    final choices=moves[item['status']]??<String>[];
    final next=await showDialog<String>(context:context,builder:(ctx)=>SimpleDialog(title:const Text('Move task'),children:[
      for(final s in choices)SimpleDialogOption(onPressed:()=>Navigator.pop(ctx,s),child:Text(s))
    ]));
    if(next!=null&&mounted)await mutate('/v1/tasks/${item['id']}/transitions',{'status':next,'version':item['version']});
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
          if(tab=='requests'&&caps['createRequest']==true)FilledButton(onPressed:busy?null:createMatter,child:const Text('Create fictional matter')),
          if(tab=='support'&&caps['resolveSupport']!=true)FilledButton(onPressed:busy?null:createTicket,child:const Text('Create support ticket')),
          if(tab=='workboard')FilledButton(onPressed:busy?null:createTask,child:const Text('Create task')),
          if(caps['suspendAccount']==true)TextButton(onPressed:busy?null:suspendAccess,child:const Text('Suspend office access')),

          if(tab=='assistant')...[
            TextField(controller:question,decoration:const InputDecoration(labelText:'Fictional workspace question'),maxLength:500),
            FilledButton(onPressed:busy?null:ask,child:const Text('Ask')),Text(answer)
          ],
          if(!busy&&items.isEmpty&&tab!='assistant')const Text('No items.'),
          ...items.whereType<Map<String,dynamic>>().map((item)=>Card(child:ListTile(
            title:Text('${item['title']??item['service']??item['category']??item['event']??''}'),
            subtitle:Text(tab=='activity'?'${item['created_at']??''} · ${item['read_at']==null?'Unread — tap to mark read':'Read'}':'${item['body']??item['status']??item['created_at']??''}'),
            onTap:busy?null:tab=='activity'?()=>markActivity(item):tab=='workboard'?()=>moveTask(item):tab=='support'&&caps['resolveSupport']==true&&item['status']=='open'?()=>resolveTicket(item):['documents','requests'].contains(tab)?()=>detail(item):null)))
        ],
        if(busy)const LinearProgressIndicator(),
        if(error.isNotEmpty)Text(error,style:TextStyle(color:Theme.of(context).colorScheme.error))
      ]));
  }
}
