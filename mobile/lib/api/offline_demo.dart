part of '../main.dart';

/// In-memory, fictional data adapter. No network or persistence; not real auth.
class OfflineDemo {
  static const _roles = <String, Map<String, dynamic>>{
    'client@vakeelnow.demo': {'id':'client-1','name':'Aarav (Demo)','email':'client@vakeelnow.demo','role':'client','office_name':'Demo Legal Office','verified':true},
    'advocate@vakeelnow.demo': {'id':'advocate-1','name':'Adv. Meera (Demo)','email':'advocate@vakeelnow.demo','role':'advocate','office_name':'Demo Legal Office','verified':true},
  };
  final List<Map<String,dynamic>> requests = [];
  final List<Map<String,dynamic>> tickets = [];
  Map<String,dynamic>? user;
  int _sequence=100;
  OfflineDemo() {
    requests.add(_request({'service':'Court-day assistance','court':'Fictional District Court','hearing_date':DateTime.now().add(const Duration(days:2)).toIso8601String().substring(0,10),'summary':'Fictional hearing context for a demonstration. No real case is involved.'}));
  }
  String _id(String prefix)=>'$prefix-${++_sequence}';
  Map<String,dynamic> _request(Map<String,dynamic> b)=>{'id':_id('VN-DEMO'),'service':b['service'],'court':b['court'],'hearing_date':b['hearing_date'],'summary':b['summary'],'scope':'','status':'submitted','events':<Map<String,dynamic>>[{'detail':'Fictional request submitted.','actor_name':'Aarav (Demo)'}],'messages':<Map<String,dynamic>>[],'documents':<Map<String,dynamic>>[]};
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
        if(target=='proposed')r['scope']=_text(b['scope'],10,1500,'scope');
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
