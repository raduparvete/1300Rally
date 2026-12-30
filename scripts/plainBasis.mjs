// The Basis transcoder in three.js writes its call wrappers as text and
// has the browser compile them. The offline game forbids that. These are the
// same wrappers as ordinary functions, as Emscripten itself writes them for
// pages with a strict policy.
const invoker=`var expected=argCount-2;var invokerFn=function(...given){
if(given.length!==expected){throwBindingError('function '+humanName+' called with '+given.length+' arguments, expected '+expected)}
var destructors=needsDestructorStack?[]:null,wired=[];
if(isClassMethodFunc){wired.push(argTypes[1]["toWireType"](destructors,this))}
for(var i=0;i<expected;++i){wired.push(argTypes[i+2]["toWireType"](destructors,given[i]))}
var rv=cppInvokerFunc(cppTargetFunc,...wired);
if(needsDestructorStack){runDestructors(destructors)}else{
for(var k=isClassMethodFunc?1:2,n=0;k<argTypes.length;++k,++n){if(argTypes[k].destructorFunction!==null){argTypes[k].destructorFunction(wired[n])}}}
if(returns){return argTypes[0]["fromWireType"](rv)}};`
const caller=`var invokerFunction=function(obj,func,destructorsRef,args){
var at=0,given=types.map(type=>{var value=type.readValueFromPointer(args+at);at+=type["argPackAdvance"];return value});
var rv=kind===1?new func(...given):kind===0?func.call(obj,...given):func.call(...given);
if(!retType.isVoid){return emval_returnValue(retType,destructorsRef,rv)}};`

const swaps=[
  ['var closureArgs=[humanName,','var invokerFn=newFunc(Function,args)(...closureArgs);',invoker],
  ['var functionBody=`return function (obj, func, destructorsRef, args) {','var invokerFunction=newFunc(Function,params)(...args);',caller]
]
export function plainBasis(code){
  for(const [from,to,text] of swaps){
    const start=code.indexOf(from),end=code.indexOf(to,start)
    if(start<0||end<0||code.indexOf(from,start+1)>=0)throw Error('The Basis transcoder has changed: '+from)
    code=code.slice(0,start)+text+code.slice(end+to.length)
  }
  if(code.includes('newFunc(Function'))throw Error('The Basis transcoder still compiles text')
  return code
}

export const plainBasisPlugin=()=>({
  name:'rally-plain-basis',
  enforce:'pre',
  // Leave out the empty stand-ins that Vite makes for the same file.
  transform(code,id){
    if(!id.startsWith('\0')&&id.endsWith('/basis/basis_transcoder.js'))return {code:plainBasis(code),map:null}
  }
})
