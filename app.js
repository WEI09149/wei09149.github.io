(function(){
'use strict';

/* ============ 常量 ============ */
var KEY='notice-draft-v2';
var IMG_KEY='notice-images-v2';
var LEGACY_KEY='notice-draft-v1';
var THEME_KEY='notice-theme-v1';
var SEQ_KEY='notice-seq-v1';
var LAST_KEY='notice-lastno-v1';
var PAGE_W=793.7;                 /* 210mm @96dpi */
var PAD_W=3;

var PRESETS={
  ty:{title:'通　　知', prefix:'TZ', ph:'请填写通知事项的具体内容……'},
  zg:{title:'工程管理通知', prefix:'GL', ph:'经检查，你单位施工区域存在以下问题，请按整改要求限期完成整改，并将整改结果书面回复我部。'},
  cf:{title:'处罚通知单', prefix:'CF', ph:'经检查，你单位在____作业中违反《____》第__条及项目管理制度的相关规定，现依据合同第__条及现场管理处罚细则，对你单位作出如下处罚。'},
  jl:{title:'监理通知单', prefix:'JL', ph:'在监理巡视检查中发现下列问题，现通知你单位按要求整改，并于整改完成后报监理复查。'},
  aq:{title:'安全管理通知', prefix:'AQ', ph:'为落实安全生产责任制，项目部定于____开展安全大检查，请各单位提前自查自纠，做好配合工作。'},
  hy:{title:'会议通知', prefix:'HY', ph:'现定于____年__月__日（星期__）__时__分，在____会议室召开____会议，请准时参加。'},
  fj:{title:'放假通知', prefix:'FJ', ph:'根据国家法定节假日安排，现将放假时间及有关事项通知如下。'},
  td:{title:'停水停电通知', prefix:'TD', ph:'因____施工需要，定于____年__月__日__时至__时对____区域停水（停电），请提前做好准备。'},
  lx:{title:'联 系 函', prefix:'LX', ph:'现就____事宜函告如下，请予接洽并支持配合；如有疑问，请与我部联系。'}
};
var TAIL_DEFAULT='现责令你单位于 ____ 年 __ 月 __ 日前完成整改，整改完成后报我部复查；逾期未整改或整改不合格的，将按合同约定予以处理。';
var ACCENT_NAME={'#E60012':'大红','#C8102E':'深红','#1F4E79':'藏青','#1B6B4A':'墨绿','#1A1A1A':'纯黑'};

/* ============ 基础工具 ============ */
var _el=Object.create(null);
function $(id){ return _el[id] || (_el[id]=document.getElementById(id)); }

function el(tag,cls,text){
  var e=document.createElement(tag);
  if(cls) e.className=cls;
  if(text!=null) e.textContent=text;
  return e;
}
function appendAll(parent,list){
  for(var i=0;i<list.length;i++) parent.appendChild(list[i]);
  return parent;
}

/* HTML 转义：只用于属性与少量字符串拼装，无特殊字符时零开销 */
var _escRe=/[&<>"]/;
function esc(s){
  s=s==null?'':String(s);
  if(!_escRe.test(s)) return s;
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function lines(s){ return String(s||'').split(/\r?\n/).map(function(t){return t.trim();}).filter(Boolean); }
function cnDate(v){
  if(!v) return '';
  var p=v.split('-');
  if(p.length!==3) return v;
  return p[0]+'年'+parseInt(p[1],10)+'月'+parseInt(p[2],10)+'日';
}
function pad(n,w){
  var s=String(n);
  while(s.length<w) s='0'+s;
  return s;
}
function todayStr(){
  var d=new Date();
  return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);
}

/* ============ 流水号（内存缓存 + 写穿） ============ */
function readMap(k){
  try{ return JSON.parse(localStorage.getItem(k)||'{}')||{}; }
  catch(e){ return {}; }
}
var _seq=null,_last=null;
function seqMap(){ return _seq || (_seq=readMap(SEQ_KEY)); }
function lastMap(){ return _last || (_last=readMap(LAST_KEY)); }
function writeSeq(){ try{ localStorage.setItem(SEQ_KEY,JSON.stringify(_seq)); }catch(e){} }
function writeLast(){ try{ localStorage.setItem(LAST_KEY,JSON.stringify(_last)); }catch(e){} }

function parseNo(no){
  var m=/^(.*?)(\d{1,5})\s*$/.exec(no||'');
  if(m) return {prefix:m[1],num:parseInt(m[2],10),width:Math.max(3,m[2].length)};
  return {prefix:no||'',num:0,width:3};
}
function getSeq(prefix){ return seqMap()[prefix]||0; }
function setSeqForce(prefix,n){
  if(!prefix||!n) return;
  var m=seqMap();
  if(m[prefix]===n) return;
  m[prefix]=n; writeSeq();
}
function setSeq(prefix,n){
  if(!prefix) return;
  var m=seqMap();
  if(n>(m[prefix]||0)){ m[prefix]=n; writeSeq(); }
}
function prefixForDate(code,dateStr){
  if(!code) return '';
  var y,m,d2;
  var mt=/^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr||'');
  if(mt){ y=mt[1]; m=mt[2]; d2=mt[3]; }
  else{
    var d=new Date();
    y=String(d.getFullYear());
    m=('0'+(d.getMonth()+1)).slice(-2);
    d2=('0'+d.getDate()).slice(-2);
  }
  return code+'-'+y+m+d2+'-';
}
function defaultPrefix(code){ return prefixForDate(code,(typeof state!=='undefined'&&state.date)||''); }
/* 流水号按「前缀+日期」累计：每天从 001 开始，当天内递增 */
function assignNext(key,fromNum){
  var n=Math.max(getSeq(key),fromNum||0)+1;
  setSeq(key,n);
  return key+pad(n,3);
}
function previewNo(key){ return key ? key+pad(getSeq(key)+1,3) : ''; }
function setLast(no){
  var p=parseNo(no);
  if(!p.prefix||!p.num) return;
  var m=lastMap();
  if(m[p.prefix]===p.num) return;
  m[p.prefix]=p.num; writeLast();
}
function nextNo(key){
  if(!key) return '';
  var n=Math.max(getSeq(key),lastMap()[key]||0)+1;
  return key+pad(n,3);
}

/* ============ 状态 ============ */
function defaultState(){
  return {
    type:'ty',dept:'',deptOn:true,attachOn:true,title:'',no:'',date:'',to:'',from:'',body:'',
    tableOn:false,rows:[],attach:'',signer:'',cc:'',
    logo:'',accent:'#E60012',frame:false,
    ccOn:true,signerOn:true,replyOn:true,replyMode:'days',replyDays:3,
    tailOn:true,tailText:TAIL_DEFAULT,
    attachImgs:[],perPage:2
  };
}
var state=defaultState();
var noDateKey='';
var noManual=false;

/* ============ 渲染：正文 ============ */

/* 页眉：首页显示 Logo + 标题 + 编号行，续页只保留编号行 */
function noticeHeadHtml(cont){
  var title=state.title||'通　　知';
  var dept=state.deptOn===false?'':String(state.dept||'').trim();
  var h='<div class="doc-head'+(cont?' cont':'')+'">';
  if(!cont){
    if(state.logo){
      h+='<div class="hdr"><div class="slot left"><img class="logo" src="'+state.logo+'" alt="Logo"></div>'
        +'<div class="slot right"></div></div>';
    }
    h+='<h1 class="doc-title">'+esc(title)+'</h1>';
  }
  if(dept||state.no){
    h+='<div class="no-line"><span class="dept">'+esc(dept)+'</span>'
      +(state.no?'<span class="no-txt">编　号：'+esc(state.no)+'</span>':'')
      +'</div>';
  }
  h+='<div class="doc-rule"></div><div class="doc-rule thin"></div></div>';
  return h;
}

/* 回复要求整行（限 N 日内回复 / 无需回复） */
function replyLineHtml(){
  if(state.replyOn===false) return '';
  var mode=state.replyMode==='none'?'none':'days';
  var day=parseInt(state.replyDays,10)||3;
  return '<div class="reply-line">'
       +  '<span class="opt"><span class="box'+(mode==='days'?' on':'')+'">'+(mode==='days'?'✓':'')+'</span>请 '+day+' 日内回复</span>'
       +  '<span class="opt"><span class="box'+(mode==='none'?' on':'')+'">'+(mode==='none'?'✓':'')+'</span>无需回复</span>'
       + '</div>';
}

/* 页面骨架（含页脚；页脚内容后填，避免重复拼大串） */
function pageShell(head){
  return head
       + '<div class="flow"></div>'
       + replyLineHtml()
       + '<div class="foot"><div class="foot-main"></div><div class="foot-pg"></div></div>';
}

/* 离屏量测页常驻复用：只换内容、不反复创建销毁 */
var _probe={host:null,A:null,B:null,keyA:'',keyB:'',limA:0,limB:0};
function ensureProbes(){
  if(_probe.A) return _probe;
  var host=document.createElement('div');
  host.id='measure-host';
  host.setAttribute('aria-hidden','true');
  var A=document.createElement('article'); A.className='page page-notice';
  var B=document.createElement('article'); B.className='page page-notice';
  host.appendChild(A); host.appendChild(B);
  document.body.appendChild(host);
  _probe.host=host; _probe.A=A; _probe.B=B;
  return _probe;
}
/* 正文可用高度 = 页脚顶边 - 正文区顶边 - 回复要求高度 - 4px 余量 */
function flowLimit(art){
  var f=art.querySelector('.flow').getBoundingClientRect();
  var foot=art.querySelector('.foot').getBoundingClientRect();
  var reply=art.querySelector('.reply-line');
  var repH=reply?reply.getBoundingClientRect().height+6:0;
  return Math.max(40,foot.top-f.top-repH-4);
}

/* 分页：① 批量量测（一次布局） ② 纯数学装页（只搬节点） */
function packNotice(items,foot){
  var p=ensureProbes();
  var headFirst=noticeHeadHtml(false);
  var headRest=noticeHeadHtml(true);
  var rep=replyLineHtml();
  var footHtml=foot?foot.outerHTML:'';

  var keyA=headFirst+'\u0001'+rep+'\u0001'+footHtml;
  var keyB=headRest+'\u0001'+rep+'\u0001'+footHtml;

  if(p.keyA!==keyA){
    p.A.innerHTML=pageShell(headFirst);
    if(foot) p.A.querySelector('.foot-main').appendChild(foot.cloneNode(true));
    p.limA=flowLimit(p.A);
    p.keyA=keyA;
  }
  if(p.keyB!==keyB){
    p.B.innerHTML=pageShell(headRest);
    if(foot) p.B.querySelector('.foot-main').appendChild(foot.cloneNode(true));
    p.limB=flowLimit(p.B);
    p.keyB=keyB;
  }

  /* ① 量测：全部条目一次性挂进量测页，随后一次性读几何 */
  var flowA=p.A.querySelector('.flow');
  flowA.textContent='';
  for(var i=0;i<items.length;i++) flowA.appendChild(items[i].table||items[i].node);

  var flowRect=flowA.getBoundingClientRect();
  var kids=flowA.children;
  var n=kids.length;
  var tops=new Array(n);
  for(var k=0;k<n;k++) tops[k]=kids[k].getBoundingClientRect().top-flowRect.top;
  var flowH=flowA.getBoundingClientRect().height;
  for(var j=0;j<items.length;j++){
    items[j].advance=((j+1<n)?tops[j+1]:flowH)-tops[j];
  }

  /* 明细表：行顶边到下一行顶边即该行占高，跨页不会漏算边框 */
  for(var t=0;t<items.length;t++){
    var it=items[t];
    if(!it.table) continue;
    var rows=it.table.tBodies[0]?Array.prototype.slice.call(it.table.tBodies[0].rows):[];
    var tRect=it.table.getBoundingClientRect();
    var rowTops=rows.map(function(r){ return r.getBoundingClientRect().top; });
    it.rows=rows;
    it.headAdv=rowTops.length?(rowTops[0]-tRect.top):tRect.height;
    it.rowH=rowTops.map(function(top,idx){
      var next=(idx+1<rowTops.length)?rowTops[idx+1]:(tRect.top+tRect.height);
      return next-top;
    });
  }

  /* ② 装页 */
  var pages=[], cur=null, used=0, lim=0;

  function newPage(){
    var art=document.createElement('article');
    art.className='page page-notice';
    art.innerHTML=pageShell(pages.length===0?headFirst:headRest);
    pages.push(art);
    cur=art.querySelector('.flow');
    used=0;
    lim=pages.length===1?p.limA:p.limB;
  }
  newPage();

  function makeTable(job){
    var table=document.createElement('table');
    table.className='detail';
    var tbody=document.createElement('tbody');
    table.appendChild(job.head.cloneNode(true));
    table.appendChild(tbody);
    cur.appendChild(table);
    used+=job.headAdv;
    return tbody;
  }
  function putTable(job){
    var tbody=null;
    for(var r=0;r<job.rows.length;r++){
      var h=job.rowH[r]||0;
      if(!tbody){
        if(used>0&&used+job.headAdv+h>lim) newPage();
        tbody=makeTable(job);
      }else if(used+h>lim){
        newPage();
        tbody=makeTable(job);
      }
      tbody.appendChild(job.rows[r]);        /* 搬节点，不复制 */
      used+=h;
    }
    used+=0.5;                                /* 亚像素余量 */
  }

  for(var q=0;q<items.length;q++){
    var item=items[q];
    if(item.table){ putTable(item); continue; }
    if(used>0&&used+item.advance>lim) newPage();
    cur.appendChild(item.node);
    used+=item.advance;
  }

  /* 回复要求与抄送只保留在最后一页 */
  var lastIdx=pages.length-1;
  for(var pi=0;pi<lastIdx;pi++){
    var rl=pages[pi].querySelector('.reply-line');
    if(rl) rl.remove();
    var fm=pages[pi].querySelector('.foot-main');
    if(fm) fm.textContent='';
  }
  if(foot){
    var lastFm=pages[lastIdx].querySelector('.foot-main');
    if(lastFm) lastFm.appendChild(foot);
  }
  /* 量测结果已缓存，量测页内容可以清空，后续整篇重排更轻 */
  flowA.textContent='';
  var fmA=p.A.querySelector('.foot-main'); if(fmA) fmA.textContent='';
  var flowB=p.B.querySelector('.flow'); if(flowB) flowB.textContent='';
  var fmB=p.B.querySelector('.foot-main'); if(fmB) fmB.textContent='';

  return pages.map(function(art){
    return {node:art,pg:art.querySelector('.foot-pg')};
  });
}

/* 正文条目：直接建 DOM，省掉 HTML 解析 */
function buildNoticeItems(){
  var items=[];

  if(state.to) items.push({node:el('div','to-line',state.to+'：')});

  var ps=lines(state.body);
  if(ps.length){
    for(var i=0;i<ps.length;i++) items.push({node:el('p','',ps[i])});
  }else{
    var ph=el('p','','（正文内容将显示在这里）');
    ph.style.color='#c2c8d0';
    items.push({node:ph});
  }

  if(state.tableOn){
    var rows=state.rows.filter(function(r){ return ((r.a||'').trim()||(r.b||'').trim()); });
    if(rows.length){
      var table=document.createElement('table');
      table.className='detail';
      var thead=document.createElement('thead');
      var htr=document.createElement('tr');
      var th1=el('th','','序号'); th1.style.width='54px';
      var th2=el('th','','检查项目'); th2.style.width='25%';
      var th3=el('th','','内容 / 要求');
      appendAll(htr,[th1,th2,th3]);
      thead.appendChild(htr);
      var tbody=document.createElement('tbody');
      for(var r=0;r<rows.length;r++){
        var tr=document.createElement('tr');
        appendAll(tr,[el('td','idx',r+1),el('td','',rows[r].a||''),el('td','',rows[r].b||'')]);
        tbody.appendChild(tr);
      }
      table.appendChild(thead);
      table.appendChild(tbody);
      items.push({table:table,head:thead});
    }
  }

  if(state.tailOn!==false){
    lines(state.tailText).forEach(function(t){ items.push({node:el('p','',t)}); });
  }

  var ats=state.attachOn===false?[]:lines(state.attach);
  if(ats.length){
    var box=el('div','attach');
    box.appendChild(el('b','','附件：'));
    if(ats.length===1){
      box.appendChild(document.createTextNode(ats[0]));
    }else{
      var ol=document.createElement('ol');
      for(var a=0;a<ats.length;a++) ol.appendChild(el('li','',ats[a]));
      box.appendChild(ol);
    }
    items.push({node:box});
  }

  var sg=el('div','sign');
  if(state.from) sg.appendChild(el('div','unit',state.from));
  sg.appendChild(el('div','stamp-note','（盖章）'));
  sg.appendChild(el('div','',cnDate(state.date)||'　　年　　月　　日'));
  if(state.signerOn!==false&&state.signer){
    var sd=el('div','','签发人：'+state.signer);
    sd.style.fontSize='15px';
    sg.appendChild(sd);
  }
  items.push({node:sg});

  return items;
}

function buildFootNode(){
  if(state.ccOn===false||!state.cc) return null;
  var foot=document.createElement('div');
  foot.appendChild(el('span','k','抄　送：'));
  foot.appendChild(el('span','',state.cc));
  return foot;
}

/* ============ 渲染：附件页 ============ */
function buildAttPages(){
  var imgs=state.attachOn===false?[]:state.attachImgs;
  var per=[1,2,6].indexOf(state.perPage)>=0?state.perPage:2;
  var out=[];
  var headText=(state.title||'')+(state.no?'（'+state.no+'）':'');

  for(var i=0;i<imgs.length;i+=per){
    var chunk=imgs.slice(i,i+per);
    var art=document.createElement('article');
    art.className='page page-att';

    var head=el('div','att-head');
    head.appendChild(el('b','','附　件'));
    head.appendChild(el('span','',headText));

    var grid=el('div','att-grid g'+per);
    for(var j=0;j<chunk.length;j++){
      var it=chunk[j];
      var num=i+j+1;
      var photo=el('div','att-photo');
      var img=document.createElement('img');
      img.alt='';
      img.decoding='async';
      img.src=it.url;
      photo.appendChild(img);
      var cap=(it.cap||'').trim();
      if(cap) photo.appendChild(el('div','att-cap','图'+num+'：'+cap));

      var inner=el('div','att-inner');
      inner.appendChild(photo);
      var cell=el('div','att-cell');
      cell.appendChild(inner);
      grid.appendChild(cell);
    }

    var foot=el('div','foot');
    var fm=el('div','foot-main');
    var pg=el('div','foot-pg');
    appendAll(foot,[fm,pg]);

    appendAll(art,[head,grid,foot]);
    out.push({node:art,pg:pg});
  }
  return out;
}

/* ============ 渲染调度：签名短路 + 分区重建 ============ */
var pagesEl=null, pgNotice=null, pgAtt=null;
var _noticePages=[], _attPages=[];
var _nSig='', _aSig='';

function noticeSignature(){
  var logo=state.logo||'';
  return [
    state.type,state.title,state.no,state.dept,state.deptOn?1:0,state.to,state.body,
    state.tableOn?1:0,
    state.rows.map(function(r){ return (r.a||'')+'\u0002'+(r.b||''); }).join('\u0001'),
    state.tailOn?1:0,state.tailText,
    state.attachOn?1:0,state.attach,
    state.from,state.date,state.signer,state.signerOn?1:0,state.cc,state.ccOn?1:0,
    state.replyOn?1:0,state.replyMode,state.replyDays,
    logo.length+':'+logo.slice(0,24)+':'+logo.slice(-24)
  ].join('\u0000');
}
function attSignature(){
  var per=[1,2,6].indexOf(state.perPage)>=0?state.perPage:2;
  return [
    state.attachOn?1:0,per,state.title,state.no,
    state.attachImgs.map(function(it){
      var u=it.url||'';
      return u.length+':'+u.slice(-24)+':'+(it.cap||'');
    }).join('\u0001')
  ].join('\u0000');
}

function mountGroup(group,list){
  var frag=document.createDocumentFragment();
  for(var i=0;i<list.length;i++) frag.appendChild(list[i].node);
  group.replaceChildren(frag);
}

function updatePageNumbers(){
  var total=_noticePages.length+_attPages.length;
  var i,pg;
  for(i=0;i<_noticePages.length;i++){
    pg=_noticePages[i].pg;
    if(pg) pg.textContent='第 '+(i+1)+' 页 / 共 '+total+' 页';
  }
  for(i=0;i<_attPages.length;i++){
    pg=_attPages[i].pg;
    if(pg) pg.textContent='第 '+(_noticePages.length+i+1)+' 页 / 共 '+total+' 页';
  }
}

function render(){
  var nSig=noticeSignature();
  if(nSig!==_nSig){
    _nSig=nSig;
    _noticePages=packNotice(buildNoticeItems(),buildFootNode());
    mountGroup(pgNotice,_noticePages);
  }
  var aSig=attSignature();
  var attChanged=false;
  if(aSig!==_aSig){
    _aSig=aSig;
    _attPages=buildAttPages();
    mountGroup(pgAtt,_attPages);
    attChanged=true;
  }
  updatePageNumbers();
  if(attChanged) fitAttImages();
  fitPage();
}

/* ============ 附件图片按格子等比缩放 ============ */
var _fitRAF=0;
function fitAttImages(){
  var cells=pagesEl.querySelectorAll('.att-cell');
  if(!cells.length) return;

  var pending=false;
  var list=[];
  var i,img;
  /* 统一清空内联尺寸（批量写） */
  for(i=0;i<cells.length;i++){
    img=cells[i].querySelector('img');
    if(!img) continue;
    if(!img.complete) pending=true;
    img.style.maxWidth='';
    img.style.maxHeight='';
    list.push({cell:cells[i],img:img});
  }

  /* 批量读 */
  var plan=[];
  for(i=0;i<list.length;i++){
    var cell=list[i].cell;
    var availH=cell.clientHeight-10;
    var availW=cell.clientWidth-2;
    var grid=cell.parentNode;
    /* 6 张/页时末页只剩一张：格子铺满整行，图片仍按单格宽度居中 */
    if(grid.classList.contains('g6')&&grid.children.length===1&&cell===grid.firstElementChild){
      var gap=parseFloat(getComputedStyle(grid).columnGap)||0;
      availW=Math.max(60,(grid.clientWidth-gap)/2-2);
    }
    plan.push({img:list[i].img,w:availW,h:availH});
  }

  /* 批量写 */
  for(i=0;i<plan.length;i++){
    if(plan[i].h>0) plan[i].img.style.maxHeight=plan[i].h+'px';
    if(plan[i].w>0) plan[i].img.style.maxWidth=plan[i].w+'px';
  }

  /* 图片尚未解码完成时，下一帧再校一次（最多一次） */
  if(pending&&!_fitRAF){
    _fitRAF=requestAnimationFrame(function(){ _fitRAF=0; fitAttImages(); });
  }
}

/* ============ 纸张缩放适配 ============ */
var _fitPageRAF=0;
function scheduleFitPage(){
  if(_fitPageRAF) return;
  _fitPageRAF=requestAnimationFrame(function(){ _fitPageRAF=0; fitPage(); });
}
function fitPage(){
  var fit=$('fit'),stage=$('stage');
  if(!fit||!stage) return;
  var w=pagesEl.offsetWidth||PAGE_W;
  var h=pagesEl.offsetHeight||1123;
  var avail=stage.clientWidth-48;
  var s=Math.min(1,avail/w);
  if(s<0.3) s=0.3;
  fit.style.transform='scale('+s+')';
  fit.style.marginBottom=(-(h*(1-s)))+'px';
}

/* ============ 表单 <-> state ============ */
var MAP={fDept:'dept',fTitle:'title',fNo:'no',fDate:'date',fTo:'to',fFrom:'from',
         fBody:'body',fAttach:'attach',fSigner:'signer',fCC:'cc'};

function fillForm(){
  for(var id in MAP){
    if(MAP.hasOwnProperty(id)){
      var node=$(id);
      if(node) node.value=state[MAP[id]]||'';
    }
  }
  $('fType').value=state.type||'ty';
  $('fTableOn').checked=!!state.tableOn;
  $('fDeptOn').checked=state.deptOn!==false;
  $('fAttachOn').checked=state.attachOn!==false;
  $('fCcOn').checked=state.ccOn!==false;
  $('fSignerOn').checked=state.signerOn!==false;
  $('fTailOn').checked=state.tailOn!==false;
  $('fTailText').value=state.tailText||'';
  $('fReplyOn').checked=state.replyOn!==false;
  $('fReplyDays').checked=state.replyMode!=='none';
  $('fReplyNone').checked=state.replyMode==='none';
  $('fReplyN').value=state.replyDays||3;
  $('fFrame').checked=!!state.frame;
  $('fPerPage').value=String([1,2,6].indexOf(state.perPage)>=0?state.perPage:2);
  $('fBody').placeholder=(PRESETS[state.type]||PRESETS.ty).ph;
  syncSwatches();
  renderThumbs();
  renderAttList();
  renderRowEditor();
}

/* ============ 页眉图片 ============ */
function renderThumbs(){
  var box=$('thumbLogo'),src=state.logo;
  box.innerHTML=src?'<img src="'+src+'" alt="">':'未选择';
}

/* 读取并等比压缩图片，返回 Promise<dataURL|null> */
function readImage(file,opts){
  return new Promise(function(resolve){
    if(!file||!/^image\//.test(file.type)){ toast('请选择图片文件'); resolve(null); return; }
    var fr=new FileReader();
    fr.onerror=function(){ toast('图片读取失败'); resolve(null); };
    fr.onload=function(){
      var img=new Image();
      img.onload=function(){
        var max=(opts&&opts.max)||640;
        var s=Math.min(1,max/Math.max(img.width,img.height));
        var c=document.createElement('canvas');
        c.width=Math.max(1,Math.round(img.width*s));
        c.height=Math.max(1,Math.round(img.height*s));
        var ctx=c.getContext('2d');
        if(opts.type==='image/jpeg'){ ctx.fillStyle='#fff'; ctx.fillRect(0,0,c.width,c.height); }
        ctx.drawImage(img,0,0,c.width,c.height);
        var out;
        try{ out=c.toDataURL(opts.type||'image/png',opts.quality); }
        catch(e){ out=fr.result; }
        img.src='';
        resolve(out);
      };
      img.onerror=function(){ toast('图片解析失败，换一张试试'); resolve(null); };
      img.src=fr.result;
    };
    fr.readAsDataURL(file);
  });
}
/* 并发限流：多图处理比串行快，又不至于一次解码太多撑爆内存 */
function mapLimit(list,limit,fn){
  var out=new Array(list.length);
  var next=0;
  function worker(){
    if(next>=list.length) return Promise.resolve();
    var i=next++;
    return fn(list[i]).then(function(v){ out[i]=v; return worker(); });
  }
  var runners=[];
  for(var i=0;i<Math.min(limit,list.length);i++) runners.push(worker());
  return Promise.all(runners).then(function(){ return out; });
}

function pickImage(kind){
  var input=$(kind==='att'?'fileAtt':'fileLogo');
  input.value='';
  input.click();
}

$('fileLogo').addEventListener('change',function(){
  var f=this.files&&this.files[0];
  this.value='';
  if(!f) return;
  readImage(f,{max:640,type:'image/png'}).then(function(url){
    if(!url) return;
    state.logo=url;
    renderThumbs(); touchImgs(); scheduleRender(); scheduleSave();
    toast('Logo 已添加');
  });
});

function renderAttList(){
  var box=$('attList'),caps=$('attCaps');
  if(!box) return;
  if(!state.attachImgs.length){
    box.innerHTML='<div class="empty">还没有附件图片</div>';
    if(caps) caps.innerHTML='';
    return;
  }
  var thumbs=[],capRows=[];
  for(var i=0;i<state.attachImgs.length;i++){
    var it=state.attachImgs[i];
    thumbs.push('<div class="ai"><img src="'+it.url+'" alt="" loading="lazy" decoding="async">'
      +'<button data-del-att="'+i+'" title="删除">×</button></div>');
    capRows.push('<div class="row"><span>图 '+(i+1)+'</span>'
      +'<input type="text" data-cap="'+i+'" value="'+esc(it.cap||'')+'" placeholder="图片说明（可留空）"></div>');
  }
  box.innerHTML=thumbs.join('');
  if(caps) caps.innerHTML=capRows.join('');
}

$('attCaps').addEventListener('input',function(e){
  var t=e.target;
  if(t.tagName!=='INPUT') return;
  var i=+t.getAttribute('data-cap');
  if(state.attachImgs[i]) state.attachImgs[i].cap=t.value;
  touchImgs();
  scheduleRender(); scheduleSave();
});

$('fileAtt').addEventListener('change',function(){
  var files=Array.prototype.slice.call(this.files||[]);
  this.value='';
  if(!files.length) return;
  toast('正在处理 '+files.length+' 张图片…');
  mapLimit(files,3,function(f){
    return readImage(f,{max:1000,type:'image/jpeg',quality:0.82});
  }).then(function(urls){
    var added=0;
    for(var i=0;i<urls.length;i++){
      if(urls[i]){ state.attachImgs.push({url:urls[i],cap:''}); added++; }
    }
    if(!added){ toast('未识别到可用图片'); return; }
    renderAttList(); touchImgs(); scheduleRender(); scheduleSave();
    toast('已添加 '+added+' 张附件');
  });
});

$('fPerPage').addEventListener('change',function(){
  state.perPage=parseInt(this.value,10)||2;
  if([1,2,6].indexOf(state.perPage)<0) state.perPage=2;
  scheduleRender(); scheduleSave();
});

document.querySelector('.panel').addEventListener('click',function(e){
  var pb=e.target.closest('[data-pick]');
  if(pb){ pickImage(pb.getAttribute('data-pick')); return; }
  var da=e.target.closest('[data-del-att]');
  if(da){
    state.attachImgs.splice(+da.getAttribute('data-del-att'),1);
    renderAttList(); touchImgs(); scheduleRender(); scheduleSave();
    return;
  }
  var cb=e.target.closest('[data-clear]');
  if(cb){
    var k=cb.getAttribute('data-clear');
    if(k==='att'){
      if(!state.attachImgs.length) return;
      if(!confirm('确定清空全部附件图片？')) return;
      state.attachImgs=[];
      renderAttList(); touchImgs(); scheduleRender(); scheduleSave();
      toast('已清空附件');
      return;
    }
    state.logo='';
    renderThumbs(); touchImgs(); scheduleRender(); scheduleSave();
    toast('已移除');
  }
});

function renderRowEditor(){
  var box=$('tblRows');
  var html='';
  for(var i=0;i<state.rows.length;i++){
    var r=state.rows[i];
    html+='<div class="tbl-row"><div class="idx">'+(i+1)+'</div>'
        +  '<input type="text" data-i="'+i+'" data-k="a" placeholder="检查项目" value="'+esc(r.a)+'">'
        +  '<input type="text" data-i="'+i+'" data-k="b" placeholder="内容 / 要求" value="'+esc(r.b)+'">'
        +  '<button class="del" data-del="'+i+'" title="删除该行">×</button></div>';
  }
  if(!state.rows.length) html+='<div class="hint" style="margin-bottom:6px;">勾选「附明细表」后可添加表格行。</div>';
  box.innerHTML=html;
  var ed=$('tblEditor');
  ed.style.opacity=state.tableOn?1:.45;
  ed.style.pointerEvents=state.tableOn?'auto':'none';
}

/* ============ 渲染节流：同一帧只重绘一次 ============ */
var _renderRAF=0;
function scheduleRender(){
  if(_renderRAF) return;
  _renderRAF=requestAnimationFrame(function(){ _renderRAF=0; render(); });
}

/* ============ 草稿保存：文字与图片分开写 ============ */
var _saveTimer=0,_lastText='',_lastImgVer=-1,_imgVer=0;
function touchImgs(){ _imgVer++; }
function scheduleSave(){
  if(_saveTimer) clearTimeout(_saveTimer);
  _saveTimer=setTimeout(flushSave,300);
}
function flushSave(){
  _saveTimer=0;
  var logo=state.logo,attachImgs=state.attachImgs;
  var rest={};
  for(var k in state){
    if(k!=='logo'&&k!=='attachImgs') rest[k]=state[k];
  }
  var text;
  try{ text=JSON.stringify(rest); }catch(e){ return; }
  if(text!==_lastText){
    try{ localStorage.setItem(KEY,text); _lastText=text; }
    catch(e){ toast('草稿未能保存'); }
  }
  if(_imgVer!==_lastImgVer){
    var imgs;
    try{ imgs=JSON.stringify({logo:logo,attachImgs:attachImgs}); }catch(e){ return; }
    try{ localStorage.setItem(IMG_KEY,imgs); _lastImgVer=_imgVer; }
    catch(e){ toast('图片较大，草稿未能保存'); }
  }
}

function toast(msg){
  var t=$('toast');
  t.textContent=msg;
  t.classList.add('on');
  clearTimeout(t._t);
  t._t=setTimeout(function(){ t.classList.remove('on'); },1800);
}

/* ============ 事件绑定 ============ */
/* 日期改动时，自动生成的编号同步更新其中的年月日 */
function syncNoWithDate(newDate){
  var code=(PRESETS[state.type]||{}).prefix;
  var p=parseNo(state.no);
  if(!code||!p.num){ noDateKey=newDate; return; }
  var oldPfx=prefixForDate(code,noDateKey||state.date);
  if(p.prefix!==oldPfx){ noDateKey=newDate; return; }   /* 手改过编号则不跟随 */
  var np=prefixForDate(code,newDate);
  noDateKey=newDate;
  if(np===p.prefix) return;
  state.no=np+pad(p.num,3);
  $('fNo').value=state.no;
  setLast(state.no);
  setSeq(np,p.num);
}

$('fDate').addEventListener('input',function(){
  syncNoWithDate(this.value);
  scheduleRender(); scheduleSave();
});

Object.keys(MAP).forEach(function(id){
  var input=$(id);
  if(!input) return;
  input.addEventListener('input',function(){
    state[MAP[id]]=input.value;
    if(id==='fNo'){ setLast(input.value); noManual=true; }
    scheduleRender(); scheduleSave();
  });
});

$('fType').addEventListener('change',function(){
  var p=PRESETS[this.value]||PRESETS.ty;
  state.type=this.value;
  state.title=p.title;
  /* 编号前缀始终跟随通知类型：前缀随类型换，序号取该类型当天已用/下一个号 */
  var wantKey=defaultPrefix(p.prefix);
  if(wantKey) state.no=nextNo(wantKey);
  $('fTitle').value=state.title;
  $('fNo').value=state.no;
  $('fBody').placeholder=p.ph;
  noManual=false;
  noDateKey=state.date||'';
  scheduleRender(); scheduleSave();
});

$('fTableOn').addEventListener('change',function(){
  state.tableOn=this.checked;
  if(state.tableOn&&!state.rows.length){
    state.rows=[{a:'',b:''},{a:'',b:''},{a:'',b:''}];
  }
  renderRowEditor(); scheduleRender(); scheduleSave();
});

$('tblRows').addEventListener('input',function(e){
  var t=e.target;
  if(t.tagName!=='INPUT') return;
  var i=+t.getAttribute('data-i'),k=t.getAttribute('data-k');
  if(state.rows[i]) state.rows[i][k]=t.value;
  scheduleRender(); scheduleSave();
});

$('tblRows').addEventListener('click',function(e){
  var b=e.target.closest('[data-del]');
  if(!b) return;
  state.rows.splice(+b.getAttribute('data-del'),1);
  renderRowEditor(); scheduleRender(); scheduleSave();
});

$('btnAddRow').addEventListener('click',function(){
  state.tableOn=true;
  $('fTableOn').checked=true;
  state.rows.push({a:'',b:''});
  renderRowEditor(); scheduleRender(); scheduleSave();
});

function syncSwatches(){
  var list=document.querySelectorAll('.sw');
  for(var i=0;i<list.length;i++){
    list[i].classList.toggle('on',list[i].getAttribute('data-accent')===state.accent);
  }
  var nm=$('accentName');
  if(nm) nm.textContent=ACCENT_NAME[state.accent]||'';
}

/* 配色/外框只改 CSS，不重建页面 */
function applyAccent(){
  pagesEl.style.setProperty('--doc-accent',state.accent||'#E60012');
}
function applyFrame(){
  pagesEl.classList.toggle('framed',!!state.frame);
}

$('swatches').addEventListener('click',function(e){
  var b=e.target.closest('.sw');
  if(!b) return;
  state.accent=b.getAttribute('data-accent');
  syncSwatches(); applyAccent(); scheduleSave();
});

$('fAttachOn').addEventListener('change',function(){
  state.attachOn=this.checked; scheduleRender(); scheduleSave();
});
$('fDeptOn').addEventListener('change',function(){
  state.deptOn=this.checked; scheduleRender(); scheduleSave();
});
$('fSignerOn').addEventListener('change',function(){
  state.signerOn=this.checked; scheduleRender(); scheduleSave();
});
$('fCcOn').addEventListener('change',function(){
  state.ccOn=this.checked; scheduleRender(); scheduleSave();
});
$('fTailOn').addEventListener('change',function(){
  state.tailOn=this.checked; scheduleRender(); scheduleSave();
});
$('fTailText').addEventListener('input',function(){
  state.tailText=this.value; scheduleRender(); scheduleSave();
});
$('fReplyOn').addEventListener('change',function(){
  state.replyOn=this.checked; scheduleRender(); scheduleSave();
});
['fReplyDays','fReplyNone'].forEach(function(id){
  $(id).addEventListener('change',function(){
    state.replyMode=this.value; scheduleRender(); scheduleSave();
  });
});
$('fReplyN').addEventListener('input',function(){
  state.replyDays=Math.max(1,Math.min(30,parseInt(this.value,10)||3));
  scheduleRender(); scheduleSave();
});
$('fFrame').addEventListener('change',function(){
  state.frame=this.checked; applyFrame(); scheduleSave();
});

$('btnNew').addEventListener('click',function(){
  if(lines(state.body).length&&!confirm('「新建一张」会清空正文、受文单位、明细和附件，编号自动 +1。\n当前内容如未保存为文件将丢失，确定继续？')) return;

  var code=(PRESETS[state.type]||{}).prefix||'';
  state.date=todayStr();                    /* 先归到今天，编号年月才对得上 */
  var p=parseNo(state.no);
  var key=defaultPrefix(code)||p.prefix;
  var next='';
  if(key){
    if(noManual&&p.num){                    /* 手改过：接着手改的序号往下排 */
      var n=p.num+1;
      next=key+pad(n,3);
      setSeqForce(key,n);
    }else{
      next=assignNext(key,p.num);
    }
  }
  noManual=false;

  state.no=next;
  state.body='';
  state.to='';
  state.rows=[{a:'',b:''},{a:'',b:''},{a:'',b:''}];
  state.attach='';
  state.attachImgs=[];
  state.signer='';

  $('fNo').value=next;
  $('fBody').value='';
  $('fTo').value='';
  $('fAttach').value='';
  $('fSigner').value='';
  $('fDate').value=state.date;
  noDateKey=state.date;
  if(next) setLast(next);
  renderAttList(); renderRowEditor(); touchImgs(); scheduleRender(); scheduleSave();
  toast(next?('已新建：'+next):'已清空，可手动填写编号');
});

/* ============ 主题 ============ */
function applyTheme(t){
  var dark=t==='dark';
  document.documentElement.setAttribute('data-theme',dark?'dark':'light');
  var btn=$('btnTheme');
  if(btn){
    btn.textContent=dark?'☀ 浅色':'🌙 深色';
    btn.setAttribute('aria-pressed',dark?'true':'false');
  }
}
$('btnTheme').addEventListener('click',function(){
  var next=document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark';
  try{ localStorage.setItem(THEME_KEY,next); }catch(e){}
  applyTheme(next);
  toast(next==='dark'?'已切换到深色主题':'已切换到浅色主题');
});

$('btnPrint').addEventListener('click',function(){
  render();
  setTimeout(function(){ window.print(); },60);
});

$('btnCopy').addEventListener('click',function(){
  var out=[];
  out.push(state.title||'通知');
  if(state.deptOn!==false&&state.dept) out.push('部门：'+state.dept);
  if(state.no) out.push('编号：'+state.no);
  out.push('');
  if(state.to) out.push(state.to+'：');
  lines(state.body).forEach(function(t){ out.push('　　'+t); });
  if(state.tailOn!==false) lines(state.tailText).forEach(function(t){ out.push('　　'+t); });
  if(state.replyOn!==false){
    out.push('');
    out.push(state.replyMode==='none'
      ? '□ 请　日内回复　　☑ 无需回复'
      : '☑ 请 '+(parseInt(state.replyDays,10)||3)+' 日内回复　　□ 无需回复');
  }
  if(state.tableOn){
    var rows=state.rows.filter(function(r){ return (r.a||'').trim()||(r.b||'').trim(); });
    if(rows.length){
      out.push('');
      rows.forEach(function(r,i){ out.push((i+1)+'. '+r.a+'　'+r.b); });
    }
  }
  var ats=state.attachOn===false?[]:lines(state.attach);
  if(ats.length) out.push('','附件：'+ats.join('；'));
  out.push('');
  if(state.from) out.push(state.from);
  out.push(cnDate(state.date)||'');
  if(state.signerOn!==false&&state.signer) out.push('签发人：'+state.signer);
  if(state.cc) out.push('抄送：'+state.cc);
  var text=out.filter(function(x){ return x!==undefined; }).join('\n');

  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(function(){ toast('已复制到剪贴板'); },
      function(){ fallbackCopy(text); });
  }else{
    fallbackCopy(text);
  }
});

function fallbackCopy(text){
  var ta=document.createElement('textarea');
  ta.value=text;
  ta.style.position='fixed'; ta.style.left='-9999px';
  document.body.appendChild(ta);
  ta.select();
  try{ document.execCommand('copy'); toast('已复制到剪贴板'); }
  catch(e){ toast('复制失败，请手动选择文字'); }
  document.body.removeChild(ta);
}

$('btnClear').addEventListener('click',function(){
  if(!confirm('确定清空所有已填内容？')) return;
  var t=state.type,per=state.perPage;
  state=defaultState();
  state.type=t;
  state.perPage=[1,2,6].indexOf(per)>=0?per:2;
  state.date=todayStr();
  noDateKey=state.date;
  noManual=false;
  touchImgs();
  fillForm(); applyAccent(); applyFrame(); scheduleRender(); scheduleSave();
  toast('已清空');
});

$('btnSample').addEventListener('click',function(){
  var keepLogo=state.logo,per=state.perPage;
  var today=todayStr();
  var pad2=function(n){ return ('0'+n).slice(-2); };
  var d=new Date();
  var cnToday=d.getFullYear()+' 年 '+pad2(d.getMonth()+1)+' 月 '+pad2(d.getDate())+' 日';
  var due=new Date(d.getTime()+7*86400000);
  var dueDate=due.getFullYear()+' 年 '+pad2(due.getMonth()+1)+' 月 '+pad2(due.getDate())+' 日';
  var key=prefixForDate('GL',today);        /* 示例编号跟随当天日期 */

  state=defaultState();
  state.type='zg';
  state.dept='工程管理部';
  state.title='工程管理通知';
  state.no=key?nextNo(key):'';
  state.date=today;
  state.to='××建筑工程有限公司 ××项目部';
  state.from='××建设监理有限公司 ××项目监理部';
  state.body='我部于 '+cnToday+'对施工现场进行巡视检查，发现你单位在混凝土浇筑、临时用电及安全防护方面存在下列问题，现通知你单位按下列要求整改。';
  state.tableOn=true;
  state.rows=[
    {a:'混凝土浇筑',b:'三层顶板局部出现蜂窝麻面，未按方案进行振捣与养护。'},
    {a:'临时用电',b:'二级配电箱未设置防雨措施，箱内接线混乱，缺少漏电保护。'},
    {a:'安全防护',b:'四层临边防护栏杆缺失约 12 米，未挂设安全网。'},
    {a:'材料堆放',b:'钢筋原材露天堆放未垫高覆盖，标识牌缺失。'}
  ];
  state.attach='现场检查照片 4 张';
  state.signer='张××';
  state.cc='建设单位工程部';
  state.logo=keepLogo;
  state.tailText='现责令你单位于 '+dueDate+'前完成整改，整改完成后报我部复查；逾期未整改或整改不合格的，将按合同约定予以处理。';
  state.perPage=[1,2,6].indexOf(per)>=0?per:2;

  noDateKey=state.date;
  noManual=false;
  touchImgs();
  fillForm(); applyAccent(); applyFrame(); scheduleRender(); scheduleSave(); setLast(state.no);
  toast('已载入示例内容');
});

/* ============ 初始化 ============ */
function loadDraft(){
  var raw=null;
  try{ raw=localStorage.getItem(KEY)||localStorage.getItem(LEGACY_KEY); }catch(e){}
  if(raw){
    try{
      var o=JSON.parse(raw);
      for(var k in state){ if(o[k]!==undefined) state[k]=o[k]; }
    }catch(e){}
  }
  var imgRaw=null;
  try{ imgRaw=localStorage.getItem(IMG_KEY); }catch(e){}
  if(imgRaw){
    try{
      var io=JSON.parse(imgRaw);
      if(io.logo) state.logo=io.logo;
      if(Array.isArray(io.attachImgs)) state.attachImgs=io.attachImgs;
    }catch(e){}
  }
}

function init(){
  pagesEl=$('pages'); pgNotice=$('pgNotice'); pgAtt=$('pgAtt');

  loadDraft();

  if(!Array.isArray(state.rows)) state.rows=[];
  if(!Array.isArray(state.attachImgs)) state.attachImgs=[];
  state.attachImgs=state.attachImgs.map(function(it){
    return typeof it==='string'?{url:it,cap:''}:{url:it.url,cap:it.cap||''};
  });
  if([1,2,6].indexOf(state.perPage)<0) state.perPage=2;
  if(state.dept===undefined) state.dept='';
  if(state.deptOn===undefined) state.deptOn=true;
  if(state.attachOn===undefined) state.attachOn=true;

  if(!state.to&&!state.body){
    state.to='××建筑工程有限公司 · ××项目项目部';
    state.cc='建设单位工程部、××监理有限公司';
    state.from='××建设监理有限公司 ××项目监理部';
    state.signer='张××';
    state.body='我部于 2026 年 12 月 12 日对施工现场进行巡视检查，发现你单位在混凝土浇筑、临时用电及安全防护方面存在下列问题。';
  }

  /* 日期默认取今天：草稿若是昨天的，自动归到今天 */
  var now=todayStr();
  if(!state.date||state.date!==now) state.date=now;
  if(!state.title) state.title=(PRESETS[state.type||'ty']||PRESETS.ty).title;
  if(!state.rows.length) state.rows=[{a:'',b:''},{a:'',b:''},{a:'',b:''}];

  /* 编号默认＝当天日期 + 当天流水（首次为 001）；跨天后自动改成今天的日期段 */
  var key=defaultPrefix((PRESETS[state.type||'ty']||{}).prefix);
  if(key){
    var m=/(\d{4})(\d{2})(\d{2})/.exec(parseNo(state.no).prefix);
    var stale=m&&(m[1]+'-'+m[2]+'-'+m[3])!==now;
    if(!state.no||stale) state.no=previewNo(key);
  }

  fillForm();
  applyTheme(document.documentElement.getAttribute('data-theme')||'light');
  applyAccent();
  applyFrame();
  noDateKey=state.date||'';
  noManual=false;
  render();
  scheduleSave();
}

/* ============ 布局：视口高度同步 ============ */
var _layoutEls=null;
function layoutEls(){
  if(_layoutEls) return _layoutEls;
  _layoutEls={
    top:document.querySelector('.topbar'),
    lay:document.querySelector('.layout'),
    panel:document.querySelector('.panel'),
    stage:document.querySelector('.stage')
  };
  return _layoutEls;
}
function syncTopH(){
  var e=layoutEls();
  var topH=e.top?e.top.offsetHeight:57;
  document.documentElement.style.setProperty('--topH',topH+'px');
  if(!e.lay||!e.panel||!e.stage) return;

  var vp=(window.visualViewport&&window.visualViewport.height)||0;
  var docH=document.documentElement.clientHeight||0;
  var avail=Math.max(vp,docH)-topH;

  if(window.innerWidth>980&&avail>240){
    var px=Math.floor(avail)+'px';
    document.documentElement.style.overflow='hidden';
    e.lay.style.height=px;
    e.lay.style.overflow='hidden';
    e.panel.style.height=px;
    e.panel.style.maxHeight=px;
    e.panel.style.overflowY='auto';
    e.stage.style.height=px;
    e.stage.style.overflow='auto';
  }else{
    document.documentElement.style.overflow='';
    e.lay.style.height='';
    e.lay.style.overflow='';
    e.panel.style.height='';
    e.panel.style.maxHeight='';
    e.panel.style.overflowY='visible';
    e.stage.style.height='';
    e.stage.style.overflow='visible';
  }
}

/* 滚轮直接驱动两栏滚动，避免嵌套滚动在部分环境下失效 */
function bindWheelScroll(){
  var panes=[layoutEls().panel,layoutEls().stage];
  panes.forEach(function(box){
    if(!box) return;
    box.addEventListener('wheel',function(e){
      if(e.ctrlKey||e.metaKey) return;                 /* 交给浏览器缩放 */
      var max=box.scrollHeight-box.clientHeight;
      if(max<=1) return;                               /* 本栏无需滚动 */

      var inner=e.target&&e.target.closest?e.target.closest('textarea, .att-list, .tbl-editor'):null;
      if(inner&&inner.scrollHeight>inner.clientHeight+1) return;   /* 内部可滚时保留原生 */

      var dy=e.deltaY;
      if(e.deltaMode===1) dy*=16;
      else if(e.deltaMode===2) dy*=box.clientHeight;
      if(!dy) return;

      box.scrollTop=Math.max(0,Math.min(max,box.scrollTop+dy));
      e.preventDefault();
    },{passive:false});
  });
}

bindWheelScroll();

syncTopH();
window.addEventListener('resize',syncTopH);
if(window.visualViewport) window.visualViewport.addEventListener('resize',syncTopH);

window.addEventListener('resize',scheduleFitPage);
if(window.ResizeObserver) new ResizeObserver(scheduleFitPage).observe($('pages'));
window.addEventListener('beforeprint',function(){
  fitAttImages();
  $('fit').style.transform='none';
});
window.addEventListener('afterprint',fitPage);

init();
})();
