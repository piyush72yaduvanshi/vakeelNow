import 'package:flutter_test/flutter_test.dart';
import 'package:vakeelnow_demo/main.dart';

void main() {
  testWidgets('demo login renders customer and advocate options', (tester) async {
    await tester.pumpWidget(const VakeelApp());
    expect(find.text('VakeelNow'), findsOneWidget);
    expect(find.text('Try customer app'), findsOneWidget);
    expect(find.text('Try advocate app'), findsOneWidget);
  });
}
