part of '../../main.dart';

const taskLabels={'todo':'To do','in_progress':'In progress','review':'Review','done':'Done'};
const taskMoves={'todo':['in_progress'],'in_progress':['todo','review'],'review':['in_progress','done'],'done':['review']};
String newTaskId(){
  final rng=Random.secure(),bytes=List<int>.generate(16,(_)=>rng.nextInt(256));
  bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
  final h=bytes.map((b)=>b.toRadixString(16).padLeft(2,'0')).join();
  return '${h.substring(0,8)}-${h.substring(8,12)}-${h.substring(12,16)}-${h.substring(16,20)}-${h.substring(20)}';
}
class WorkboardScreen extends StatefulWidget{
  final DemoApi api;const WorkboardScreen({super.key,required this.api});
  @override State<WorkboardScreen> createState()=>_WorkboardScreenState();
}
class _WorkboardScreenState extends State<WorkboardScreen>{
  List tasks=[],matters=[];bool busy=true;String error='';
  @override void initState(){super.initState();load();}
  Future<void> load()async{
    if(mounted)setState((){busy=true;error='';});
    try{final r=await widget.api.call('/tasks');if(mounted)setState((){tasks=r['tasks'] as List;matters=r['matters'] as List;});}
    catch(e){if(mounted)setState(()=>error=cleanError(e));}
    finally{if(mounted)setState(()=>busy=false);}
  }
  Future<void> mutate(String path,Map<String,dynamic> data)async{
    if(busy)return;setState((){busy=true;error='';});
    try{await widget.api.call(path,method:'POST',body:data);await load();}
    catch(e){if(mounted)setState((){busy=false;error=cleanError(e);});}
  }
  Future<void> create()async{
    if(matters.isEmpty)return;
    final controller=TextEditingController();
    String matter=matters.first['id'] as String,priority='normal';
    bool synthetic=false;DateTime? due;
    final result=await showDialog<Map<String,dynamic>>(context:context,builder:(ctx)=>StatefulBuilder(builder:(ctx,setDialog)=>AlertDialog(
      title:const Text('Create fictional task'),content:SingleChildScrollView(child:Column(mainAxisSize:MainAxisSize.min,children:[
        TextField(controller:controller,maxLength:120,decoration:const InputDecoration(labelText:'Task title'),onChanged:(_)=>setDialog((){})),
        DropdownButtonFormField<String>(initialValue:matter,isExpanded:true,decoration:const InputDecoration(labelText:'Assigned matter'),items:matters.map((r)=>DropdownMenuItem<String>(value:r['id'] as String,child:Text('${r['id']}'))).toList(),onChanged:(v)=>setDialog(()=>matter=v!)),
        DropdownButtonFormField<String>(initialValue:priority,decoration:const InputDecoration(labelText:'Priority'),items:['low','normal','high','urgent'].map((v)=>DropdownMenuItem(value:v,child:Text(v))).toList(),onChanged:(v)=>setDialog(()=>priority=v!)),
        TextButton(onPressed:()async{final date=await showDatePicker(context:ctx,initialDate:due??DateTime.now(),firstDate:DateTime(2020),lastDate:DateTime(2100));if(date!=null&&ctx.mounted)setDialog(()=>due=date);},child:Text(due==null?'Optional due date':due!.toIso8601String().substring(0,10))),
        CheckboxListTile(contentPadding:EdgeInsets.zero,value:synthetic,onChanged:(v)=>setDialog(()=>synthetic=v==true),title:const Text('Fictional data only'))
      ])),actions:[TextButton(onPressed:()=>Navigator.pop(ctx),child:const Text('Cancel')),FilledButton(onPressed:!synthetic||controller.text.trim().length<3?null:()=>Navigator.pop(ctx,<String,dynamic>{'id':newTaskId(),'matterId':matter,'title':controller.text.trim(),'priority':priority,'dueDate':due?.toIso8601String().substring(0,10),'syntheticOnly':true}),child:const Text('Create'))])));
    controller.dispose();if(result!=null&&mounted)await mutate('/tasks',result);
  }
  @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:const Text('Matter workboard'),actions:[IconButton(tooltip:'Refresh tasks',onPressed:busy?null:load,icon:const Icon(Icons.refresh))]),body:ListView(padding:const EdgeInsets.all(16),children:[
    if(busy)const LinearProgressIndicator(),
    if(error.isNotEmpty)card(Text(error,style:const TextStyle(color:Colors.red))),
    FilledButton.icon(onPressed:busy||matters.isEmpty?null:create,icon:const Icon(Icons.add),label:const Text('Create task')),
    if(matters.isEmpty&&!busy)const Text('Propose scope on a fictional matter to create its tasks.'),
    for(final entry in taskLabels.entries)...[
      const SizedBox(height:12),Text(entry.value,style:const TextStyle(fontSize:20,fontWeight:FontWeight.bold)),
      if(!tasks.any((t)=>t['status']==entry.key))const Text('No tasks'),
      for(final t in tasks.where((t)=>t['status']==entry.key))card(Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
        Text('${t['title']}',style:const TextStyle(fontWeight:FontWeight.bold)),Text('${t['matter_id']} · ${t['priority']}'),if(t['due_date']!=null)Text('Due ${t['due_date']}'),
        Wrap(spacing:8,children:(taskMoves[entry.key]??[]).map((s)=>OutlinedButton(onPressed:busy?null:()=>mutate('/tasks/${t['id']}/transitions',{'status':s,'version':t['version']}),child:Text(taskLabels[s]!))).toList())
      ]))
    ]
  ]));
}
class AssistantScreen extends StatefulWidget{
  final DemoApi api;const AssistantScreen({super.key,required this.api});
  @override State<AssistantScreen> createState()=>_AssistantScreenState();
}
class _AssistantScreenState extends State<AssistantScreen>{
  final question=TextEditingController();bool busy=false,synthetic=false;String error='';Map<String,dynamic>? answer;
  @override void dispose(){question.dispose();super.dispose();}
  Future<void> ask()async{
    if(busy||!synthetic)return;setState((){busy=true;error='';answer=null;});
    try{final r=await widget.api.call('/assistant/query',method:'POST',body:{'question':question.text.trim(),'syntheticOnly':true});if(mounted)setState(()=>answer=r);}
    catch(e){if(mounted)setState(()=>error=cleanError(e));}
    finally{if(mounted)setState(()=>busy=false);}
  }
  @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:const Text('Workspace assistant')),body:ListView(padding:const EdgeInsets.all(16),children:[
    const Text('Approved fictional workspace guidance. No real case information or legal advice.'),
    const SizedBox(height:12),TextField(controller:question,maxLength:500,maxLines:3,decoration:const InputDecoration(labelText:'Question'),onChanged:(_)=>setState((){})),
    CheckboxListTile(value:synthetic,onChanged:busy?null:(v)=>setState(()=>synthetic=v==true),title:const Text('Fictional data only')),
    FilledButton(onPressed:busy||!synthetic||question.text.trim().length<3?null:ask,child:const Text('Ask assistant')),
    if(busy)const LinearProgressIndicator(),if(error.isNotEmpty)Text(error,style:const TextStyle(color:Colors.red)),
    if(answer!=null)card(Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text('${answer!['answer']}'),for(final s in answer!['sources'] as List)Text('Source: ${s['title']} · v${s['version']}')]))
  ]));
}
