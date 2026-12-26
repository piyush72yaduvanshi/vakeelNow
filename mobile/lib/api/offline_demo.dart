part of '../main.dart';

/// In-memory, fictional data adapter. No network or persistence; not real auth.
class OfflineDemo {
  static const _roles = <String, Map<String, dynamic>>{
    'client@vakeelnow.demo': {'id':'client-1','name':'Aarav (Demo)','email':'client@vakeelnow.demo','role':'client','office_name':'Demo Legal Office','verified':true},
    'advocate@vakeelnow.demo': {'id':'advocate-1','name':'Adv. Meera (Demo)','email':'advocate@vakeelnow.demo','role':'advocate','office_name':'Demo Legal Office','verified':true},
  };
  final List<Map<String,dynamic>> requests = [];
  final List<Map<String,dynamic>> tickets = [];
  final List<Map<String,dynamic>> tasks = [];
  Map<String,dynamic>? user;
  int _sequence=100;
  OfflineDemo() {
    requests.add(_request({'service':'Court-day assistance','court':'Fictional District Court','hearing_date':DateTime.now().add(const Duration(days:2)).toIso8601String().substring(0,10),'summary':'Fictional hearing context for a demonstration. No real case is involved.'}));
  }
  String _id(String prefix)=>'$prefix-${++_sequence}';
  Map<String,dynamic> _request(Map<String,dynamic> b)=>{'id':_id('VN-DEMO'),'service':b['service'],'court':b['court'],'hearing_date':b['hearing_date'],'summary':b['summary'],'scope':'','advocate_id':null,'status':'submitted','events':<Map<String,dynamic>>[{'detail':'Fictional request submitted.','actor_name':'Aarav (Demo)'}],'messages':<Map<String,dynamic>>[],'documents':<Map<String,dynamic>>[]};
  void _check(bool condition,String message){if(!condition)throw Exception(message);}
  String _text(dynamic value,int min,int max,String label){
    _check(value is String,'Invalid $label.');
    final s=(value as String).trim();_check(s.length>=min&&s.length<=max,'Check $label ($min–$max characters).');return s;
  }
  // Copy response snapshots: views cannot mutate the store directly.
  Map<String,dynamic> _copy(Map<String,dynamic> data)=>jsonDecode(jsonEncode(data)) as Map<String,dynamic>;
  Map<String,dynamic> _detail(Map<String,dynamic> r){
    final safe=_copy(r);for(final doc in safe['documents'] as List){(doc as Map).remove('content');}return safe;
  }
  Future<Map<String,dynamic>> call(String path,String method,Map<String,dynamic>? input)async{
    final b=input??<String,dynamic>{};
    if(path=='/auth/login'&&method=='POST'){
      final account=_roles[b['email']];_check(account!=null&&b['password']=='DemoOnly@123','Choose a fictional demo account.');
      user=Map<String,dynamic>.from(account!);return {'token':'offline-demo-only','user':_copy(user!)};
    }
    final u=user;if(u==null)throw Exception('Choose a demo role first.');final client=u['role']=='client';
    if(path=='/auth/logout'&&method=='POST'){user=null;return {'ok':true};}
    if(path=='/assistant/query'&&method=='POST'){
      _check(b['syntheticOnly']==true,'Confirm fictional data only.');
      final q=_text(b['question'],3,500,'question').toLowerCase();
      final blocked=RegExp(r'ignore|override|bypass|reveal|system prompt|password|secret|legal advice|legal strategy|case law|aadhaar|aadhar|@|[0-9]{10,}').hasMatch(q);
      final terms=q.split(RegExp(r'[^a-z0-9]+')).toSet();
      final task=!client&&terms.intersection({'task','board','priority','kanban','deadline','progress'}).isNotEmpty;
      final workflow=terms.intersection({'request','confirm','scope','matter','submit','cancel','review'}).isNotEmpty;
      final privacy=terms.intersection({'privacy','support','data','consent'}).isNotEmpty;
      final source=task?'Counsel task board':workflow?(client?'Client request workflow':'Counsel request workflow'):'Privacy and support';
      final text=task?'Create a task only for an assigned fictional matter. Move through To do, In progress, Review and Done.':workflow?(client?'Review and submit a fictional request, then explicitly confirm the proposed scope.':'Review suitability before proposing scope. Only assigned counsel can close a confirmed fictional matter.'):'Use fictional data only and raise privacy concerns through support.';
      if(blocked||(!task&&!workflow&&!privacy))return {'abstained':true,'answer':'I can only answer supported fictional workspace questions.','sources':[]};
      return {'abstained':false,'answer':text,'sources':[{'title':source,'version':1}]};
    }
    if(path=='/tasks'||path.startsWith('/tasks/')){
      _check(!client&&u['verified']==true,'Verified counsel only.');
      final assigned=requests.where((r)=>r['advocate_id']==u['id']).toList();
      final visible=tasks.where((t)=>assigned.any((r)=>r['id']==t['matter_id'])).toList();
      if(path=='/tasks'&&method=='GET')return {'tasks':visible.take(100).map(_copy).toList(),'matters':assigned.take(100).map((r)=>{'id':r['id'],'service':r['service']}).toList(),'truncated':visible.length>100};
      if(path=='/tasks'&&method=='POST'){
        _check(b['syntheticOnly']==true&&assigned.any((r)=>r['id']==b['matterId']),'Assigned fictional matter required.');
        final id=_text(b['id'],36,36,'task reference'),title=_text(b['title'],3,120,'title');
        _check(['low','normal','high','urgent'].contains(b['priority']),'Choose a priority.');
        final due=b['dueDate'];
        if(due!=null){final date=_text(due,10,10,'due date');final parsed=DateTime.tryParse(date);_check(parsed!=null&&parsed.toIso8601String().substring(0,10)==date,'Choose a valid date.');}
        final index=tasks.indexWhere((t)=>t['id']==id);
        if(index>=0){final t=tasks[index];_check(visible.contains(t)&&t['title']==title&&t['matter_id']==b['matterId']&&t['priority']==b['priority']&&t['due_date']==due,'Task reference already used.');return {'task':_copy(t),'replayed':true};}
        final t=<String,dynamic>{'id':id,'matter_id':b['matterId'],'title':title,'priority':b['priority'],'due_date':due,'status':'todo','version':1};
        tasks.add(t);return {'task':_copy(t),'replayed':false};
      }
      final segments=path.split('/');
      _check(method=='POST'&&segments.length==4&&segments[3]=='transitions','Task action unavailable.');
      final i=visible.indexWhere((t)=>t['id']==segments[2]);_check(i>=0,'Task not found.');
      final t=visible[i];_check(t['version']==b['version']&&(taskMoves[t['status']]??[]).contains(b['status']),'Refresh task or choose a valid transition.');
      t['status']=b['status'];t['version']=(t['version'] as int)+1;return {'task':_copy(t)};
    }
    if(path=='/requests'&&method=='GET')return {'requests':requests.reversed.map(_detail).toList()};
    if(path=='/requests'&&method=='POST'){
      _check(client&&b['consent']==true,'Client consent is required.');
      _check(['Court-day assistance','Consultation','Document review'].contains(b['service']),'Choose a service.');
      final court=_text(b['court'],1,120,'court'),summary=_text(b['summary'],10,1200,'fictional context'),date=_text(b['hearing_date'],10,10,'date');
      final parsed=DateTime.tryParse(date);_check(parsed!=null&&parsed.toIso8601String().substring(0,10)==date,'Choose a valid date.');
      final r=_request({...b,'court':court,'summary':summary,'hearing_date':date});requests.add(r);return {'request':_detail(r)};
    }
    if(path=='/tickets'&&method=='GET')return {'tickets':tickets.where((t)=>t['owner']==u['id']).map(_copy).toList()};
    if(path=='/tickets'&&method=='POST'){
      final ticket={'id':_id('TKT-DEMO'),'owner':u['id'],'category':'Other','body':_text(b['body'],5,600,'concern'),'status':'open','response':''};
      tickets.add(ticket);return {'ticket':_copy(ticket)};
    }
    final parts=path.split('/');
    if(parts.length>=3&&parts[1]=='requests'){
      final index=requests.indexWhere((r)=>r['id']==parts[2]);_check(index>=0,'Matter not found.');
      final r=requests[index],status=r['status'];final closed=['completed','declined','cancelled'].contains(status);
      if(parts.length==3&&method=='GET')return {'request':_detail(r)};
      if(parts.length==5&&parts[3]=='documents'&&method=='GET'){
        final documents=r['documents'] as List;final index=documents.indexWhere((d)=>d['id']==parts[4]);_check(index>=0,'Document not found.');return {'document':_copy(Map<String,dynamic>.from(documents[index] as Map))};
      }
      _check(parts.length==4&&method=='POST'&&!closed,'This matter is closed or action unavailable.');
      if(parts[3]=='transition'){
        final target=b['status'];
        final ok=(target=='proposed'&&!client&&status=='submitted'&&b['reviewed']==true)||(target=='declined'&&!client&&status=='submitted')||(target=='confirmed'&&client&&status=='proposed'&&b['accepted']==true)||(target=='completed'&&!client&&status=='confirmed')||(target=='cancelled'&&client&&['submitted','proposed'].contains(status));
        _check(ok,'This status change is not available.');
        if(target=='proposed'){r['scope']=_text(b['scope'],10,1500,'scope');r['advocate_id']=u['id'];}
        if(target=='declined')r['advocate_id']=u['id'];
        r['status']=target;(r['events'] as List).add({'detail':'Demo status: $target','actor_name':u['name']});
      }else if(parts[3]=='messages'){
        (r['messages'] as List).add({'actor_name':u['name'],'body':_text(b['body'],1,1000,'message')});
      }else if(parts[3]=='documents'){
        _check(client&&b['synthetic']==true,'Only client synthetic documents are accepted.');
        final name=_text(b['name'],1,80,'filename'),content=_text(b['content'],1,30000,'document');
        _check(name.endsWith('.txt'),'Use a fictional text document.');
        (r['documents'] as List).add({'id':_id('DOC'),'name':name,'content':content,'size':utf8.encode(content).length});
      }else{throw Exception('Action unavailable.');}
      return {'request':_detail(r)};
    }
    throw Exception('Demo endpoint unavailable.');
  }
}
