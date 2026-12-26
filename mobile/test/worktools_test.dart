import 'package:flutter_test/flutter_test.dart';
import 'package:vakeelnow_demo/main.dart';
void main(){
 test('offline task permission, version and assistant guidance',()async{
  final api=DemoApi();
  Future<void> login(String role)async{await api.call('/auth/login',method:'POST',body:{'email':'$role@vakeelnow.demo','password':'DemoOnly@123'});}
  await login('client');
  await expectLater(api.call('/tasks'),throwsException);
  expect((await api.call('/assistant/query',method:'POST',body:{'question':'task board priority','syntheticOnly':true}))['abstained'],true);
  final matter=(await api.call('/requests'))['requests'][0]['id'];
  await api.call('/auth/logout',method:'POST');await login('advocate');
  await api.call('/requests/$matter/transition',method:'POST',body:{'status':'proposed','scope':'Fictional review scope.','reviewed':true});
  final task=newTaskId();
  final payload={'id':task,'matterId':matter,'title':'Fictional checklist','priority':'high','syntheticOnly':true};
  expect((await api.call('/tasks',method:'POST',body:payload))['task']['status'],'todo');
  expect((await api.call('/tasks',method:'POST',body:payload))['replayed'],true);
  await api.call('/tasks/$task/transitions',method:'POST',body:{'status':'in_progress','version':1});
  await expectLater(api.call('/tasks/$task/transitions',method:'POST',body:{'status':'review','version':1}),throwsException);
  expect((await api.call('/assistant/query',method:'POST',body:{'question':'task board priority','syntheticOnly':true}))['abstained'],false);
  await api.call('/auth/logout',method:'POST');await login('client');
  await expectLater(api.call('/tasks/$task/transitions',method:'POST',body:{'status':'review','version':2}),throwsException);
 });
}
