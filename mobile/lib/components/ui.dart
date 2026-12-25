part of '../main.dart';

class BrandMark extends StatelessWidget {const BrandMark({super.key});@override Widget build(BuildContext context)=>Container(width:42,height:42,alignment:Alignment.center,decoration:BoxDecoration(color:green,borderRadius:BorderRadius.circular(12)),child:const Text('V',style:TextStyle(color:gold,fontSize:28,fontWeight:FontWeight.bold)));}
String cleanError(Object e)=>e.toString().replaceFirst('Exception: ','');
Widget card(Widget child)=>Card(elevation:0,shape:RoundedRectangleBorder(borderRadius:BorderRadius.circular(16),side:const BorderSide(color:Color(0xffdbe3dd))),child:Padding(padding:const EdgeInsets.all(17),child:child));
Widget tag(String value)=>Container(padding:const EdgeInsets.symmetric(horizontal:10,vertical:5),decoration:BoxDecoration(color:pale,borderRadius:BorderRadius.circular(20)),child:Text(value,style:const TextStyle(color:green,fontWeight:FontWeight.bold,fontSize:12)));
