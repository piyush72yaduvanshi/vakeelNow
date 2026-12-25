import 'package:flutter_test/flutter_test.dart';
import 'package:vakeelnow_demo/main.dart';

void main(){
  test('fictional offline client to advocate to completion',()async{
    final api=DemoApi();
    Future<void> login(String role)async{final r=await api.call('/auth/login',method:'POST',body:{'email':'$role@vakeelnow.demo','password':'DemoOnly@123'});api.token=r['token'] as String;}
    await login('client');
    final r=await api.call('/requests',method:'POST',body:{'service':'Consultation','court':'Fictional court','hearing_date':'2027-01-12','summary':'Synthetic context for the offline workflow.','consent':true});
    final id=r['request']['id'];
    await api.call('/auth/logout',method:'POST');
    await login('advocate');
    expect((await api.call('/requests/$id/transition',method:'POST',body:{'status':'proposed','scope':'Review fictional details.','reviewed':true}))['request']['status'],'proposed');
    await api.call('/auth/logout',method:'POST');
    await login('client');
    expect((await api.call('/requests/$id/transition',method:'POST',body:{'status':'confirmed','accepted':true}))['request']['status'],'confirmed');
    await api.call('/auth/logout',method:'POST');
    await login('advocate');
    expect((await api.call('/requests/$id/transition',method:'POST',body:{'status':'completed'}))['request']['status'],'completed');
    await expectLater(api.call('/requests/$id/messages',method:'POST',body:{'body':'Should fail'}),throwsException);
  });
}
