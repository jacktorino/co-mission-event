import{r as e}from"./rolldown-runtime-XKyaHtl9.js";import{a as t,c as n,g as r,i,s as ee}from"./utils-mpeEN4d7.js";import{t as a}from"./button-B2Spu_JG.js";import{t as o}from"./certificate-fonts-Ct96x6_S.js";var te=t(),ne=e(r(),1),s=i();function c(e){let t=(0,te.c)(45),{element:n}=e,r;t[0]===n.style?r=t[1]:(r=n.style??{},t[0]=n.style,t[1]=r);let i=r,ee=`${n.x/10}%`,a=`${n.y/7.07}%`,ne=`${n.width/10}%`,c=`${n.height/7.07}%`,l=`rotate(${n.rotation}deg)`,u=i.opacity??1,d;t[2]!==n.zIndex||t[3]!==ee||t[4]!==a||t[5]!==ne||t[6]!==c||t[7]!==l||t[8]!==u?(d={left:ee,top:a,width:ne,height:c,zIndex:n.zIndex,transform:l,opacity:u},t[2]=n.zIndex,t[3]=ee,t[4]=a,t[5]=ne,t[6]=c,t[7]=l,t[8]=u,t[9]=d):d=t[9];let re=d,f=i.fontFamily?o[i.fontFamily]:void 0,p=i.fontSize?`${i.fontSize}px`:void 0,m=i.letterSpacing?`${i.letterSpacing}px`:void 0,h;t[10]!==i.borderColor||t[11]!==i.borderWidth||t[12]!==i.color||t[13]!==i.fill||t[14]!==i.fontStyle||t[15]!==i.fontWeight||t[16]!==i.lineHeight||t[17]!==i.textAlign||t[18]!==i.textDecoration||t[19]!==p||t[20]!==m||t[21]!==f?(h={color:i.color,backgroundColor:i.fill,borderColor:i.borderColor,borderWidth:i.borderWidth,fontFamily:f,fontSize:p,fontWeight:i.fontWeight,fontStyle:i.fontStyle,textDecoration:i.textDecoration,textAlign:i.textAlign,letterSpacing:m,lineHeight:i.lineHeight},t[10]=i.borderColor,t[11]=i.borderWidth,t[12]=i.color,t[13]=i.fill,t[14]=i.fontStyle,t[15]=i.fontWeight,t[16]=i.lineHeight,t[17]=i.textAlign,t[18]=i.textDecoration,t[19]=p,t[20]=m,t[21]=f,t[22]=h):h=t[22];let g=h,_;t[23]!==g||t[24]!==n.content||t[25]!==n.type?(_=n.type===`text`&&(0,s.jsx)(`div`,{className:`h-full w-full whitespace-pre-wrap p-1`,style:g,children:n.content}),t[23]=g,t[24]=n.content,t[25]=n.type,t[26]=_):_=t[26];let v;t[27]!==n.src||t[28]!==n.type?(v=n.type===`image`&&n.src&&(0,s.jsx)(`img`,{src:n.src,alt:``,className:`size-full object-contain`}),t[27]=n.src,t[28]=n.type,t[29]=v):v=t[29];let y;t[30]!==n.shape||t[31]!==n.type||t[32]!==i.borderColor||t[33]!==i.borderWidth?(y=n.type===`shape`&&n.shape===`line`&&(0,s.jsx)(`div`,{className:`absolute inset-x-0 top-1/2 border-t`,style:{borderColor:i.borderColor,borderWidth:i.borderWidth??2}}),t[30]=n.shape,t[31]=n.type,t[32]=i.borderColor,t[33]=i.borderWidth,t[34]=y):y=t[34];let b;t[35]!==g||t[36]!==n.shape||t[37]!==n.type?(b=n.type===`shape`&&n.shape!==`line`&&(0,s.jsx)(`div`,{className:`size-full border ${n.shape===`circle`||n.shape===`badge`?`rounded-full`:`rounded-sm`}`,style:g}),t[35]=g,t[36]=n.shape,t[37]=n.type,t[38]=b):b=t[38];let x;return t[39]!==_||t[40]!==v||t[41]!==y||t[42]!==b||t[43]!==re?(x=(0,s.jsxs)(`div`,{className:`absolute overflow-hidden`,style:re,children:[_,v,y,b]}),t[39]=_,t[40]=v,t[41]=y,t[42]=b,t[43]=re,t[44]=x):x=t[44],x}var l=[{value:`a4`,label:`A4 landscape`,cssSize:`A4 landscape`,width:`297mm`,height:`210mm`},{value:`letter`,label:`US Letter landscape`,cssSize:`Letter landscape`,width:`279.4mm`,height:`215.9mm`},{value:`legal`,label:`US Legal landscape`,cssSize:`Legal landscape`,width:`355.6mm`,height:`215.9mm`}];function u(e){let t=(0,te.c)(112),{certificate:r}=e,[i,c]=(0,ne.useState)(`a4`),u;t[0]===i?u=t[1]:(u=l.find(e=>e.value===i)??l[0],t[0]=i,t[1]=u);let p=u,m=`${r.title} · ${r.recipient_name}`,h;t[2]===m?h=t[3]:(h=(0,s.jsx)(ee,{title:m}),t[2]=m,t[3]=h);let g;t[4]===Symbol.for(`react.memo_cache_sentinel`)?(g=(0,s.jsx)(`p`,{className:`font-semibold`,children:`Verified certificate`}),t[4]=g):g=t[4];let _;t[5]===r.identifier?_=t[6]:(_=(0,s.jsxs)(`div`,{children:[g,(0,s.jsxs)(`p`,{className:`text-sm text-muted-foreground`,children:[`ID: `,r.identifier]})]}),t[5]=r.identifier,t[6]=_);let v;t[7]===r.verification_url?v=t[8]:(v=(0,s.jsx)(a,{variant:`outline`,asChild:!0,children:(0,s.jsx)(`a`,{href:r.verification_url,children:`Verification link`})}),t[7]=r.verification_url,t[8]=v);let y;t[9]===Symbol.for(`react.memo_cache_sentinel`)?(y=e=>c(e.target.value),t[9]=y):y=t[9];let b;t[10]===Symbol.for(`react.memo_cache_sentinel`)?(b=l.map(f),t[10]=b):b=t[10];let x;t[11]===i?x=t[12]:(x=(0,s.jsxs)(`label`,{className:`grid gap-1 text-xs text-muted-foreground`,children:[`Paper size`,(0,s.jsx)(`select`,{value:i,onChange:y,className:`h-9 rounded-md border bg-background px-2 text-sm text-foreground`,children:b})]}),t[11]=i,t[12]=x);let ie;t[13]===Symbol.for(`react.memo_cache_sentinel`)?(ie=(0,s.jsx)(a,{onClick:re,children:`Download / print certificate`}),t[13]=ie):ie=t[13];let S;t[14]!==v||t[15]!==x?(S=(0,s.jsxs)(`div`,{className:`flex flex-wrap items-end gap-2`,children:[v,x,ie]}),t[14]=v,t[15]=x,t[16]=S):S=t[16];let C;t[17]!==S||t[18]!==_?(C=(0,s.jsxs)(`div`,{className:`flex flex-wrap items-center justify-between gap-3 print:hidden`,children:[_,S]}),t[17]=S,t[18]=_,t[19]=C):C=t[19];let ae=`relative grid min-h-[32rem] place-content-center justify-items-center gap-5 overflow-hidden border-4 bg-white px-8 py-12 text-center text-zinc-900 shadow-lg print:min-h-0 print:shadow-none ${r.template===`minimal`?`border-transparent`:``}`,oe=r.template===`minimal`?`transparent`:r.accent_color,se=r.background_image_url?`url(${r.background_image_url})`:void 0,w;t[20]!==r.background_color||t[21]!==oe||t[22]!==se?(w={borderColor:oe,backgroundImage:se,backgroundColor:r.background_color,backgroundSize:`cover`,backgroundPosition:`center`},t[20]=r.background_color,t[21]=oe,t[22]=se,t[23]=w):w=t[23];let T;t[24]===r.background_image_url?T=t[25]:(T=r.background_image_url&&(0,s.jsx)(`div`,{className:`absolute inset-0 bg-white/75`}),t[24]=r.background_image_url,t[25]=T);let E;t[26]!==r.accent_color||t[27]!==r.template?(E=r.template===`modern`&&(0,s.jsx)(`div`,{className:`absolute inset-x-0 top-0 h-4`,style:{backgroundColor:r.accent_color}}),t[26]=r.accent_color,t[27]=r.template,t[28]=E):E=t[28];let D;t[29]===r.elements?D=t[30]:(D=r.elements.length>0&&(0,s.jsx)(`div`,{className:`absolute inset-0`,children:r.elements.map(d)}),t[29]=r.elements,t[30]=D);let ce=`relative z-10 grid justify-items-center gap-5 ${r.elements.length>0?`invisible`:``}`,le=o[r.title_font],O;t[31]===le?O=t[32]:(O={fontFamily:le},t[31]=le,t[32]=O);let k;t[33]!==r.event_title||t[34]!==O?(k=(0,s.jsx)(`p`,{id:`certificate-event-title`,className:`text-xs font-semibold tracking-[0.3em] text-zinc-500 uppercase`,style:O,children:r.event_title}),t[33]=r.event_title,t[34]=O,t[35]=k):k=t[35];let ue=o[r.title_font],A;t[36]!==r.accent_color||t[37]!==ue?(A={color:r.accent_color,fontFamily:ue},t[36]=r.accent_color,t[37]=ue,t[38]=A):A=t[38];let j;t[39]!==r.title||t[40]!==A?(j=(0,s.jsx)(`h1`,{id:`certificate-heading`,className:`text-3xl font-bold sm:text-4xl`,style:A,children:r.title}),t[39]=r.title,t[40]=A,t[41]=j):j=t[41];let de=o[r.body_font],M;t[42]===de?M=t[43]:(M=(0,s.jsx)(`p`,{id:`certificate-presented-label`,className:`text-sm text-zinc-600`,style:{fontFamily:de},children:`This certificate is presented to`}),t[42]=de,t[43]=M);let fe=o[r.name_font],N;t[44]===fe?N=t[45]:(N={fontFamily:fe},t[44]=fe,t[45]=N);let P;t[46]!==r.recipient_name||t[47]!==N?(P=(0,s.jsx)(`p`,{id:`certificate-recipient`,className:`text-4xl font-semibold sm:text-5xl`,style:N,children:r.recipient_name}),t[46]=r.recipient_name,t[47]=N,t[48]=P):P=t[48];let pe=o[r.body_font],F;t[49]===pe?F=t[50]:(F={fontFamily:pe},t[49]=pe,t[50]=F);let me=r.message,I;t[51]===r.event_title?I=t[52]:(I=(0,s.jsx)(`span`,{className:`font-semibold`,children:r.event_title}),t[51]=r.event_title,t[52]=I);let L;t[53]===r.event_date?L=t[54]:(L=new Intl.DateTimeFormat(void 0,{dateStyle:`long`,timeZone:`UTC`}).format(new Date(`${r.event_date}T00:00:00Z`)),t[53]=r.event_date,t[54]=L);let R;t[55]!==r.message||t[56]!==F||t[57]!==I||t[58]!==L?(R=(0,s.jsxs)(`p`,{id:`certificate-message`,className:`max-w-2xl text-base leading-relaxed text-zinc-700`,style:F,children:[me,` `,I,` `,`on`,` `,L,`.`]}),t[55]=r.message,t[56]=F,t[57]=I,t[58]=L,t[59]=R):R=t[59];let he=o[r.signer_font],z;t[60]===he?z=t[61]:(z={fontFamily:he},t[60]=he,t[61]=z);let B;t[62]===r.signature_image_url?B=t[63]:(B=r.signature_image_url&&(0,s.jsx)(`img`,{src:r.signature_image_url,alt:`Electronic signature`,className:`mb-1 h-16 max-w-48 object-contain`}),t[62]=r.signature_image_url,t[63]=B);let ge=r.signer_name||`Event Organizer`,V;t[64]===ge?V=t[65]:(V=(0,s.jsx)(`p`,{className:`font-semibold`,children:ge}),t[64]=ge,t[65]=V);let _e=r.signer_title||`Organizer`,H;t[66]===_e?H=t[67]:(H=(0,s.jsx)(`p`,{className:`text-sm text-zinc-600`,children:_e}),t[66]=_e,t[67]=H);let U;t[68]!==z||t[69]!==B||t[70]!==V||t[71]!==H?(U=(0,s.jsxs)(`div`,{id:`certificate-signer`,className:`mt-4 flex min-w-56 flex-col items-center border-t border-zinc-400 pt-3`,style:z,children:[B,V,H]}),t[68]=z,t[69]=B,t[70]=V,t[71]=H,t[72]=U):U=t[72];let W;t[73]!==ce||t[74]!==k||t[75]!==j||t[76]!==M||t[77]!==P||t[78]!==R||t[79]!==U?(W=(0,s.jsxs)(`div`,{className:ce,children:[k,j,M,P,R,U]}),t[73]=ce,t[74]=k,t[75]=j,t[76]=M,t[77]=P,t[78]=R,t[79]=U,t[80]=W):W=t[80];let ve=o[r.body_font],G;t[81]===ve?G=t[82]:(G={fontFamily:ve},t[81]=ve,t[82]=G);let K;t[83]===r.identifier?K=t[84]:(K=(0,s.jsxs)(`span`,{children:[`Certificate ID: `,r.identifier]}),t[83]=r.identifier,t[84]=K);let q;t[85]===r.issued_at?q=t[86]:(q=new Intl.DateTimeFormat(void 0,{dateStyle:`medium`}).format(new Date(r.issued_at)),t[85]=r.issued_at,t[86]=q);let J;t[87]===q?J=t[88]:(J=(0,s.jsxs)(`span`,{children:[`Issued`,` `,q]}),t[87]=q,t[88]=J);let Y;t[89]!==G||t[90]!==K||t[91]!==J?(Y=(0,s.jsxs)(`footer`,{id:`certificate-footer`,className:`relative z-10 flex flex-wrap justify-center gap-x-5 text-xs text-zinc-700`,style:G,children:[K,J]}),t[89]=G,t[90]=K,t[91]=J,t[92]=Y):Y=t[92];let X;t[93]!==ae||t[94]!==w||t[95]!==T||t[96]!==E||t[97]!==D||t[98]!==W||t[99]!==Y?(X=(0,s.jsxs)(`article`,{id:`certificate-print`,className:ae,style:w,children:[T,E,D,W,Y]}),t[93]=ae,t[94]=w,t[95]=T,t[96]=E,t[97]=D,t[98]=W,t[99]=Y,t[100]=X):X=t[100];let Z,ye;t[101]===Symbol.for(`react.memo_cache_sentinel`)?(Z=(0,s.jsx)(`p`,{className:`text-center text-sm text-muted-foreground print:hidden`,children:`This certificate ID is valid. Share this page to verify its authenticity.`}),ye=(0,s.jsx)(n,{href:`/`,className:`text-center text-sm text-primary hover:underline print:hidden`,children:`Return to events`}),t[101]=Z,t[102]=ye):(Z=t[101],ye=t[102]);let Q;t[103]!==C||t[104]!==X?(Q=(0,s.jsxs)(`main`,{className:`mx-auto grid min-h-screen w-full max-w-5xl content-center gap-6 px-4 py-8`,children:[C,X,Z,ye]}),t[103]=C,t[104]=X,t[105]=Q):Q=t[105];let be=`
                @media print {
                    @page {
                        size: ${p.cssSize};
                        margin: 0;
                    }

                    html,
                    body {
                        width: ${p.width} !important;
                        height: ${p.height} !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        overflow: hidden !important;
                        background: #fff !important;
                    }

                    body * {
                        visibility: hidden !important;
                    }

                    #certificate-print,
                    #certificate-print * {
                        visibility: visible !important;
                    }

                    #certificate-print {
                        position: fixed !important;
                        inset: 0 !important;
                        box-sizing: border-box !important;
                        width: ${p.width} !important;
                        height: ${p.height} !important;
                        margin: 0 !important;
                        padding: 12mm !important;
                        overflow: hidden !important;
                        border-radius: 0 !important;
                        box-shadow: none !important;
                        break-inside: avoid !important;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }

                    #certificate-print > div.relative.z-10 {
                        width: 100% !important;
                        gap: 7mm !important;
                    }

                    #certificate-event-title {
                        font-size: 13pt !important;
                    }

                    #certificate-heading {
                        font-size: 38pt !important;
                        line-height: 1.12 !important;
                    }

                    #certificate-presented-label {
                        font-size: 15pt !important;
                    }

                    #certificate-recipient {
                        font-size: 48pt !important;
                        line-height: 1.1 !important;
                    }

                    #certificate-message {
                        max-width: 245mm !important;
                        font-size: 18pt !important;
                        line-height: 1.35 !important;
                    }

                    #certificate-signer {
                        min-width: 72mm !important;
                        margin-top: 2mm !important;
                        padding-top: 3mm !important;
                        font-size: 16pt !important;
                    }

                    #certificate-signer img {
                        height: 24mm !important;
                        max-width: 65mm !important;
                    }

                    #certificate-footer {
                        gap: 5mm !important;
                        font-size: 10pt !important;
                    }
                }
            `,$;t[106]===be?$=t[107]:($=(0,s.jsx)(`style`,{children:be}),t[106]=be,t[107]=$);let xe;return t[108]!==h||t[109]!==Q||t[110]!==$?(xe=(0,s.jsxs)(s.Fragment,{children:[h,Q,$]}),t[108]=h,t[109]=Q,t[110]=$,t[111]=xe):xe=t[111],xe}function d(e){return(0,s.jsx)(c,{element:e},e.id)}function re(){return window.print()}function f(e){return(0,s.jsx)(`option`,{value:e.value,children:e.label},e.value)}export{u as default};