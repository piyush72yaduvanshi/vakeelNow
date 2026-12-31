import 'package:flutter_test/flutter_test.dart';
import 'package:vakeelnow_demo/main.dart';

void main(){
  const office='00000000-0000-4000-8000-000000000001';
  test('staging transport rejects unsafe HTTP and origins with credentials',(){
    expect(()=>StagingApi('http://example.invalid',office,'fictional'),throwsArgumentError);
    expect(()=>StagingApi('https://user:secret@example.invalid',office,'fictional'),throwsArgumentError);
    expect(()=>StagingApi('https://example.invalid/path',office,'fictional'),throwsArgumentError);
  });
  test('staging transport rejects off-origin paths and closed connections without networking',() async{
    final api=StagingApi('https://example.invalid',office,'fictional');
    await expectLater(api.call('https://other.invalid/v1/me'),throwsArgumentError);
    await expectLater(api.call('/v1/../me'),throwsArgumentError);
    api.close();
    await expectLater(api.call('/v1/me'),throwsStateError);
  });
}
