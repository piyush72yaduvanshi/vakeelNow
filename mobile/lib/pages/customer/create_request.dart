part of '../../main.dart';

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
