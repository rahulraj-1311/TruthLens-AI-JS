export function restoreApiPath(req){
 const parsed=new URL(req.url||'/api/handler','https://truthlens.invalid');
 if(['/api','/api/','/api/handler','/api/handler.js'].includes(parsed.pathname)){
   const route=parsed.searchParams.get('__tl_route')||req.query?.__tl_route;
   if(typeof route==='string'&&/^[a-zA-Z0-9/_-]+$/.test(route)){
     req.url='/api/'+route.replace(/^\/+/, '');
   }
 }
}
